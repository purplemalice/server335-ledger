import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const SERVER_OFFSET_HOURS = -2;
const REMINDER_WINDOWS = [300, 120, 60, 30, 15]; // 5h, 2h, 1h, 30m, 15m

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient(url, key);
}

function getStartUtcMs(eventDate: string, eventTimeSt: string): number | null {
  const dateMatch = eventDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = (eventTimeSt || "00:00").slice(0, 5).match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;

  return Date.UTC(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Number(timeMatch[1]) - SERVER_OFFSET_HOURS,
    Number(timeMatch[2]),
    0
  );
}

function addDaysUtc(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}

function getDeleteAfterHours(ev: any): number {
  if (typeof ev.delete_after_hours === "number") return ev.delete_after_hours;
  return ev.category === "SHIELD UP BUTTERCUP" ? 24 : 2;
}

function formatWindowLabel(minutes: number): string {
  return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60}h` : `${minutes}m`;
}

async function postWebhook(webhookUrl: string, payload: Record<string, unknown>): Promise<string | null> {
  const targetUrl = webhookUrl.includes("?")
    ? `${webhookUrl}&wait=true`
    : `${webhookUrl}?wait=true`;

  const res = await fetch(targetUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.id ? String(data.id) : null;
}

async function deleteWebhookMessage(webhookUrl: string, messageId: string): Promise<boolean> {
  const res = await fetch(`${webhookUrl}/messages/${messageId}`, {
    method: "DELETE",
  });
  return res.ok || res.status === 404;
}

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const supabase = getSupabase();
    const nowMs = Date.now();

    const { data: events, error } = await supabase.from("desk_calendar").select("*");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: settingsRows } = await supabase
      .from("desk_settings")
      .select("alliance_tag, members_webhook, leaders_webhook");

    const settingsByTag = new Map<string, { members_webhook?: string; leaders_webhook?: string }>();
    for (const row of settingsRows || []) {
      settingsByTag.set(row.alliance_tag, row);
    }

    let remindersSent = 0;
    let messagesDeleted = 0;
    let eventsRolled = 0;
    const updateErrors: string[] = [];

    for (const ev of events || []) {
      const startMs = getStartUtcMs(ev.event_date, ev.event_time_utc);
      if (startMs === null) continue;

      const settings = settingsByTag.get(ev.alliance_tag);
      const isPublic = ev.visible_to_members !== false;
      const webhookUrl = isPublic ? settings?.members_webhook : settings?.leaders_webhook;
      const deleteAfterMs = getDeleteAfterHours(ev) * 60 * 60 * 1000;

      // 1. Delete countdown/announcement webhook message after 2h (or 24h for SHIELD UP BUTTERCUP)
      let currentMessageId: string | null = ev.discord_message_id || null;
      if (webhookUrl && currentMessageId && nowMs >= startMs + deleteAfterMs) {
        const deleted = await deleteWebhookMessage(webhookUrl, currentMessageId);
        if (deleted) {
          messagesDeleted += 1;
          currentMessageId = null;
        }
      }

      // 2. Roll over daily/weekly recurring events one occurrence at a time once past delete window
      const recurrence = ev.recurrence || "none";
      if ((recurrence === "daily" || recurrence === "weekly") && nowMs >= startMs + deleteAfterMs) {
        const stepDays = recurrence === "weekly" ? 7 : 1;
        let nextDate = ev.event_date;
        let nextStartMs = startMs;

        while (nowMs >= nextStartMs + deleteAfterMs) {
          nextDate = addDaysUtc(nextDate, stepDays);
          const candidateMs = getStartUtcMs(nextDate, ev.event_time_utc);
          if (candidateMs === null) break;
          nextStartMs = candidateMs;
        }

        const nextUnix = Math.floor(nextStartMs / 1000);
        let newMessageId: string | null = null;

        if (webhookUrl && ev.announce_to_discord !== false) {
          newMessageId = await postWebhook(webhookUrl, {
            embeds: [
              {
                title: `📅 [${ev.alliance_tag}] ${ev.title}`,
                description: `**Category:** ${ev.category || "Event"}\n**Starts:** <t:${nextUnix}:F> (<t:${nextUnix}:R>)${
                  ev.notes ? `\n\n${ev.notes}` : ""
                }`,
                color: 0xf472b6,
              },
            ],
          });
        }

        const { error: rollErr } = await supabase
          .from("desk_calendar")
          .update({
            event_date: nextDate,
            discord_message_id: newMessageId,
            sent_reminders: [],
            reminded_60m: false,
            reminded_15m: false,
          })
          .eq("id", ev.id);

        if (rollErr) {
          updateErrors.push(`rollover event ${ev.id}: ${rollErr.message}`);
        } else {
          eventsRolled += 1;
        }
        continue;
      }

      // 3. Send 5h, 2h, 1h, 30m, and 15m reminders when inside each window
      const minutesRemaining = (startMs - nowMs) / 60000;
      const configuredWindows: number[] =
        Array.isArray(ev.reminder_minutes) && ev.reminder_minutes.length > 0
          ? ev.reminder_minutes
          : REMINDER_WINDOWS;

      const sentSet = new Set<number>(
        Array.isArray(ev.sent_reminders) ? ev.sent_reminders : []
      );
      if (ev.reminded_60m) sentSet.add(60);
      if (ev.reminded_15m) sentSet.add(15);

      let updatedSent = false;
      const unix = Math.floor(startMs / 1000);

      for (const win of configuredWindows) {
        if (!sentSet.has(win) && minutesRemaining <= win && minutesRemaining > -5) {
          sentSet.add(win);
          updatedSent = true;

          if (webhookUrl) {
            await postWebhook(webhookUrl, {
              embeds: [
                {
                  title: `⏰ [${ev.alliance_tag}] ${ev.title} (${formatWindowLabel(win)} reminder)`,
                  description: `**Category:** ${ev.category || "Event"}\n**Starts:** <t:${unix}:F> (<t:${unix}:R>)${
                    ev.notes ? `\n\n${ev.notes}` : ""
                  }`,
                  color: 0xf9a8d4,
                },
              ],
            });
            remindersSent += 1;
          }
        }
      }

      if (updatedSent) {
        const sentArray = Array.from(sentSet);
        const { error: updateErr } = await supabase
          .from("desk_calendar")
          .update({
            sent_reminders: sentArray,
            reminded_60m: sentSet.has(60),
            reminded_15m: sentSet.has(15),
          })
          .eq("id", ev.id);

        if (updateErr) {
          updateErrors.push(`reminder event ${ev.id}: ${updateErr.message}`);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      remindersSent,
      messagesDeleted,
      eventsRolled,
      updateErrors,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Cron execution failed" },
      { status: 500 }
    );
  }
}
