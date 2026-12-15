"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";

export type Language = "en" | "ru" | "ja" | "es" | "pl" | "fr";

export const LANGUAGES: { code: Language; label: string }[] = [
  { code: "en", label: "EN · English" },
  { code: "ru", label: "RU · Русский" },
  { code: "ja", label: "JA · 日本語" },
  { code: "es", label: "ES · Español" },
  { code: "pl", label: "PL · Polski" },
  { code: "fr", label: "FR · Français" },
];

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Server 335 Command & War Ledger",
    warTracker: "War Tracker",
    officersDesk: "Officers' Desk",
    cityMap: "City Map",
    footerText: "Nevermore's 335 Watch • Server 335 Last Asylum: Plague Ledger",
    language: "Language",
    allianceTags: "Alliance Tags",
    alliances: "Alliances",
    cities: "Cities",
    assign: "Assign",
    clear: "Clear",
    lock: "Lock",
    unlock: "Unlock",
    reset: "Reset",
    search: "Search",
    level: "Level",
    total: "Total",
    assigned: "Assigned",
    unassigned: "Unassigned",
    backToTracker: "Back to Tracker",
    openFollowUps: "Open Follow-ups",
    upcomingEvents: "Upcoming Events",
    openRollCalls: "Open Roll Calls",
    recentNotices: "Recent Notices",
    memberNeedsReview: "member needs review",
    membersNeedReview: "members need review",
    loading: "Loading...",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    players: "Players",
    events: "Events",
    snapshots: "Snapshots",
    upload: "Upload",
    filter: "Filter",
    rank: "Rank",
    might: "Might",
    kills: "Kills",
    kvkPoints: "KvK Points",
    battlePoints: "Battle Points",
    status: "Status",
    notes: "Notes",
  },
  ru: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Командный и военный журнал Сервера 335",
    warTracker: "Трекер войны",
    officersDesk: "Стол офицеров",
    cityMap: "Карта городов",
    footerText: "Nevermore's 335 Watch • Сервер 335 Last Asylum: Plague Ledger",
    language: "Язык",
    allianceTags: "Теги альянсов",
    alliances: "Альянсы",
    cities: "Города",
    assign: "Назначить",
    clear: "Очистить",
    lock: "Закрепить",
    unlock: "Открепить",
    reset: "Сброс",
    search: "Поиск",
    level: "Уровень",
    total: "Всего",
    assigned: "Назначено",
    unassigned: "Свободно",
    backToTracker: "Назад к трекеру",
    openFollowUps: "Открытые задачи",
    upcomingEvents: "Ближайшие события",
    openRollCalls: "Открытые переклички",
    recentNotices: "Последние объявления",
    memberNeedsReview: "участник требует проверки",
    membersNeedReview: "участников требуют проверки",
    loading: "Загрузка...",
    edit: "Изменить",
    save: "Сохранить",
    cancel: "Отмена",
    delete: "Удалить",
    players: "Игроки",
    events: "События",
    snapshots: "Снимки",
    upload: "Загрузить",
    filter: "Фильтр",
    rank: "Ранг",
    might: "Мощь",
    kills: "Убийства",
    kvkPoints: "Очки KvK",
    battlePoints: "Боевые очки",
    status: "Статус",
    notes: "Заметки",
  },
  ja: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "サーバー335 指揮・戦績台帳",
    warTracker: "戦績トラッカー",
    officersDesk: "士官デスク",
    cityMap: "都市マップ",
    footerText: "Nevermore's 335 Watch • サーバー335 Last Asylum: Plague Ledger",
    language: "言語",
    allianceTags: "同盟タグ",
    alliances: "同盟",
    cities: "都市",
    assign: "割り当て",
    clear: "クリア",
    lock: "ロック",
    unlock: "ロック解除",
    reset: "リセット",
    search: "検索",
    level: "レベル",
    total: "合計",
    assigned: "割り当て済み",
    unassigned: "未割り当て",
    backToTracker: "トラッカーに戻る",
    openFollowUps: "未対応のフォローアップ",
    upcomingEvents: "今後のイベント",
    openRollCalls: "実施中の点呼",
    recentNotices: "最新のお知らせ",
    memberNeedsReview: "名の確認が必要",
    membersNeedReview: "名の確認が必要",
    loading: "読み込み中...",
    edit: "編集",
    save: "保存",
    cancel: "キャンセル",
    delete: "削除",
    players: "プレイヤー",
    events: "イベント",
    snapshots: "スナップショット",
    upload: "アップロード",
    filter: "フィルター",
    rank: "ランク",
    might: "戦力",
    kills: "撃破数",
    kvkPoints: "KvKポイント",
    battlePoints: "戦闘ポイント",
    status: "ステータス",
    notes: "メモ",
  },
  es: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Mando y Registro de Guerra del Servidor 335",
    warTracker: "Rastreador de Guerra",
    officersDesk: "Mesa de Oficiales",
    cityMap: "Mapa de Ciudades",
    footerText: "Nevermore's 335 Watch • Servidor 335 Last Asylum: Plague Ledger",
    language: "Idioma",
    allianceTags: "Etiquetas de Alianza",
    alliances: "Alianzas",
    cities: "Ciudades",
    assign: "Asignar",
    clear: "Limpiar",
    lock: "Bloquear",
    unlock: "Desbloquear",
    reset: "Restablecer",
    search: "Buscar",
    level: "Nivel",
    total: "Total",
    assigned: "Asignadas",
    unassigned: "Sin asignar",
    backToTracker: "Volver al Rastreador",
    openFollowUps: "Seguimientos Abiertos",
    upcomingEvents: "Próximos Eventos",
    openRollCalls: "Listas Abiertas",
    recentNotices: "Avisos Recientes",
    memberNeedsReview: "miembro requiere revisión",
    membersNeedReview: "miembros requieren revisión",
    loading: "Cargando...",
    edit: "Editar",
    save: "Guardar",
    cancel: "Cancelar",
    delete: "Eliminar",
    players: "Jugadores",
    events: "Eventos",
    snapshots: "Capturas",
    upload: "Subir",
    filter: "Filtrar",
    rank: "Rango",
    might: "Poder",
    kills: "Bajas",
    kvkPoints: "Puntos KvK",
    battlePoints: "Puntos de Batalla",
    status: "Estado",
    notes: "Notas",
  },
  pl: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Dowództwo i Rejestr Wojenny Serwera 335",
    warTracker: "Śledzenie Wojny",
    officersDesk: "Biurko Oficerów",
    cityMap: "Mapa Miast",
    footerText: "Nevermore's 335 Watch • Serwer 335 Last Asylum: Plague Ledger",
    language: "Język",
    allianceTags: "Tagi Sojuszy",
    alliances: "Sojusze",
    cities: "Miasta",
    assign: "Przypisz",
    clear: "Wyczyść",
    lock: "Zablokuj",
    unlock: "Odblokuj",
    reset: "Resetuj",
    search: "Szukaj",
    level: "Poziom",
    total: "Łącznie",
    assigned: "Przypisane",
    unassigned: "Nieprzypisane",
    backToTracker: "Powrót do Trackera",
    openFollowUps: "Otwarte Zadania",
    upcomingEvents: "Nadchodzące Wydarzenia",
    openRollCalls: "Otwarte Listy Obecności",
    recentNotices: "Ostatnie Ogłoszenia",
    memberNeedsReview: "członek wymaga sprawdzenia",
    membersNeedReview: "członków wymaga sprawdzenia",
    loading: "Ładowanie...",
    edit: "Edytuj",
    save: "Zapisz",
    cancel: "Anuluj",
    delete: "Usuń",
    players: "Gracze",
    events: "Wydarzenia",
    snapshots: "Migawki",
    upload: "Prześlij",
    filter: "Filtruj",
    rank: "Ranga",
    might: "Moc",
    kills: "Zabójstwa",
    kvkPoints: "Punkty KvK",
    battlePoints: "Punkty Bitewne",
    status: "Status",
    notes: "Notatki",
  },
  fr: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Commandement et Registre de Guerre du Serveur 335",
    warTracker: "Suivi de Guerre",
    officersDesk: "Bureau des Officiers",
    cityMap: "Carte des Villes",
    footerText: "Nevermore's 335 Watch • Serveur 335 Last Asylum: Plague Ledger",
    language: "Langue",
    allianceTags: "Tags d'Alliance",
    alliances: "Alliances",
    cities: "Villes",
    assign: "Attribuer",
    clear: "Effacer",
    lock: "Verrouiller",
    unlock: "Déverrouiller",
    reset: "Réinitialiser",
    search: "Rechercher",
    level: "Niveau",
    total: "Total",
    assigned: "Attribuées",
    unassigned: "Non attribuées",
    backToTracker: "Retour au Suivi",
    openFollowUps: "Suivis Ouverts",
    upcomingEvents: "Événements à Venir",
    openRollCalls: "Appels Ouverts",
    recentNotices: "Annonces Récentes",
    memberNeedsReview: "membre à vérifier",
    membersNeedReview: "membres à vérifier",
    loading: "Chargement...",
    edit: "Modifier",
    save: "Enregistrer",
    cancel: "Annuler",
    delete: "Supprimer",
    players: "Joueurs",
    events: "Événements",
    snapshots: "Captures",
    upload: "Importer",
    filter: "Filtrer",
    rank: "Rang",
    might: "Puissance",
    kills: "Éliminations",
    kvkPoints: "Points KvK",
    battlePoints: "Points de Bataille",
    status: "Statut",
    notes: "Notes",
  },
};

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key] ?? key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("s335_lang") as Language | null;
      if (saved && saved in TRANSLATIONS) {
        setLangState(saved);
      }
    } catch {}
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem("s335_lang", next);
    } catch {}
  };

  const t = (key: string) => TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();
  return (
    <select
      aria-label={t("language")}
      value={lang}
      onChange={(e) => setLang(e.target.value as Language)}
      className={`rounded-md border border-[#562247] bg-[#2e1227] px-2.5 py-1.5 text-xs font-semibold text-pink-100 outline-none transition hover:border-amber-400/60 focus:border-amber-400 ${className}`}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code} className="bg-[#180814] text-pink-100">
          {l.label}
        </option>
      ))}
    </select>
  );
}

export function SiteHeader() {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-50 border-b border-[#3a1630] bg-[#180814]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/40 bg-gradient-to-br from-[#3a1630] to-[#1f0b1a] text-sm font-black tracking-tight text-amber-300 shadow-sm">
            335
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-pink-50 group-hover:text-amber-300 transition-colors">
              {t("siteTitle")}
            </div>
            <div className="text-[11px] text-pink-200/70">
              {t("siteSubtitle")}
            </div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <Link
            href="/"
            className="rounded-md border border-[#4a1e3e] bg-[#261020] px-3 py-1.5 text-pink-100 transition hover:border-amber-400/50 hover:text-amber-200"
          >
            ⚔️ {t("warTracker")}
          </Link>
          <Link
            href="/desk"
            className="rounded-md border border-[#4a1e3e] bg-[#261020] px-3 py-1.5 text-pink-100 transition hover:border-amber-400/50 hover:text-amber-200"
          >
            📋 {t("officersDesk")}
          </Link>
          <Link
            href="/city-distributor"
            className="rounded-md border border-[#562247] bg-[#2e1227] px-3 py-1.5 text-amber-200 transition hover:border-amber-400 hover:bg-[#3a1630]"
          >
            🗺️ {t("cityMap")}
          </Link>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className="border-t border-[#3a1630] bg-[#180814]/80 py-4 text-center text-[11px] text-pink-200/50">
      {t("footerText")}
    </footer>
  );
}
