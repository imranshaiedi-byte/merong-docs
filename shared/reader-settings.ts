import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import { defaultModifiers, keyboardShortcuts, type KeyboardShortcut, type ModifiedShortcut } from "./reader-shortcuts";

export const readerSettings = defineSettings({
  id: "reader",
  scope: "host",
  version: 2,
  schema: z.object({
    shortcuts: z.partialRecord(z.enum([
      ...Object.keys(keyboardShortcuts) as KeyboardShortcut[],
      ...Object.keys(defaultModifiers) as ModifiedShortcut[],
    ]), z.string().max(64)).default({}),
  }),
});
