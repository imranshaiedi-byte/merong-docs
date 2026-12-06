import { Fragment, useState } from "react";
import { useSettings, useTranslation } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsInput, SettingsSection, SettingsSelect } from "@getpaseo/plugin/client/ui";
import { readerSettings } from "../shared/reader-settings";
import { allowedShortcut, conflictingShortcut, defaultModifiers, keyboardShortcuts, modifierChoices, normalizeShortcut,
  type KeyboardShortcut, type ModifiedShortcut, type ReaderShortcuts } from "../shared/reader-shortcuts";
import { messages } from "./messages";

const findActions = ["find", "closeFind", "nextMatch", "previousMatch"] as const;
const zoomActions = ["zoomIn", "zoomOut", "resetZoom", "wheelZoom"] as const;
const navigationActions = ["forcePan", "panUp", "panDown", "panLeft", "panRight", "scrollPageUp", "scrollPageDown", "closeCellMenu"] as const;
const presets: Record<KeyboardShortcut, readonly string[]> = {
  find: ["Ctrl/Cmd+Shift+F", "F3"],
  closeFind: ["Ctrl/Cmd+Escape"],
  nextMatch: ["F3", "Ctrl/Cmd+ArrowDown"],
  previousMatch: ["Shift+F3", "Ctrl/Cmd+ArrowUp"],
  zoomIn: ["Alt+ArrowUp", "Ctrl/Cmd+ArrowUp"],
  zoomOut: ["Alt+ArrowDown", "Ctrl/Cmd+ArrowDown"],
  resetZoom: ["Alt+0", "Home"],
  panUp: ["W", "K"], panDown: ["S", "J"], panLeft: ["A", "H"], panRight: ["D", "L"],
  scrollPageUp: ["Shift+ArrowUp", "Ctrl/Cmd+ArrowUp"],
  scrollPageDown: ["Shift+ArrowDown", "Ctrl/Cmd+ArrowDown"],
  closeCellMenu: ["Shift+Escape", "Backspace"],
};

function shortcutLabel(value: string) {
  return value.replace(/Ctrl\/Cmd/g, "Ctrl / ⌘").replace(/Cmd/g, "⌘").replace(/Alt/g, "Alt / Option")
    .replace(/Plus/g, "+").replace(/Arrow(Up|Down|Left|Right)/g, (_, direction: "Up" | "Down" | "Left" | "Right") =>
      ({ Up: "↑", Down: "↓", Left: "←", Right: "→" })[direction]);
}

function isModifier(action: KeyboardShortcut | ModifiedShortcut): action is ModifiedShortcut {
  return action === "forcePan" || action === "wheelZoom";
}

export function ReaderSettings() {
  const settings = useSettings(readerSettings);
  const { t } = useTranslation(messages);
  const [custom, setCustom] = useState<{ action: KeyboardShortcut; value: string }>();
  const [problem, setProblem] = useState<{ action: KeyboardShortcut | ModifiedShortcut; text: string }>();
  const ready = settings.status === "ready";
  const error = settings.saveError || settings.status === "invalid" || settings.status === "error";
  const shortcuts = ready ? settings.values.shortcuts : {};
  const disabled = !ready || settings.saving;

  async function recover() {
    if (settings.status === "invalid") await settings.reset();
    else await settings.reload();
  }

  async function saveShortcut(action: KeyboardShortcut | ModifiedShortcut, value: string) {
    if (settings.status !== "ready" || settings.saving) return;
    const next: ReaderShortcuts = { ...settings.values.shortcuts };
    if (value === "default") delete next[action];
    else next[action] = value;
    const conflict = conflictingShortcut(action, next);
    if (conflict) {
      setProblem({ action, text: t("shortcutConflict", { action: t(conflict) }) });
      return;
    }
    setProblem(undefined);
    if (await settings.save({ ...settings.values, shortcuts: next }, settings.revision)) setCustom(undefined);
  }

  function shortcutRow(action: KeyboardShortcut | ModifiedShortcut) {
    const modifier = isModifier(action);
    const defaults: readonly string[] = modifier ? [defaultModifiers[action]] : keyboardShortcuts[action];
    const choices: readonly string[] = !modifier ? presets[action]
      : action === "forcePan" ? ["Space", ...modifierChoices] : modifierChoices;
    const selected = shortcuts[action] ?? "default";
    const values = new Set(choices.filter((key) => !defaults.includes(key)));
    if (selected !== "default" && selected !== "none") values.add(selected);
    const options = [
      { value: "default", label: t("shortcutDefault", { shortcut: defaults.map(shortcutLabel).join(", ") }) },
      ...Array.from(values, (value) => ({ value, label: shortcutLabel(value) })),
      { value: "none", label: t("shortcutNone") },
      ...(!modifier ? [{ value: "custom", label: t("shortcutCustom") }] : []),
    ];
    return (
      <Fragment key={action}>
      <SettingsSelect label={t(action)} testID={`merong-shortcut-${action}`}
        hint={action === "forcePan" ? t("forcePanHint") : action === "wheelZoom" ? t("wheelZoomHint") : undefined}
        error={problem?.action === action ? problem.text : undefined}
        value={custom?.action === action ? "custom" : selected} options={options} disabled={disabled}
        onValueChange={(value) => {
          if (value === "custom" && !modifier) {
            setProblem(undefined);
            setCustom({ action, value: selected === "default" || selected === "none" ? "" : selected });
          } else void saveShortcut(action, value);
        }} />
      {custom?.action === action && (
        <>
          <SettingsInput label={t("editShortcut", { action: t(action) })} initialValue={custom.value}
            hint={t("shortcutExample")} placeholder="Ctrl/Cmd+Shift+K" disabled={disabled}
            onChangeText={(value) => {
              setCustom({ ...custom, value });
              setProblem(undefined);
            }} />
          <SettingsAction label={t("shortcutCustom")} actionLabel={t("saveShortcut")} disabled={disabled} onPress={() => {
            const key = normalizeShortcut(custom.value);
            if (!key || !allowedShortcut(custom.action, key)) {
              setProblem({ action: custom.action, text: t("invalidShortcut") });
            } else void saveShortcut(custom.action, key);
          }} />
          <SettingsAction label={t("shortcutCustom")} actionLabel={t("cancelShortcut")} onPress={() => {
            setCustom(undefined);
            setProblem(undefined);
          }} />
        </>
      )}
      </Fragment>
    );
  }

  return (
    <>
    {error && (
      <SettingsSection title={t("readerSettings")}>
        <SettingsCard>
          <SettingsAction label={t("readerSettingsError")}
            actionLabel={t(settings.status === "invalid" ? "resetReaderSettings" : "reloadReaderSettings")}
            disabled={disabled} onPress={() => { void recover(); }} />
        </SettingsCard>
      </SettingsSection>
    )}
    <SettingsSection title={t("keyboardSettings")} info={t("keyboardSettingsHint")}>
      <SettingsCard>
        <SettingsAction label={t("keyboardSettings")} hint={t("keyboardSettingsHint")}
          actionLabel={t("resetShortcuts")} disabled={disabled || !Object.keys(shortcuts).length}
          onPress={() => {
            if (settings.status !== "ready" || settings.saving) return;
            setCustom(undefined);
            setProblem(undefined);
            void settings.save({ ...settings.values, shortcuts: {} }, settings.revision);
          }} />
      </SettingsCard>
      <SettingsCard>{findActions.map(shortcutRow)}</SettingsCard>
      <SettingsCard>{zoomActions.map(shortcutRow)}</SettingsCard>
      <SettingsCard>{navigationActions.map(shortcutRow)}</SettingsCard>
    </SettingsSection>
    </>
  );
}
