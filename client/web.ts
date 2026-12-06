import type { ViewStyle } from "react-native";
import { editableFindShortcut, matchesModifier, matchesShortcut, shortcutModifier,
  type ReaderShortcuts } from "../shared/reader-shortcuts";
import type { Contact, Point } from "./viewport-geometry";

export const webReadingWidth = { maxWidth: "var(--content-max-width, 820px)" } as unknown as ViewStyle;

type DesktopBridge = { invoke(command: "desktop_daemon_status"): Promise<unknown> };

export function getDesktopBridge() {
  if (typeof window !== "undefined") return (window as Window & { paseoDesktop?: DesktopBridge }).paseoDesktop;
}

export function downloadLocalFile(url: string, name: string) {
  if (!url.startsWith("blob:")) throw new Error("Unsupported file URL.");
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

export function setWebTitle(node: unknown, title: string) {
  if (!(node instanceof HTMLElement)) return;
  node.title = title;
  return () => node.removeAttribute("title");
}

export function applyWebTitle(node: unknown, title: string) {
  if (node instanceof HTMLElement && node.title !== title) node.title = title;
}

export function setWebCursor(node: unknown, cursor: string) {
  if (node instanceof HTMLElement) node.style.cursor = cursor;
}

export function bindMarkdownAnchors(node: unknown, onAnchor: (href: string) => boolean) {
  if (!(node instanceof HTMLElement)) return;
  const intercept = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const href = event.target.closest("a")?.getAttribute("href");
    if (!href?.startsWith("#") || !onAnchor(href)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  node.addEventListener("click", intercept, true);
  return () => node.removeEventListener("click", intercept, true);
}

const editable = "input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=textbox]";
const interactive = `${editable}, button, [role=button], [role=slider], a[href], [role=menu]`;

export function bindReaderFind(node: unknown, testID: string, shortcuts: () => ReaderShortcuts, actions: {
  open: () => void; close: () => void; move: (step: number) => void; isOpen: () => boolean;
  focusReader?: () => void;
}) {
  if (!(node instanceof HTMLElement)) return;
  const keydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const focus = document.activeElement;
    const inReader = node.contains(focus);
    const inFind = !!focus?.closest(`[data-testid="${testID}"]`) && inReader;
    const editing = !!focus?.closest(editable);
    const keys = shortcuts();
    const dialog = focus?.closest('[role="dialog"][aria-modal="true"]');
    if (focus?.closest('[role="menu"]') || dialog && !dialog.contains(node)) return;
    if (inFind && focus instanceof HTMLInputElement && editableFindShortcut(event) &&
      (matchesShortcut(event, keys, "nextMatch") || matchesShortcut(event, keys, "previousMatch"))) {
      actions.move(matchesShortcut(event, keys, "previousMatch") ? -1 : 1);
    } else if (inReader && actions.isOpen() && (!editing || inFind && editableFindShortcut(event)) &&
      matchesShortcut(event, keys, "closeFind")) {
      actions.close();
      if (actions.focusReader) actions.focusReader();
      else node.focus({ preventScroll: true });
    } else if ((inReader || node.matches(":hover")) && (!editing || inFind && editableFindShortcut(event)) &&
      (!(event.key === " " || event.key === "Enter") || !focus?.closest(interactive)) &&
      matchesShortcut(event, keys, "find")) actions.open();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("keydown", keydown, true);
  return () => window.removeEventListener("keydown", keydown, true);
}

export function focusReaderFind(node: unknown, testID: string) {
  if (node instanceof HTMLElement) {
    const input = node.querySelector<HTMLInputElement>(`[data-testid="${testID}"] input`);
    input?.focus();
    input?.select();
  }
}

export function readerSelection(node: unknown) {
  if (!(node instanceof HTMLElement)) return "";
  const selection = window.getSelection();
  return selection && node.contains(selection.anchorNode) && node.contains(selection.focusNode)
    ? selection.toString() : "";
}

export function bindReaderCopy(node: unknown, copied: () => void) {
  if (!(node instanceof HTMLElement)) return;
  const onCopy = (event: ClipboardEvent) => {
    if (event.defaultPrevented || (event.target instanceof Element && event.target.closest("input,textarea,[contenteditable=true]"))) return;
    if (readerSelection(node)) copied();
  };
  node.addEventListener("copy", onCopy);
  return () => node.removeEventListener("copy", onCopy);
}

export function focusWebReader(node: unknown) {
  if (node instanceof HTMLElement) node.focus({ preventScroll: true });
}

type WebZoomActions = { zoom: (factor: number, anchor?: Point) => void; fit: () => void };

function viewportPoint(node: HTMLElement, event: { clientX: number; clientY: number }): Point {
  const { left, top } = node.getBoundingClientRect();
  return { x: event.clientX - left, y: event.clientY - top };
}

function wheelUnits(mode: number, pageSize: number) {
  return mode === 1 ? 16 : mode === 2 ? pageSize : 1;
}

function zoomFromWheel(node: HTMLElement, event: WheelEvent, zoom: WebZoomActions["zoom"], shortcuts: ReaderShortcuts) {
  if (!matchesModifier(event, shortcuts, "wheelZoom")) return false;
  event.preventDefault();
  event.stopPropagation();
  const delta = Math.max(-160, Math.min(160, event.deltaY * wheelUnits(event.deltaMode, node.clientHeight)));
  if (delta) zoom(Math.exp(-delta / 500), viewportPoint(node, event));
  return true;
}

function bindReaderZoomKeys(node: HTMLElement, actions: WebZoomActions, shortcuts: () => ReaderShortcuts, signal: AbortSignal) {
  node.ownerDocument.defaultView?.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    const target = event.target;
    if (target instanceof Element) {
      const dialog = target.closest('[role=dialog][aria-modal=true]');
      if (target.closest(`${editable}, [role=slider], [role=menu]`) || dialog && !dialog.contains(node)) return;
    }
    if (target !== node && !(modified && (node.contains(node.ownerDocument.activeElement) || node.matches(":hover")))) return;
    const keys = shortcuts();
    if (matchesShortcut(event, keys, "zoomIn")) actions.zoom(1.25);
    else if (matchesShortcut(event, keys, "zoomOut")) actions.zoom(1 / 1.25);
    else if (matchesShortcut(event, keys, "resetZoom")) actions.fit();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
}

const scrollKeyDeltas: Record<"panLeft" | "panRight" | "panUp" | "panDown", Point> = {
  panLeft: { x: -48, y: 0 }, panRight: { x: 48, y: 0 },
  panUp: { x: 0, y: -48 }, panDown: { x: 0, y: 48 },
};
const scrollActions = ["panLeft", "panRight", "panUp", "panDown", "scrollPageUp", "scrollPageDown"] as const;

function bindReaderScrollKeys(node: HTMLElement, scroll: (delta: Point) => void, shortcuts: () => ReaderShortcuts, signal: AbortSignal) {
  node.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.target !== node) return;
    const keys = shortcuts();
    const action = scrollActions.find((key) => matchesShortcut(event, keys, key));
    if (!action) return;
    scroll(action === "scrollPageUp" ? { x: 0, y: -node.clientHeight * 0.9 }
      : action === "scrollPageDown" ? { x: 0, y: node.clientHeight * 0.9 }
        : scrollKeyDeltas[action]);
    event.preventDefault();
    event.stopPropagation();
  }, { signal });
}

function bindForcePan(node: HTMLElement, shortcuts: () => ReaderShortcuts, signal: AbortSignal,
  cursor: (forced: boolean, pointer?: PointerEvent) => void) {
  let spaceHeld = false;
  let pointer: PointerEvent | undefined;
  const active = (event: PointerEvent | KeyboardEvent) => matchesModifier(event, shortcuts(), "forcePan", spaceHeld);
  const key = (event: KeyboardEvent) => {
    if (event.key === " ") {
      if (event.type === "keyup") spaceHeld = false;
      else if (!event.defaultPrevented && !event.isComposing && shortcutModifier(shortcuts(), "forcePan") === "Space" &&
        !(event.target instanceof Element && event.target.closest(interactive)) &&
        (event.target === node || !!pointer && node.matches(":hover")) &&
        matchesModifier(event, shortcuts(), "forcePan", true)) {
        spaceHeld = true;
        event.preventDefault();
        event.stopPropagation();
      }
    }
    if (pointer) cursor(active(event), pointer);
  };
  const options = { capture: true, signal };
  node.ownerDocument.defaultView?.addEventListener("keydown", key, options);
  node.ownerDocument.defaultView?.addEventListener("keyup", key, options);
  node.ownerDocument.defaultView?.addEventListener("blur", () => {
    spaceHeld = false;
    pointer = undefined;
    cursor(false);
  }, { signal });
  node.addEventListener("pointerleave", () => {
    pointer = undefined;
    cursor(false);
  }, { signal });
  return (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return false;
    pointer = event;
    return active(event);
  };
}

export function bindWorksheetGrid(node: unknown, actions: {
  open: (point: Point) => boolean;
  dragMode: () => boolean;
  zoom: (factor: number | undefined, anchor: Point, scroll: Point) => void;
  shortcuts: () => ReaderShortcuts;
}) {
  if (!(node instanceof HTMLElement)) return;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const horizontal = node.querySelector<HTMLElement>('[data-testid="merong-worksheet-horizontal"]');
  const vertical = node.querySelector<HTMLElement>('[data-testid="merong-worksheet-vertical"]');
  if (!horizontal || !vertical) return;
  const changeZoom = (factor: number | undefined, anchor = { x: node.clientWidth / 2, y: node.clientHeight / 2 }) =>
    actions.zoom(factor, anchor, { x: horizontal.scrollLeft, y: vertical.scrollTop });
  let drag: { id: number; origin: Point; scroll: Point } | undefined;
  const updateCursor = (forced: boolean) => {
    node.style.cursor = drag ? "grabbing" : forced || actions.dragMode() ? "grab" : "";
  };
  const forcePan = bindForcePan(node, actions.shortcuts, listeners.signal, updateCursor);
  const endDrag = (event?: PointerEvent) => {
    if (!drag || event && event.pointerId !== drag.id) return;
    const { id } = drag;
    drag = undefined;
    updateCursor(event ? forcePan(event) : false);
    if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
  };
  const contextMenu = (event: MouseEvent) => {
    if (drag && event.button !== 2) {
      event.preventDefault();
      return;
    }
    if (!actions.open(viewportPoint(node, event))) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const wheel = (event: WheelEvent) => {
    if (zoomFromWheel(node, event, changeZoom, actions.shortcuts()) || event.ctrlKey || event.metaKey || !(event.target instanceof Element) ||
      !event.target.closest('[data-testid^="merong-worksheet-frozen-"]')) return;
    const before = { x: horizontal.scrollLeft, y: vertical.scrollTop };
    const shift = event.shiftKey && !event.deltaX;
    const stepX = wheelUnits(event.deltaMode, horizontal.clientWidth);
    const stepY = wheelUnits(event.deltaMode, vertical.clientHeight);
    horizontal.scrollLeft += (shift ? event.deltaY : event.deltaX) * stepX;
    if (!shift) vertical.scrollTop += event.deltaY * stepY;
    if (horizontal.scrollLeft !== before.x || vertical.scrollTop !== before.y) event.preventDefault();
  };
  node.addEventListener("contextmenu", contextMenu, { ...options, capture: true });
  node.addEventListener("wheel", wheel, { ...options, passive: false });
  node.addEventListener("pointerdown", (event) => {
    if (drag || event.pointerType !== "mouse" || !(event.target instanceof Element) || event.target.closest(interactive)) return;
    const text = event.target.closest("[data-worksheet-cell-text]");
    const forced = forcePan(event);
    if (event.button !== 1 && (event.button !== 0 || event.ctrlKey && !forced)) return;
    node.focus({ preventScroll: true });
    if (event.button === 0 && text && !actions.dragMode() && !forced) return;
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, origin: { x: event.clientX, y: event.clientY },
      scroll: { x: horizontal.scrollLeft, y: vertical.scrollTop } };
    updateCursor(forced);
  }, options);
  node.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") updateCursor(forcePan(event));
    if (!drag || drag.id !== event.pointerId) return;
    horizontal.scrollLeft = drag.scroll.x + drag.origin.x - event.clientX;
    vertical.scrollTop = drag.scroll.y + drag.origin.y - event.clientY;
  }, options);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    node.addEventListener(name, endDrag, options);
  }
  bindReaderZoomKeys(node, { zoom: changeZoom, fit: () => changeZoom(undefined) }, actions.shortcuts, listeners.signal);
  bindReaderScrollKeys(node, (delta) => {
    horizontal.scrollLeft += delta.x;
    vertical.scrollTop += delta.y;
  }, actions.shortcuts, listeners.signal);
  updateCursor(false);
  return () => {
    endDrag();
    listeners.abort();
    node.style.cursor = "";
  };
}

export function bindWorksheetMenuDismiss(node: unknown, close: () => void, shortcuts: () => ReaderShortcuts) {
  if (!(node instanceof HTMLElement)) return;
  node.focus({ preventScroll: true });
  const outside = (event: Event) => {
    if (event.target instanceof Node && !node.contains(event.target)) close();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.isComposing || !matchesShortcut(event, shortcuts(), "closeCellMenu")) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("wheel", outside, { capture: true, passive: true });
  node.addEventListener("keydown", escape);
  return () => {
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("wheel", outside, true);
    node.removeEventListener("keydown", escape);
  };
}

export function observeCodeFont(node: unknown, update: (size: number, family: string, digitWidth: number) => void) {
  if (!(node instanceof HTMLElement)) return;
  const canvas = node.ownerDocument.createElement("canvas").getContext("2d");
  let observedCode: Element | null = null;
  const measure = () => {
    const code = node.querySelector('[data-paseo-md-copy="code"]')
      ?? node.querySelector("pre code, pre, code, [data-pmono] [dir]");
    if (!code) return;
    if (code !== observedCode) {
      if (observedCode) observer.unobserve(observedCode);
      observedCode = code;
      observer.observe(code);
    }
    const style = getComputedStyle(code);
    const fontSize = style.fontSize;
    const family = style.getPropertyValue("--fontFamily-mono").trim() || style.fontFamily;
    const size = Number.parseFloat(fontSize);
    if (!(size > 0)) return;
    if (canvas) canvas.font = `${fontSize} ${family}`;
    update(size, family, canvas?.measureText("0").width ?? size * 0.62);
  };
  const observer = new ResizeObserver(measure);
  const appearance = new MutationObserver(measure);
  observer.observe(node);
  appearance.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style"] });
  node.ownerDocument.fonts?.addEventListener("loadingdone", measure);
  measure();
  return () => {
    observer.disconnect();
    appearance.disconnect();
    node.ownerDocument.fonts?.removeEventListener("loadingdone", measure);
  };
}

export function revealMarkdownMatch(node: unknown) {
  if (!(node instanceof HTMLElement)) return;
  const match = node.querySelector('[data-active-match="true"]');
  if (!match) return;
  for (let scroller = match.parentElement; scroller && node.contains(scroller); scroller = scroller.parentElement) {
    if (scroller.scrollWidth <= scroller.clientWidth || !["auto", "scroll"].includes(getComputedStyle(scroller).overflowX)) continue;
    const viewport = scroller.getBoundingClientRect();
    const marker = match.getBoundingClientRect();
    const gutter = match.closest('[data-source-row="true"]')?.querySelector('[data-source-gutter="true"]')?.getBoundingClientRect();
    const left = Math.max(viewport.left, gutter?.right ?? viewport.left);
    if (marker.left < left || marker.right > viewport.right) scroller.scrollLeft += marker.left - left - 12;
    return;
  }
}

export function bindWebSliderKeys(node: unknown, change: (value: number) => void) {
  if (!(node instanceof HTMLElement)) return;
  const keydown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const value = Number(node.getAttribute("aria-valuenow"));
    switch (event.key) {
      case "ArrowDown": case "ArrowLeft": change(value - 5); break;
      case "ArrowUp": case "ArrowRight": change(value + 5); break;
      case "Home": change(Number(node.getAttribute("aria-valuemin"))); break;
      case "End": change(Number(node.getAttribute("aria-valuemax"))); break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  node.addEventListener("keydown", keydown);
  return () => node.removeEventListener("keydown", keydown);
}

export function bindWebGestures(node: unknown, actions: {
  contacts: (contacts: Contact[], pointerType: string, forcePan?: boolean) => boolean | void;
  shortcuts: () => ReaderShortcuts;
  overText?: (point: Point) => boolean;
  selectedText?: () => string;
  onCopied?: () => void;
  scroll: (delta: Point) => void;
  zoom: WebZoomActions["zoom"];
  fit: () => void;
}) {
  if (!(node instanceof HTMLElement)) return;
  const surface = node;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const pointers = new Map<number, Contact>();
  let forcedDrag = false;
  const position = (event: { clientX: number; clientY: number }) => viewportPoint(surface, event);
  const hover = (forced: boolean, event?: PointerEvent) => {
    if (!pointers.size) surface.style.cursor = !forced && event && actions.overText?.(position(event)) ? "text" : "grab";
  };
  const forcePan = bindForcePan(surface, actions.shortcuts, listeners.signal, hover);
  const changed = (event: PointerEvent) => {
    const selecting = actions.contacts([...pointers.values()].slice(0, 2), event.pointerType, forcedDrag);
    if (pointers.size) surface.style.cursor = selecting ? "text" : "grabbing";
    else {
      forcedDrag = false;
      hover(forcePan(event), event);
    }
  };
  surface.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target instanceof Element && event.target.closest(interactive)) return;
    if (!pointers.size) forcedDrag = forcePan(event);
    event.preventDefault();
    surface.focus({ preventScroll: true });
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { id: event.pointerId, ...position(event) });
    changed(event);
  }, options);
  surface.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) {
      if (event.pointerType === "mouse") hover(forcePan(event), event);
      return;
    }
    pointers.set(event.pointerId, { id: event.pointerId, ...position(event) });
    changed(event);
  }, options);
  const up = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    changed(event);
  };
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    surface.addEventListener(name, up, options);
  }
  surface.addEventListener("wheel", (event) => {
    if (zoomFromWheel(surface, event, actions.zoom, actions.shortcuts()) || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const units = wheelUnits(event.deltaMode, surface.clientHeight);
    actions.scroll({ x: event.deltaX * units, y: event.deltaY * units });
  }, { ...options, passive: false });
  if (actions.selectedText) surface.addEventListener("copy", (event) => {
    const text = actions.selectedText?.();
    if (event.target !== surface || !text || !event.clipboardData) return;
    event.clipboardData.setData("text/plain", text);
    actions.onCopied?.();
    event.preventDefault();
    event.stopPropagation();
  }, options);
  bindReaderZoomKeys(surface, actions, actions.shortcuts, listeners.signal);
  bindReaderScrollKeys(surface, actions.scroll, actions.shortcuts, listeners.signal);
  surface.style.cursor = "grab";
  return () => {
    listeners.abort();
    surface.style.cursor = "";
    actions.contacts([], "");
  };
}
