import { readJson, writeJson } from "../../lib/storage.ts";

export const QUICK_ACTIONS_KEY = "fly-island-quick-actions";
export const MAX_QUICK_ACTIONS = 20;
export const QUICK_ACTION_NAME_LIMIT = 20;

export const QUICK_ACTION_KINDS = ["open-path", "open-page", "open-settings", "scenario", "screenshot"] as const;
export type QuickActionKind = (typeof QUICK_ACTION_KINDS)[number];

export type QuickAction = {
  id: string;
  name: string;
  kind: QuickActionKind;
  /** A path or URL, an island page id, a settings category, or a scenario id. */
  target: string;
  /** Optional global shortcut; empty means none. */
  shortcut: string;
};

function isKind(value: unknown): value is QuickActionKind {
  return typeof value === "string" && (QUICK_ACTION_KINDS as readonly string[]).includes(value);
}

export function normalizeQuickActions(value: unknown): QuickAction[] {
  if (!Array.isArray(value)) return [];
  const actions: QuickAction[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const { id, name, kind, target, shortcut } = record;
    if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim()) continue;
    if (!isKind(kind) || typeof target !== "string" || !target.trim()) continue;
    if (actions.some((action) => action.id === id)) continue;
    actions.push({
      id,
      name: name.trim().slice(0, QUICK_ACTION_NAME_LIMIT),
      kind,
      target: target.trim(),
      shortcut: typeof shortcut === "string" ? shortcut.trim() : "",
    });
    if (actions.length === MAX_QUICK_ACTIONS) break;
  }
  return actions;
}

export function loadQuickActions(): QuickAction[] {
  return normalizeQuickActions(readJson(QUICK_ACTIONS_KEY));
}

export function saveQuickActions(actions: QuickAction[]): boolean {
  return writeJson(QUICK_ACTIONS_KEY, normalizeQuickActions(actions));
}

export function addQuickAction(actions: QuickAction[], name: string, kind: QuickActionKind, target: string, id: string): QuickAction[] {
  const trimmed = name.trim();
  if (!trimmed || !target.trim() || !id.trim() || actions.length >= MAX_QUICK_ACTIONS) return actions;
  return [...actions, { id, name: trimmed.slice(0, QUICK_ACTION_NAME_LIMIT), kind, target: target.trim(), shortcut: "" }];
}

export function removeQuickAction(actions: QuickAction[], id: string): QuickAction[] {
  return actions.filter((action) => action.id !== id);
}
