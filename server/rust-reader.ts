import { createRequire } from "node:module";
import { join } from "node:path";
import { workerData } from "node:worker_threads";
import type { MarkdownReference } from "../shared/contracts";
import { officeDirectory } from "./office-location";

interface RustWorkbook {
  sheetFiles(): string;
  previewSheet(source: string): string;
}

interface RustReader {
  Workbook: new (workbook: string, relationships: string, styles: string, strings: string) => RustWorkbook;
  markdownStructure(source: string): string;
  markdownHeading(source: string): string;
  encodePageJpeg(pixels: Uint8Array, width: number, height: number, maxBytes: number): Uint8Array;
}

let runtime: Promise<RustReader> | undefined;

function readerDirectory() {
  return typeof workerData === "string" ? Promise.resolve(workerData) : officeDirectory();
}

export function rustReader() {
  return runtime ??= readerDirectory().then((directory) => {
    const requireFromPlugin = createRequire(join(directory, "package.json"));
    return requireFromPlugin("./server/generated/rust-reader.cjs") as RustReader;
  }).catch((error) => {
    runtime = undefined;
    throw error;
  });
}

export function markdownStructure(reader: RustReader, source: string) {
  return JSON.parse(reader.markdownStructure(source)) as {
    tables: [first: number, end: number][];
    references: MarkdownReference[];
  };
}
