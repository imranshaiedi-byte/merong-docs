import { useSettings, useTranslation, type PluginFilePanelProps, type PluginHostProps } from "@getpaseo/plugin/client";
import { Icon, WorkspaceRowBadge } from "@getpaseo/plugin/client/ui";
import { Platform, Pressable, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { readerSettings } from "../shared/reader-settings";
import type { ReaderShortcuts } from "../shared/reader-shortcuts";
import { messages } from "./messages";
import { setWebTitle } from "./web";

export type Theme = PluginHostProps["theme"];

const defaultShortcuts: ReaderShortcuts = {};
const decimalFormatters = new Map<string, Intl.NumberFormat>();
const integerFormatters = new Map<string, Intl.NumberFormat>();

function formatNumber(locale: string, value: number, decimals: boolean) {
  const cache = decimals ? decimalFormatters : integerFormatters;
  let formatter = cache.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, decimals ? { maximumFractionDigits: 2 } : undefined);
    cache.set(locale, formatter);
  }
  return formatter.format(value);
}

export function isTabActive(tab: PluginFilePanelProps["tab"]) {
  return (tab as typeof tab & { active?: boolean }).active !== false;
}

export function useReaderShortcuts() {
  const settings = useSettings(readerSettings);
  const current = useRef(defaultShortcuts);
  current.current = settings.status === "ready" ? settings.values.shortcuts : defaultShortcuts;
  return current;
}

export function useWebTitle<T = View>(value?: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (Platform.OS === "web" && value) return setWebTitle(ref.current, value);
  }, [value]);
  return ref;
}

export function Control({ title, icon, label, theme, compact, disabled = false, selected, small, onPress }: {
  title: string;
  icon?: string;
  label?: string;
  theme: Theme;
  compact: boolean;
  disabled?: boolean;
  selected?: boolean;
  small?: boolean;
  onPress: () => void;
}) {
  const hint = useWebTitle(icon || label ? title : undefined);
  const size = small ? 25 : compact ? 40 : 32;
  return (
    <Pressable
      ref={hint}
      onPress={onPress}
      hitSlop={small ? 4 : undefined}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled, selected }}
      {...(Platform.OS === "web" && selected !== undefined ? { "aria-pressed": selected } : {})}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        height: size,
        minWidth: size,
        paddingHorizontal: icon ? 0 : 8,
        borderRadius: 6,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected || pressed || hovered ? theme.colors.surface2 : "transparent",
        opacity: disabled ? 0.45 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={small ? 14 : 18} color={small ? theme.colors.foregroundMuted : theme.colors.foreground} /> : (
        <Text style={{ color: theme.colors.foreground, fontSize: 13, fontWeight: selected ? "600" : "500" }}>
          {label ?? title}
        </Text>
      )}
    </Pressable>
  );
}

const ReaderFileBadge = memo(function ReaderFileBadge({ size, lines }: { size?: number; lines?: number }) {
  const { t, locale } = useTranslation(messages);
  const labels: string[] = [];
  if (size !== undefined) {
    const [unit, divisor]: [string, number] = size < 1024 ? ["B", 1] : size < 1024 ** 2 ? ["KiB", 1024]
      : size < 1024 ** 3 ? ["MiB", 1024 ** 2] : ["GiB", 1024 ** 3];
    labels.push(`${formatNumber(locale, size / divisor, true)} ${unit}`);
  }
  if (lines !== undefined) labels.push(t("fileLines", { lines: formatNumber(locale, lines, false) }));
  if (!labels.length) return null;
  return <WorkspaceRowBadge label={labels.join(" · ")} />;
});

export function Toolbar({ theme, children, filePanel, lines, nativePrimary }: {
  theme: Theme; children: ReactNode; filePanel?: PluginFilePanelProps; lines?: number; nativePrimary?: ReactNode;
}) {
  const { t } = useTranslation(messages);
  const row: ViewStyle = {
    alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 8, paddingVertical: 4,
  };
  const background = { borderBottomWidth: 1, borderBottomColor: theme.colors.border, backgroundColor: theme.colors.surface0 };
  const tab = filePanel?.tab as (PluginFilePanelProps["tab"] & { close?: () => void }) | undefined;
  const native = Platform.OS !== "web";
  const close = !native && filePanel && !filePanel.layout.compact ? tab?.close : undefined;
  return (
    <View style={background}>
      {native && nativePrimary && (
        <View style={[row, { paddingBottom: 0 }]}>{nativePrimary}</View>
      )}
      <View style={row}>
        {children}
        {filePanel && (
          <View testID={lines === undefined ? "merong-file-metadata" : "merong-markdown-metadata"}
            style={{ marginLeft: "auto", flexShrink: 1, minWidth: 0 }}>
            <ReaderFileBadge size={filePanel.file.size} lines={lines} />
          </View>
        )}
        {close && <Control icon="X" title={t("closeReader")} theme={theme} compact={false} onPress={close} />}
      </View>
    </View>
  );
}

export function ReaderInput({ theme, style, ...props }: TextInputProps & { theme: Theme }) {
  return <TextInput {...props} style={[{
    flexGrow: 1, flexShrink: 1, minWidth: 84, paddingHorizontal: 8, paddingVertical: 5,
    color: theme.colors.foreground, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 6,
  }, style]} placeholderTextColor={theme.colors.foregroundMuted} />;
}

export function ReadError({ theme, label, error, retry, onRetry, compact }: {
  theme: Theme; label: string; error: unknown; retry: string; onRetry: () => void; compact: boolean;
}) {
  const { t } = useTranslation(messages);
  const message = error instanceof Error ? error.message : "";
  const detail = message.includes("PDF exceeds the preview limit") ? t("pdfTooLarge")
    : message.includes("Document exceeds the preview limit") ? t("documentTooLarge")
    : message.includes("supports UTF-8") ? t("textEncoding")
    : message.includes("File changed") || message.includes("File ended") ? t("fileChanged")
    : message.includes("outside the workspace") ? t("outsideWorkspace")
    : message.includes("File is no longer available") || message.includes("ENOENT") ? t("fileUnavailable")
    : undefined;
  return (
    <View accessibilityRole="alert" style={{ alignItems: "flex-start", gap: 6, padding: 16 }}>
      <Text style={{ color: theme.colors.foreground, fontWeight: "600" }}>{label}</Text>
      {detail && <Text selectable style={{ color: theme.colors.foregroundMuted }}>{detail}</Text>}
      <Control title={retry} onPress={onRetry} theme={theme} compact={compact} />
    </View>
  );
}

export function useFileGeneration(file: PluginFilePanelProps["file"]) {
  const [generation, setGeneration] = useState(0);
  useEffect(() => file.watch(() => setGeneration((value) => value + 1)), [file]);
  return generation;
}
