"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import RefreshRankingsButton from "@/components/RefreshRankingsButton";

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
    kvk: "KvK",
    footerText: "Nevermore's 335 Watch • Server 335 Last Asylum: Plague Ledger",
    language: "Language",
    allianceTags: "Alliance Tags",
  },
  ru: {
    siteTitle: "Дозор 335 от Nevermore",
    siteSubtitle: "Штаб и боевой журнал сервера 335",
    warTracker: "Трекер войн",
    officersDesk: "Стол офицеров",
    cityMap: "Карта городов",
    kvk: "KvK",
    footerText: "Дозор 335 от Nevermore • Журнал сервера 335 Last Asylum: Plague",
    language: "Язык",
    allianceTags: "Теги альянсов",
  },
  ja: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "サーバー335 指揮・戦績台帳",
    warTracker: "戦績トラッカー",
    officersDesk: "士官デスク",
    cityMap: "都市マップ",
    kvk: "KvK",
    footerText: "Nevermore's 335 Watch • サーバー335 Last Asylum: Plague 台帳",
    language: "言語",
    allianceTags: "同盟タグ",
  },
  es: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Registro de Mando y Guerra del Servidor 335",
    warTracker: "Rastreador de Guerra",
    officersDesk: "Escritorio de Oficiales",
    cityMap: "Mapa de Ciudades",
    kvk: "KvK",
    footerText: "Nevermore's 335 Watch • Registro Last Asylum: Plague Servidor 335",
    language: "Idioma",
    allianceTags: "Etiquetas de Alianza",
  },
  pl: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Dziennik Dowodzenia i Wojen Serwera 335",
    warTracker: "Śledzenie Wojen",
    officersDesk: "Biurko Oficerów",
    cityMap: "Mapa Miast",
    kvk: "KvK",
    footerText: "Nevermore's 335 Watch • Dziennik Serwera 335 Last Asylum: Plague",
    language: "Język",
    allianceTags: "Tagi Sojuszy",
  },
  fr: {
    siteTitle: "Nevermore's 335 Watch",
    siteSubtitle: "Journal de Commandement et de Guerre du Serveur 335",
    warTracker: "Suivi de Guerre",
    officersDesk: "Bureau des Officiers",
    cityMap: "Carte des Villes",
    kvk: "KvK",
    footerText: "Nevermore's 335 Watch • Journal Serveur 335 Last Asylum: Plague",
    language: "Langue",
    allianceTags: "Tags d'Alliance",
  },
};

type DictEntry = Record<Exclude<Language, "en">, string>;

const DOM_DICT: Record<string, DictEntry> = {
  "War Tracker": { ru: "Трекер войн", ja: "戦績トラッカー", es: "Rastreador de Guerra", pl: "Śledzenie Wojen", fr: "Suivi de Guerre" },
  "Officers' Desk": { ru: "Стол офицеров", ja: "士官デスク", es: "Escritorio de Oficiales", pl: "Biurko Oficerów", fr: "Bureau des Officiers" },
  "City Map": { ru: "Карта городов", ja: "都市マップ", es: "Mapa de Ciudades", pl: "Mapa Miast", fr: "Carte des Villes" },
  "KvK": { ru: "KvK", ja: "KvK", es: "KvK", pl: "KvK", fr: "KvK" },
  "Back to Watch": { ru: "Назад к дозору", ja: "ウォッチへ戻る", es: "Volver al Monitor", pl: "Powrót do Obserwacji", fr: "Retour à la Veille" },
  "Back to Tracker": { ru: "Назад к трекеру", ja: "トラッカーへ戻る", es: "Volver al Rastreador", pl: "Powrót do Śledzenia", fr: "Retour au Suivi" },
  "Officers' Desk →": { ru: "Стол офицеров →", ja: "士官デスク →", es: "Escritorio de Oficiales →", pl: "Biurko Oficerów →", fr: "Bureau des Officiers →" },
  "Event Ledger": { ru: "Журнал событий", ja: "イベント台帳", es: "Registro de Eventos", pl: "Dziennik Zdarzeń", fr: "Journal des Événements" },
  "Ledger": { ru: "Журнал", ja: "台帳", es: "Registro", pl: "Dziennik", fr: "Journal" },
  "Events": { ru: "События", ja: "イベント", es: "Eventos", pl: "Zdarzenia", fr: "Événements" },
  "Alliances": { ru: "Альянсы", ja: "同盟", es: "Alianzas", pl: "Sojusze", fr: "Alliances" },
  "Players": { ru: "Игроки", ja: "プレイヤー", es: "Jugadores", pl: "Gracze", fr: "Joueurs" },
  "Fight clock": { ru: "Таймер боя", ja: "戦闘時計", es: "Reloj de Combate", pl: "Zegar Walki", fr: "Horloge de Combat" },
  "View Full Roster": { ru: "Весь список", ja: "全ロスターを表示", es: "Ver Lista Completa", pl: "Pokaż Pełną Listę", fr: "Voir la Liste Complète" },
  "Might:": { ru: "Мощь:", ja: "戦力:", es: "Poder:", pl: "Siła:", fr: "Puissance :" },
  "Kills:": { ru: "Убийства:", ja: "撃破:", es: "Bajas:", pl: "Zabójstwa:", fr: "Éliminations :" },
  "Members:": { ru: "Участники:", ja: "メンバー:", es: "Miembros:", pl: "Członkowie:", fr: "Membres :" },
  "Rank": { ru: "Ранг", ja: "順位", es: "Rango", pl: "Ranga", fr: "Rang" },
  "Player": { ru: "Игрок", ja: "プレイヤー", es: "Jugador", pl: "Gracz", fr: "Joueur" },
  "Alliance": { ru: "Альянс", ja: "同盟", es: "Alianza", pl: "Sojusz", fr: "Alliance" },
  "Might": { ru: "Мощь", ja: "戦力", es: "Poder", pl: "Siła", fr: "Puissance" },
  "Kills": { ru: "Убийства", ja: "撃破", es: "Bajas", pl: "Zabójstwa", fr: "Éliminations" },
  "All": { ru: "Все", ja: "すべて", es: "Todos", pl: "Wszystkie", fr: "Tout" },
  "Search": { ru: "Поиск", ja: "検索", es: "Buscar", pl: "Szukaj", fr: "Rechercher" },
  "Search players, alliances, events...": { ru: "Поиск игроков, альянсов, событий...", ja: "プレイヤー・同盟・イベントを検索...", es: "Buscar jugadores, alianzas, eventos...", pl: "Szukaj graczy, sojuszy, wydarzeń...", fr: "Rechercher joueurs, alliances, événements..." },
  "Search player or alliance...": { ru: "Поиск игрока или альянса...", ja: "プレイヤーまたは同盟を検索...", es: "Buscar jugador o alianza...", pl: "Szukaj gracza lub sojuszu...", fr: "Rechercher un joueur ou une alliance..." },
  "Syncing...": { ru: "Синхронизация...", ja: "同期中...", es: "Sincronizando...", pl: "Synchronizacja...", fr: "Synchronisation..." },
  "Sync Now": { ru: "Синхронизировать", ja: "今すぐ同期", es: "Sincronizar Ahora", pl: "Synchronizuj Teraz", fr: "Synchroniser" },
  "Summary": { ru: "Сводка", ja: "概要", es: "Resumen", pl: "Podsumowanie", fr: "Résumé" },
  "Overview": { ru: "Обзор", ja: "概要", es: "Resumen", pl: "Przegląd", fr: "Aperçu" },
  "Active": { ru: "Активен", ja: "有効", es: "Activo", pl: "Aktywny", fr: "Actif" },
  "Resolved": { ru: "Решено", ja: "解決済み", es: "Resuelto", pl: "Rozwiązane", fr: "Résolu" },
  "Open": { ru: "Открыто", ja: "未解決", es: "Abierto", pl: "Otwarte", fr: "Ouvert" },
  "Closed": { ru: "Закрыто", ja: "終了", es: "Cerrado", pl: "Zamknięte", fr: "Fermé" },
  "No events found": { ru: "События не найдены", ja: "イベントが見つかりません", es: "No se encontraron eventos", pl: "Nie znaleziono zdarzeń", fr: "Aucun événement trouvé" },
  "No players found": { ru: "Игроки не найдены", ja: "プレイヤーが見つかりません", es: "No se encontraron jugadores", pl: "Nie znaleziono graczy", fr: "Aucun joueur trouvé" },
  "Loading...": { ru: "Загрузка...", ja: "読み込み中...", es: "Cargando...", pl: "Ładowanie...", fr: "Chargement..." },
  "Open Follow-ups": { ru: "Открытые задачи", ja: "未対応フォロー", es: "Seguimientos Abiertos", pl: "Otwarte Zadania", fr: "Suivis Ouverts" },
  "Upcoming Events": { ru: "Предстоящие события", ja: "今後のイベント", es: "Próximos Eventos", pl: "Nadchodzące Wydarzenia", fr: "Événements à Venir" },
  "Open Roll Calls": { ru: "Активные переклички", ja: "点呼受付中", es: "Pases de Lista Abiertos", pl: "Otwarte Zbiórki", fr: "Appels Ouverts" },
  "Recent Notices": { ru: "Последние объявления", ja: "最新のお知らせ", es: "Avisos Recientes", pl: "Ostatnie Ogłoszenia", fr: "Annonces Récentes" },
  "Member Needs Review": { ru: "Требует проверки", ja: "要確認メンバー", es: "Miembro Requiere Revisión", pl: "Członek Wymaga Przeglądu", fr: "Membre à Vérifier" },
  "Follow-ups": { ru: "Задачи", ja: "フォローアップ", es: "Seguimientos", pl: "Zadania", fr: "Suivis" },
  "Roll Calls": { ru: "Переклички", ja: "点呼", es: "Pases de Lista", pl: "Zbiórki", fr: "Appels" },
  "Notices": { ru: "Объявления", ja: "お知らせ", es: "Avisos", pl: "Ogłoszenia", fr: "Annonces" },
  "Add Note": { ru: "Добавить заметку", ja: "メモを追加", es: "Añadir Nota", pl: "Dodaj Notatkę", fr: "Ajouter une Note" },
  "Add Follow-up": { ru: "Добавить задачу", ja: "フォローを追加", es: "Añadir Seguimiento", pl: "Dodaj Zadanie", fr: "Ajouter un Suivi" },
  "Post Notice": { ru: "Опубликовать", ja: "お知らせを投稿", es: "Publicar Aviso", pl: "Opublikuj", fr: "Publier l'Annonce" },
  "Save": { ru: "Сохранить", ja: "保存", es: "Guardar", pl: "Zapisz", fr: "Enregistrer" },
  "Cancel": { ru: "Отмена", ja: "キャンセル", es: "Cancelar", pl: "Anuluj", fr: "Annuler" },
  "Delete": { ru: "Удалить", ja: "削除", es: "Eliminar", pl: "Usuń", fr: "Supprimer" },
  "Status": { ru: "Статус", ja: "ステータス", es: "Estado", pl: "Status", fr: "Statut" },
  "Priority": { ru: "Приоритет", ja: "優先度", es: "Prioridad", pl: "Priorytet", fr: "Priorité" },
  "High": { ru: "Высокий", ja: "高", es: "Alta", pl: "Wysoki", fr: "Haute" },
  "Medium": { ru: "Средний", ja: "中", es: "Media", pl: "Średni", fr: "Moyenne" },
  "Low": { ru: "Низкий", ja: "低", es: "Baja", pl: "Niski", fr: "Basse" },
  "Royal City Territory & City Distributor": { ru: "Территория Королевского города и распределение", ja: "王都テリトリー＆都市配分ツール", es: "Territorio de la Ciudad Real y Distribuidor", pl: "Terytorium Królewskiego Miasta i Dystrybutor", fr: "Territoire de la Cité Royale et Distributeur" },
  "GAME CAP: 6 CITIES / ALLIANCE": { ru: "ЛИМИТ: 6 ГОРОДОВ / АЛЬЯНС", ja: "上限: 1同盟あたり6都市", es: "LÍMITE: 6 CIUDADES / ALIANZA", pl: "LIMIT: 6 MIAST / SOJUSZ", fr: "LIMITE : 6 VILLES / ALLIANCE" },
  "Auto-Distribute (Touching Clusters)": { ru: "Автораспределение (кластеры)", ja: "自動配分（隣接クラスター）", es: "Auto-Distribuir (Grupos Contiguos)", pl: "Auto-Dystrybucja (Klastry)", fr: "Auto-Distribution (Groupes Contigus)" },
  "Re-Scramble": { ru: "Перемешать", ja: "再シャッフル", es: "Re-Mezclar", pl: "Przelosuj", fr: "Re-Mélanger" },
  "Clear Unlocked": { ru: "Очистить свободные", ja: "未ロックをクリア", es: "Limpiar Desbloqueadas", pl: "Wyczyść Odblokowane", fr: "Effacer Déverrouillées" },
  "Reset All": { ru: "Сбросить всё", ja: "すべてリセット", es: "Restablecer Todo", pl: "Resetuj Wszystko", fr: "Tout Réinitialiser" },
  "Copy Discord List": { ru: "Копировать для Discord", ja: "Discord用リストをコピー", es: "Copiar Lista para Discord", pl: "Kopiuj Listę Discord", fr: "Copier Liste Discord" },
  "Copied!": { ru: "Скопировано!", ja: "コピーしました！", es: "¡Copiado!", pl: "Skopiowano!", fr: "Copié !" },
  "Download PNG": { ru: "Скачать PNG", ja: "PNGをダウンロード", es: "Descargar PNG", pl: "Pobierz PNG", fr: "Télécharger PNG" },
  "1. TOP 15 ALLIANCES": { ru: "1. ТОП-15 АЛЬЯНСОВ", ja: "1. トップ15同盟", es: "1. TOP 15 ALIANZAS", pl: "1. TOP 15 SOJUSZY", fr: "1. TOP 15 ALLIANCES" },
  "Quick Paste List": { ru: "Быстрая вставка", ja: "リスト一括貼付", es: "Pegado Rápido", pl: "Szybkie Wklejanie", fr: "Collage Rapide" },
  "2. CITIES OF REALM QUOTA (MAX 6)": { ru: "2. КВОТА ГОРОДОВ (МАКС. 6)", ja: "2. 王国都市クォータ（最大6）", es: "2. CUOTA DE CIUDADES (MÁX. 6)", pl: "2. LIMIT MIAST KRÓLESTWA (MAKS. 6)", fr: "2. QUOTA DES VILLES (MAX 6)" },
  "NAP Official (6/4)": { ru: "Официальный NAP (6/4)", ja: "NAP公式 (6/4)", es: "NAP Oficial (6/4)", pl: "Oficjalny NAP (6/4)", fr: "NAP Officiel (6/4)" },
  "Clear": { ru: "Очистить", ja: "クリア", es: "Limpiar", pl: "Wyczyść", fr: "Effacer" },
  "Tot": { ru: "Итого", ja: "計", es: "Tot", pl: "Suma", fr: "Tot" },
  "Alliance Tags": { ru: "Теги альянсов", ja: "同盟タグ", es: "Etiquetas de Alianza", pl: "Tagi Sojuszy", fr: "Tags d'Alliance" },
  "Alliance Tags & Tints": { ru: "Теги альянсов", ja: "同盟タグ", es: "Etiquetas de Alianza", pl: "Tagi Sojuszy", fr: "Tags d'Alliance" },
  "City Names": { ru: "Названия городов", ja: "都市名", es: "Nombres de Ciudades", pl: "Nazwy Miast", fr: "Noms des Villes" },
  "Buff Icons": { ru: "Иконки баффов", ja: "バフアイコン", es: "Iconos de Mejora", pl: "Ikony Bonusów", fr: "Icônes de Bonus" },
  "Buff Values": { ru: "Значения баффов", ja: "バフ数値", es: "Valores de Mejora", pl: "Wartości Bonusów", fr: "Valeurs de Bonus" },
  "Tile IDs": { ru: "ID клеток", ja: "タイルID", es: "IDs de Casilla", pl: "ID Pól", fr: "IDs de Case" },
  "Click any city tile to manually assign or lock 🔒": { ru: "Нажмите на город, чтобы назначить или закрепить 🔒", ja: "都市タイルをクリックして手動割当またはロック 🔒", es: "Haz clic en una ciudad para asignar o bloquear 🔒", pl: "Kliknij miasto, aby ręcznie przypisać lub zablokować 🔒", fr: "Cliquez sur une ville pour assigner ou verrouiller 🔒" },
  "LEGEND:": { ru: "ЛЕГЕНДА:", ja: "凡例:", es: "LEYENDA:", pl: "LEGENDA:", fr: "LÉGENDE :" },
  "BUFF SYMBOLS:": { ru: "СИМВОЛЫ БАФФОВ:", ja: "バフ記号:", es: "SÍMBOLOS DE MEJORA:", pl: "SYMBOLE BONUSÓW:", fr: "SYMBOLES DE BONUS :" },
  "Timber Output": { ru: "Добыча дерева", ja: "木材生産", es: "Producción de Madera", pl: "Produkcja Drewna", fr: "Production de Bois" },
  "Grain Output": { ru: "Добыча зерна", ja: "食料生産", es: "Producción de Grano", pl: "Produkcja Zboża", fr: "Production de Céréales" },
  "Herb Output": { ru: "Добыча трав", ja: "薬草生産", es: "Producción de Hierbas", pl: "Produkcja Ziół", fr: "Production d'Herbes" },
  "Grain Gather Spd": { ru: "Сбор зерна", ja: "食料採集速度", es: "Vel. Recolección Grano", pl: "Szybkość Zbierania Zboża", fr: "Vit. Récolte Céréales" },
  "Building Spd": { ru: "Скорость стройки", ja: "建設速度", es: "Vel. Construcción", pl: "Szybkość Budowy", fr: "Vit. Construction" },
  "Training Spd": { ru: "Скорость найма", ja: "訓練速度", es: "Vel. Entrenamiento", pl: "Szybkość Szkolenia", fr: "Vit. Entraînement" },
  "Research Spd": { ru: "Скорость науки", ja: "研究速度", es: "Vel. Investigación", pl: "Szybkość Badań", fr: "Vit. Recherche" },
  "Royal City": { ru: "Королевский город", ja: "王都", es: "Ciudad Real", pl: "Królewskie Miasto", fr: "Cité Royale" },
  "Assign": { ru: "Назначить", ja: "割り当て", es: "Asignar", pl: "Przypisz", fr: "Assigner" },
  "Lock": { ru: "Закрепить", ja: "ロック", es: "Bloquear", pl: "Zablokuj", fr: "Verrouiller" },
  "Unlock": { ru: "Открепить", ja: "ロック解除", es: "Desbloquear", pl: "Odblokuj", fr: "Déverrouiller" },
  "Unassigned": { ru: "Не назначено", ja: "未割当", es: "Sin asignar", pl: "Nieprzypisane", fr: "Non assigné" },
  "Assigned": { ru: "Назначено", ja: "割当済み", es: "Asignado", pl: "Przypisane", fr: "Assigné" },
  "Locked": { ru: "Закреплено", ja: "ロック中", es: "Bloqueado", pl: "Zablokowane", fr: "Verrouillé" },
};

const LV_LABEL: Record<Exclude<Language, "en">, string> = {
  ru: "Ур.",
  ja: "Lv.",
  es: "Nv.",
  pl: "Poz.",
  fr: "Niv.",
};

const origText = new WeakMap<Text, string>();
const lastAppliedText = new WeakMap<Text, string>();
const origPlaceholder = new WeakMap<Element, string>();
const lastAppliedPlaceholder = new WeakMap<Element, string>();

function translateText(original: string, lang: Language): string {
  const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return original;
  const [, lead, core, trail] = match;
  if (!core) return original;

  if (core === "Alliance Tags & Tints") {
    const target = lang === "en" ? "Alliance Tags" : DOM_DICT["Alliance Tags"][lang];
    return `${lead}${target}${trail}`;
  }

  if (lang === "en") return original;

  const exact = DOM_DICT[core];
  if (exact) return `${lead}${exact[lang]}${trail}`;

  const rosterMatch = core.match(/^View Full Roster \((\d+)\)$/);
  if (rosterMatch) {
    return `${lead}${DOM_DICT["View Full Roster"][lang]} (${rosterMatch[1]})${trail}`;
  }

  const lvMatch = core.match(/^Lv\. ?(\d+)( \(\d+\))?$/);
  if (lvMatch) {
    return `${lead}${LV_LABEL[lang]} ${lvMatch[1]}${lvMatch[2] ?? ""}${trail}`;
  }

  const territoryMatch = core.match(/^Exact In-Game Territory Shapes • (\d+) Locked Cities$/);
  if (territoryMatch) {
    const n = territoryMatch[1];
    const fmt: Record<Exclude<Language, "en">, string> = {
      ru: `Точные формы территорий • ${n} закр. городов`,
      ja: `ゲーム内領地形状 • ${n}都市ロック中`,
      es: `Formas Exactas del Juego • ${n} Ciudades Bloqueadas`,
      pl: `Dokładne Kształty Terytoriów • ${n} Zablok. Miast`,
      fr: `Formes Exactes du Jeu • ${n} Villes Verrouillées`,
    };
    return `${lead}${fmt[lang]}${trail}`;
  }

  return original;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key: string) => TRANSLATIONS.en[key] ?? key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("watch335_lang") as Language | null;
      if (saved && saved in TRANSLATIONS) {
        setLangState(saved);
      }
    } catch {}
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem("watch335_lang", next);
    } catch {}
  };

  useEffect(() => {
    if (typeof document === "undefined" || !document.body) return;

    let applying = false;

    const applyToNode = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName;
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "OPTION") {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest("[data-no-i18n='true']")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      let current = walker.nextNode() as Text | null;
      while (current) {
        const curVal = current.nodeValue ?? "";
        if (!origText.has(current) || curVal !== lastAppliedText.get(current)) {
          origText.set(current, curVal);
        }
        const base = origText.get(current) ?? "";
        const nextVal = translateText(base, lang);
        lastAppliedText.set(current, nextVal);
        if (curVal !== nextVal) {
          current.nodeValue = nextVal;
        }
        current = walker.nextNode() as Text | null;
      }

      if (root instanceof Element || root === document.body) {
        const container = root as Element;
        const inputs = container.querySelectorAll("[placeholder]");
        inputs.forEach((el) => {
          const curPh = el.getAttribute("placeholder") ?? "";
          if (!origPlaceholder.has(el) || curPh !== lastAppliedPlaceholder.get(el)) {
            origPlaceholder.set(el, curPh);
          }
          const base = origPlaceholder.get(el) ?? "";
          const nextPh = translateText(base, lang);
          lastAppliedPlaceholder.set(el, nextPh);
          if (curPh !== nextPh) {
            el.setAttribute("placeholder", nextPh);
          }
        });
      }
    };

    const run = () => {
      if (applying) return;
      applying = true;
      try {
        applyToNode(document.body);
      } finally {
        applying = false;
      }
    };

    run();

    const observer = new MutationObserver(() => {
      run();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, [lang]);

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

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value as Language)}
      className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs font-medium text-neutral-200 outline-none hover:border-white/25"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code} className="bg-[#120b18] text-white">
          {l.label}
        </option>
      ))}
    </select>
  );
}

export function SiteHeader({ active: activeProp }: { active?: "tracker" | "desk" | "cities" | "kvk" }) {
  const pathname = usePathname();
  const active =
    activeProp ??
    (pathname?.startsWith("/desk")
      ? "desk"
      : pathname?.startsWith("/city-distributor")
        ? "cities"
        : pathname?.startsWith("/kvk")
          ? "kvk"
          : "tracker");
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#120b18]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-xs font-bold text-amber-300">
            335
          </div>
          <div>
            <div className="text-sm font-semibold text-white">{t("siteTitle")}</div>
            <div className="text-[11px] text-neutral-400">{t("siteSubtitle")}</div>
          </div>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "tracker"
                ? "border border-amber-400/40 bg-amber-500/20 text-amber-200"
                : "border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            ⚔️ {t("warTracker")}
          </Link>
          <Link
            href="/desk"
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "desk"
                ? "border border-amber-400/40 bg-amber-500/20 text-amber-200"
                : "border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            📋 {t("officersDesk")}
          </Link>
          <Link
            href="/city-distributor"
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "cities"
                ? "border border-amber-400/40 bg-amber-500/20 text-amber-200"
                : "border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            🗺️ {t("cityMap")}
          </Link>
          <Link
            href="/kvk"
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "kvk"
                ? "border border-amber-400/40 bg-amber-500/20 text-amber-200"
                : "border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            🛡️ {t("kvk")}
          </Link>
          <LanguageSwitcher />
          <RefreshRankingsButton />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className="mt-12 border-t border-white/10 py-6 text-center text-xs text-neutral-500">
      {t("footerText")}
    </footer>
  );
}
