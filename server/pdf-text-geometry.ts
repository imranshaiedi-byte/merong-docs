import type { PDFiumDocument } from "@hyzyla/pdfium/inline";
import type { PageGlyph } from "../shared/contracts";

type Page = ReturnType<PDFiumDocument["getPage"]>;
type TextGeometryPage = {
  pageIdx: number;
  loadTextPage(): number;
  module: {
    _FPDFText_CountChars(text: number): number;
    _FPDFText_GetUnicode(text: number, index: number): number;
    _FPDFText_GetLooseCharBox(text: number, index: number, rect: number): number;
    _FPDF_PageToDevice(page: number, x: number, y: number, width: number, height: number, rotation: number,
      pdfX: number, pdfY: number, deviceX: number, deviceY: number): number;
    HEAPF32: Float32Array;
    HEAP32: Int32Array;
    wasmExports: { malloc(size: number): number; free(address: number): void };
  };
};

const resolution = 10_000;
const maxGlyphs = 16_384;

export function readPageText(page: Page, positioned: boolean) {
  const { module, pageIdx, loadTextPage } = page as unknown as TextGeometryPage;
  const textPage = loadTextPage.call(page);
  const count = module._FPDFText_CountChars(textPage);
  const buffer = positioned ? module.wasmExports.malloc(16) : 0;
  if (positioned && !buffer) throw new Error("Could not allocate the page text buffer.");
  const slot = buffer >>> 2;
  let text = "";
  const glyphs: PageGlyph[] = [];
  try {
    for (let index = 0; index < Math.min(count, maxGlyphs); index++) {
      const code = module._FPDFText_GetUnicode(textPage, index);
      if (code <= 0 || code > 0x10ffff || code === 13) continue;
      const start = text.length;
      text += String.fromCodePoint(code);
      if (!positioned || code === 10 || !module._FPDFText_GetLooseCharBox(textPage, index, buffer)) continue;
      const f32 = module.HEAPF32;
      const left = f32[slot];
      const top = f32[slot + 1];
      const right = f32[slot + 2];
      const bottom = f32[slot + 3];
      if (!(right > left && top > bottom)) continue;
      const i32 = module.HEAP32;
      module._FPDF_PageToDevice(pageIdx, 0, 0, resolution, resolution, 0, left, top, buffer, buffer + 4);
      const firstX = i32[slot];
      const firstY = i32[slot + 1];
      module._FPDF_PageToDevice(pageIdx, 0, 0, resolution, resolution, 0, right, bottom, buffer, buffer + 4);
      const lastX = i32[slot];
      const lastY = i32[slot + 1];
      if (firstX === lastX || firstY === lastY) continue;
      glyphs.push([start, text.length, Math.min(firstX, lastX) / resolution, Math.min(firstY, lastY) / resolution,
        Math.max(firstX, lastX) / resolution, Math.max(firstY, lastY) / resolution]);
    }
    return { text, glyphs, truncated: count > maxGlyphs };
  } finally {
    if (buffer) module.wasmExports.free(buffer);
  }
}
