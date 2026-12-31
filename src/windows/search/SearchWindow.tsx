import { useCallback, useEffect, useRef, useState } from "react";
import { Search as SearchIcon, X } from "lucide-react";
import { useTranslation } from "../../i18n";
import { useDocumentTheme, useStoredTheme } from "../../features/appearance/useDocumentTheme";
import { useCategoryTitle } from "../settings/useCategoryTitle";
import { usePlacedPlugins } from "../../features/plugins/usePlacedPlugins";
import { standalonePages } from "../../features/plugins/placement";
import type { SettingsCategory } from "../settings/categories";
import { openSettingsWindow } from "../settings/api";
import { toggleTranslationWindow } from "../../features/translation/api";
import { loadTodos } from "../../features/todos/storage";
import { copyClipboardItem, getClipboardHistory, type ClipboardHistoryItem } from "../../features/clipboard/api";
import {
  copySearchText,
  dragSearchWindow,
  hideSearchWindow,
  listStartMenuApps,
  listenSearchWindowOpened,
  onSearchWindowFocusChanged,
  openStartMenuApp,
  openTodoFromSearch,
  resizeSearchWindow,
  type SearchApp,
} from "../../features/search/api";
import { rankMatches } from "../../features/search/ranking";
import { calculate } from "../../features/search/calculator";
import { loadQuickActions, type QuickAction } from "../../features/quick-actions/storage";
import { runQuickAction } from "../../features/quick-actions/run";
import { applyScenarioEverywhere, loadScenarioData, type Scenario } from "../../features/scenarios/index.ts";
import "./SearchWindow.css";

type ResultItem = {
  key: string;
  title: string;
  detail?: string;
  keywords?: string;
  run: () => Promise<void>;
};

type ResultGroup = { key: string; label: string; items: ResultItem[] };

const STATIC_CATEGORIES: readonly SettingsCategory[] = [
  "general", "appearance", "todos", "messages", "translation", "clipboard", "music", "agents", "plugins", "about",
];

function clipboardText(item: ClipboardHistoryItem): string {
  return item.text ?? item.preview ?? "";
}

/** The search window: local results only, built from apps, settings, todos, clipboard and math. */
export function SearchWindow() {
  const t = useTranslation();
  useDocumentTheme(useStoredTheme());
  const categoryTitle = useCategoryTitle();
  const placed = usePlacedPlugins();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [apps, setApps] = useState<SearchApp[]>([]);
  const [todos, setTodos] = useState(() => loadTodos());
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarioData().scenarios);
  const [quickActions, setQuickActions] = useState<QuickAction[]>(() => loadQuickActions());
  const [clipboard, setClipboard] = useState<ClipboardHistoryItem[]>([]);
  const [appsError, setAppsError] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);
  const composing = useRef(false);

  const reload = useCallback(() => {
    setTodos(loadTodos());
    setScenarios(loadScenarioData().scenarios);
    setQuickActions(loadQuickActions());
    setAppsError("");
    void listStartMenuApps()
      .then((items) => setApps(items))
      .catch(() => { setApps([]); setAppsError(t.search.appsError); });
    void getClipboardHistory()
      .then((snapshot) => setClipboard(snapshot.items))
      .catch(() => setClipboard([]));
  }, [t.search.appsError]);

  useEffect(() => {
    reload();
    const focus = () => window.requestAnimationFrame(() => inputRef.current?.focus());
    focus();
    let cancelled = false;
    let offOpened: (() => void) | undefined;
    let offFocus: (() => void) | undefined;
    void listenSearchWindowOpened(() => {
      setQuery("");
      setSelected(0);
      setError("");
      reload();
      focus();
    }).then((fn) => { if (cancelled) fn(); else offOpened = fn; })
      .catch((failure: unknown) => console.error("Failed to listen for search opened", failure));
    void onSearchWindowFocusChanged((focused) => {
      if (!focused) void hideSearchWindow().catch(() => undefined);
    }).then((fn) => { if (cancelled) fn(); else offFocus = fn; })
      .catch((failure: unknown) => console.error("Failed to observe search focus", failure));
    return () => {
      cancelled = true;
      offOpened?.();
      offFocus?.();
    };
  }, [reload]);

  const needle = query.trim();
  const hide = async () => {
    try {
      await hideSearchWindow();
    } catch {
      // Hiding is best effort.
    }
  };

  const groups: ResultGroup[] = [];
  if (needle) {
    const calculation = calculate(needle);
    if (calculation) {
      groups.push({
        key: "calculator",
        label: t.search.groupCalculator,
        items: [{
          key: `calc:${calculation.display}`,
          title: calculation.display,
          detail: calculation.expression,
          run: async () => {
            await copySearchText(calculation.display);
            await hide();
          },
        }],
      });
    }

    const rankedApps = rankMatches(needle, apps.map((app) => ({
      title: app.name, keywords: app.id, app,
    })), 6);
    if (rankedApps.length > 0) {
      groups.push({
        key: "apps",
        label: t.search.groupApps,
        items: rankedApps.map(({ app }) => ({
          key: `app:${app.id}`,
          title: app.name,
          run: async () => {
            await openStartMenuApp(app.id);
            await hide();
          },
        })),
      });
    }

    const categories: string[] = [...STATIC_CATEGORIES, ...standalonePages(placed).map((plugin) => plugin.category)];
    const settingsEntries = [...new Set(categories)].map((category) => ({
      title: categoryTitle(category as SettingsCategory) || category,
      keywords: category,
      category,
    }));
    const rankedSettings = rankMatches(needle, settingsEntries, 5);
    if (rankedSettings.length > 0) {
      groups.push({
        key: "settings",
        label: t.search.groupSettings,
        items: rankedSettings.map(({ title, category }) => ({
          key: `settings:${category}`,
          title,
          keywords: category,
          run: async () => {
            openSettingsWindow(category as SettingsCategory);
            await hide();
          },
        })),
      });
    }

    const rankedScenarios = rankMatches(needle, scenarios.map((scenario) => ({ title: scenario.name, scenario })), 5);
    if (rankedScenarios.length > 0) {
      groups.push({
        key: "scenarios",
        label: t.scenarios.title,
        items: rankedScenarios.map(({ title, scenario }) => ({
          key: `scenario:${scenario.id}`,
          title,
          run: async () => {
            applyScenarioEverywhere(scenario);
            await hide();
          },
        })),
      });
    }

    const actions: Array<{ title: string; keywords: string; key: string; quickAction?: QuickAction }> = [
      { title: t.translator.title, keywords: "translation translator 翻译", key: "translation" },
      ...quickActions.map((quickAction) => ({
        title: quickAction.name,
        keywords: `${quickAction.name} quick action ${t.quickActions.title}`,
        key: `quick-${quickAction.id}`,
        quickAction,
      })),
    ];
    const rankedActions = rankMatches(needle, actions, 6);
    if (rankedActions.length > 0) {
      groups.push({
        key: "actions",
        label: t.search.groupActions,
        items: rankedActions.map((action) => ({
          key: `action:${action.key}`,
          title: action.title,
          run: async () => {
            if (action.quickAction) await runQuickAction(action.quickAction);
            else await toggleTranslationWindow();
            await hide();
          },
        })),
      });
    }

    const rankedTodos = rankMatches(needle, todos.map((todo) => ({ title: todo.title, todo })), 5);
    if (rankedTodos.length > 0) {
      groups.push({
        key: "todos",
        label: t.search.groupTodos,
        items: rankedTodos.map(({ title, todo }) => ({
          key: `todo:${todo.id}`,
          title,
          run: async () => {
            await openTodoFromSearch(todo.id);
            await hide();
          },
        })),
      });
    }

    const clipboardItems = clipboard
      .filter((item) => item.kind === "text" && clipboardText(item).trim())
      .map((item) => ({ title: clipboardText(item), keywords: item.note ?? "", item }));
    const rankedClipboard = rankMatches(needle, clipboardItems, 5);
    if (rankedClipboard.length > 0) {
      groups.push({
        key: "clipboard",
        label: t.search.groupClipboard,
        items: rankedClipboard.map(({ title, item }) => ({
          key: `clipboard:${item.id}`,
          title: title.split(/\r?\n/)[0]?.slice(0, 120) ?? title,
          keywords: item.note,
          run: async () => {
            await copyClipboardItem(item.id);
            await hide();
          },
        })),
      });
    }
  }

  const flat = groups.flatMap((group) => group.items);
  const active = flat.length > 0 ? Math.min(selected, flat.length - 1) : 0;

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const apply = () => {
      const measured = Math.ceil(card.getBoundingClientRect().height + 20);
      const height = Math.min(420, Math.max(112, measured));
      if (Math.abs(height - lastHeight.current) < 1) return;
      lastHeight.current = height;
      void resizeSearchWindow(height).catch(() => undefined);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (flat.length === 0) return;
    document.getElementById(`search-result-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, query, flat.length]);

  const execute = (item: ResultItem) => {
    setError("");
    void item.run().catch(() => setError(t.search.openFailed));
  };

  /** Drag from anywhere on the card except inputs, buttons and clickable result rows. */
  const beginWindowDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as Element;
    if (target.closest("input, button, textarea, a, .search-window__row")) return;
    event.preventDefault();
    void dragSearchWindow().catch(() => undefined);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || composing.current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      void hide();
      return;
    }
    if (flat.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((active + 1) % flat.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((active - 1 + flat.length) % flat.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      execute(flat[active]);
    }
  };

  return (
    <div className="search-stage">
      <div className="search-window" role="dialog" aria-label={t.search.title} ref={cardRef} onPointerDown={beginWindowDrag}>
        <div className="search-window__field">
          <SearchIcon className="search-window__mark" size={17} strokeWidth={1.8} absoluteStrokeWidth aria-hidden="true" />
          <input
            ref={inputRef}
            className="search-window__input"
            type="text"
            role="combobox"
            aria-label={t.search.title}
            aria-expanded={flat.length > 0}
            aria-controls="search-results"
            value={query}
            placeholder={t.search.placeholder}
            onChange={(event) => { setQuery(event.target.value); setSelected(0); setError(""); }}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="search-window__close" aria-label={t.search.close}
            onClick={() => void hide()}>
            <X size={16} strokeWidth={1.8} absoluteStrokeWidth aria-hidden="true" />
          </button>
        </div>

        {error && <p className="search-window__error" role="alert">{error}</p>}
        {appsError && needle && <p className="search-window__note">{appsError}</p>}

        {!needle ? (
          <p className="search-window__hint">{t.search.emptyHint}</p>
        ) : flat.length === 0 ? (
          <p className="search-window__empty">{t.search.noResults}</p>
        ) : (
          <div id="search-results" className="search-window__results" role="listbox" aria-label={t.search.title}>
            {groups.map((group) => (
              <section key={group.key} className="search-window__group">
                <h2 className="search-window__group-title">{group.label}</h2>
                <ul className="search-window__list">
                  {group.items.map((item) => {
                    const index = flat.indexOf(item);
                    return (
                      <li
                        key={item.key}
                        id={`search-result-${index}`}
                        role="option"
                        aria-selected={index === active}
                        className={`search-window__row${index === active ? " search-window__row--active" : ""}`}
                        onPointerMove={() => { if (index !== active) setSelected(index); }}
                        onClick={() => execute(item)}
                      >
                        <span className="search-window__row-title">{item.title}</span>
                        {item.detail && <span className="search-window__row-detail">{item.detail}</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
