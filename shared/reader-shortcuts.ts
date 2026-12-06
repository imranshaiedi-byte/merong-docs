export const keyboardShortcuts = {
  find: ["Ctrl/Cmd+F"],
  closeFind: ["Escape"],
  nextMatch: ["Enter"],
  previousMatch: ["Shift+Enter"],
  zoomIn: ["Plus", "=", "Ctrl/Cmd+Plus", "Ctrl/Cmd+="],
  zoomOut: ["-", "Ctrl/Cmd+-"],
  resetZoom: ["0", "Ctrl/Cmd+0"],
  panLeft: ["ArrowLeft"],
  panRight: ["ArrowRight"],
  panUp: ["ArrowUp"],
  panDown: ["ArrowDown"],
  scrollPageUp: ["PageUp"],
  scrollPageDown: ["PageDown"],
  closeCellMenu: ["Escape"],
} as const;

export type KeyboardShortcut = keyof typeof keyboardShortcuts;
export type ModifiedShortcut = "forcePan" | "wheelZoom";
export type ReaderShortcuts = Partial<Record<KeyboardShortcut | ModifiedShortcut, string>>;
export const modifierChoices = ["Alt", "Shift", "Ctrl", "Cmd", "Ctrl/Cmd"] as const;
const modifiers = new Set<string>([...modifierChoices, "Space"]);
export const defaultModifiers = { forcePan: "Space", wheelZoom: "Ctrl/Cmd" } as const;

type Modifiers = { ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean };
type KeyStroke = Modifiers & { key: string; code?: string };

const keyboardModifiers = ["Ctrl", "Cmd", "Ctrl/Cmd", "Alt", "Shift"] as const;
const keyNameMap = new Map<string, string>([
  [" ", "Space"], ["spacebar", "Space"], ["esc", "Escape"], ["return", "Enter"],
  ["left", "ArrowLeft"], ["right", "ArrowRight"], ["up", "ArrowUp"], ["down", "ArrowDown"], ["+", "Plus"],
  ...["Plus", "Space", "Enter", "Escape", "Home", "End", "PageUp", "PageDown",
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Backspace", "Delete", "Insert"]
    .map((name): [string, string] => [name.toLowerCase(), name]),
]);
const modifierNameMap = new Map<string, string>([
  ["control", "Ctrl"], ["meta", "Cmd"], ["option", "Alt"], ["command", "Cmd"],
  ...keyboardModifiers.map((name): [string, string] => [name.toLowerCase(), name]),
]);
const singleKeyPattern = /^(?:[a-z0-9=,./;'\[\]\\`-]|f(?:[1-9]|1[0-2]))$/i;

function keyName(value: string) {
  return keyNameMap.get(value.toLowerCase()) ?? (singleKeyPattern.test(value) ? value.toUpperCase() : undefined);
}

export function normalizeShortcut(value: string) {
  const parts = value.trim().replace(/\+$/, "+Plus").replace(/^\+Plus$/, "Plus")
    .replace(/\+\+Plus$/, "+Plus").split("+").map((part) => part.trim());
  const key = keyName(parts.pop() ?? "");
  if (!key) return;
  const flags = parts.map((part) => modifierNameMap.get(part.toLowerCase()));
  if (flags.includes(undefined) || new Set(flags).size !== flags.length ||
      flags.includes("Ctrl/Cmd") && (flags.includes("Ctrl") || flags.includes("Cmd"))) return;
  return [...keyboardModifiers.filter((name) => flags.includes(name)), key].join("+");
}

export function shortcutKeys(settings: ReaderShortcuts, action: KeyboardShortcut): readonly string[] {
  const value = settings[action];
  if (value === "none") return [];
  const normalized = value && normalizeShortcut(value);
  return normalized ? [normalized] : keyboardShortcuts[action];
}

export function shortcutModifier(settings: ReaderShortcuts, action: ModifiedShortcut) {
  const value = settings[action];
  if (value === "none") return undefined;
  if (value && modifiers.has(value) && (action === "forcePan" || value !== "Space")) return value;
  return defaultModifiers[action];
}

function matchesModifiers(event: Modifiers, flags: readonly string[], impliedShift = false) {
  return (flags.includes("Ctrl/Cmd") ? event.ctrlKey !== event.metaKey :
    event.ctrlKey === flags.includes("Ctrl") && event.metaKey === flags.includes("Cmd")) &&
    event.altKey === flags.includes("Alt") && (impliedShift || event.shiftKey === flags.includes("Shift"));
}

export function matchesShortcut(event: KeyStroke, settings: ReaderShortcuts, action: KeyboardShortcut) {
  const key = keyName(event.key) ?? (event.altKey ? /^(?:Key|Digit)([A-Z0-9])$/.exec(event.code ?? "")?.[1] : undefined);
  return shortcutKeys(settings, action).some((shortcut) => {
    const flags = shortcut.split("+");
    if (key !== flags.pop()) return false;
    return matchesModifiers(event, flags, key === "Plus" && !flags.includes("Shift"));
  });
}

export function matchesModifier(event: Modifiers, settings: ReaderShortcuts, action: ModifiedShortcut, spaceHeld = false) {
  const modifier = shortcutModifier(settings, action);
  if (modifier === "Space") return spaceHeld && matchesModifiers(event, []);
  return !!modifier && matchesModifiers(event, [modifier]);
}

export function editableFindShortcut(event: KeyStroke) {
  return ((event.ctrlKey || event.metaKey) && !event.altKey) || /^F(?:[1-9]|1[0-2])$/.test(event.key) ||
    event.key === "Enter" || event.key === "Escape";
}

const findInputActions = new Set<KeyboardShortcut>(["closeFind", "nextMatch", "previousMatch"]);

export function allowedShortcut(action: KeyboardShortcut, shortcut: string) {
  if (!findInputActions.has(action)) return true;
  const parts = shortcut.split("+");
  const key = parts.pop()!;
  return editableFindShortcut({ key, ctrlKey: parts.includes("Ctrl") || parts.includes("Ctrl/Cmd"),
    metaKey: parts.includes("Cmd"), altKey: parts.includes("Alt"), shiftKey: parts.includes("Shift") });
}

export function conflictingShortcut(action: KeyboardShortcut | ModifiedShortcut, settings: ReaderShortcuts) {
  if (action === "closeCellMenu" || action === "wheelZoom") return;
  const actions = Object.keys(keyboardShortcuts) as KeyboardShortcut[];
  const usesSpace = (candidate: KeyboardShortcut) => shortcutKeys(settings, candidate).includes("Space");
  if (shortcutModifier(settings, "forcePan") === "Space") {
    if (action === "forcePan") return actions.find((candidate) =>
      candidate !== "closeCellMenu" && !findInputActions.has(candidate) && usesSpace(candidate));
    if (!findInputActions.has(action) && usesSpace(action)) return "forcePan";
  }
  if (action === "forcePan") return;
  for (const other of actions) {
    if (other === action || other === "closeCellMenu" ||
      action !== "find" && other !== "find" && findInputActions.has(action) !== findInputActions.has(other)) continue;
    for (const shortcut of shortcutKeys(settings, action)) {
      const parts = shortcut.split("+");
      const key = parts.pop()!;
      for (const platformKey of parts.includes("Ctrl/Cmd") ? ["Ctrl", "Cmd"] : [""]) {
        const event = { key, ctrlKey: parts.includes("Ctrl") || platformKey === "Ctrl",
          metaKey: parts.includes("Cmd") || platformKey === "Cmd", altKey: parts.includes("Alt"),
          shiftKey: parts.includes("Shift") };
        if (matchesShortcut(event, settings, other) ||
          key === "Plus" && !event.shiftKey && matchesShortcut({ ...event, shiftKey: true }, settings, other)) return other;
      }
    }
  }
}
