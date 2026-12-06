import assert from "node:assert/strict";
import { mkdtemp, rm, stat, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { test, type TestContext } from "node:test";
import { pagedOfficeFileLimit, pdfFileLimit, worksheetFileLimit } from "../../shared/file-limits";
import { createEngine } from "../../server/engine";
import { loadMarkdownInfo, loadMarkdownSource } from "../../server/markdown-index";
import { loadMarkdownPage } from "../../server/markdown-page";
import { createOfficePreview } from "../../server/office-preview";
import { writeLargeText, writeScans } from "./large-file-fixtures";
import { makeLimitWorkbook, officeFixtures } from "./office-fixtures";

const MiB = 1024 * 1024;
const jpeg = /^data:image\/jpeg;base64,\/9j\//;

async function timed<Result>(context: TestContext, label: string, ceiling: number, work: () => Promise<Result>) {
  const start = performance.now();
  const result = await work();
  const elapsed = performance.now() - start;
  context.diagnostic(`${label}: ${Math.round(elapsed)} ms`);
  assert.ok(elapsed < ceiling, `${label} exceeded ${ceiling} ms`);
  return result;
}

async function nearLimit(path: string, limit: number) {
  const { size } = await stat(path);
  assert.ok(size >= limit * 0.95 && size <= limit, `${size} bytes is outside the near-limit range for ${path}`);
}

test("opens and continues reading large files near the supported limits", { timeout: 240_000 }, async (context) => {
  const root = await mkdtemp(join(tmpdir(), "merong-large-"));
  try {
    await context.test("Markdown opens at 128 MiB and navigates to the final source lines", async (child) => {
      const path = "observations.md";
      const target = 128 * MiB;
      const tail = "末页验收 End of Markdown";
      await writeLargeText(join(root, path), target, "# 观测报告\n\n", `${"中英文混合的测站记录 & coastal observatory ".repeat(20)}\n\n`, `## ${tail}\n`);
      await nearLimit(join(root, path), target);
      const first = await timed(child, "Markdown first preview", 2_000, () => loadMarkdownPage(root, path, 0));
      assert.match(first.markdown, /^# 观测报告/);
      const firstSource = await timed(child, "Markdown first source batch", 1_500, () => loadMarkdownSource(root, path, 1));
      assert.equal(firstSource.lines[0]?.text, "# 观测报告");
      assert.ok(first.nextOffset);
      const next = await timed(child, "Markdown next preview", 2_000, () =>
        loadMarkdownPage(root, path, first.nextOffset!, first.revision, first.fence, first.table, first.nextLine));
      assert.ok(next.nextOffset && next.nextOffset > first.nextOffset);
      const info = await timed(child, "Markdown full index", 15_000, () => loadMarkdownInfo(root, path));
      const final = info.headings.at(-1);
      assert.equal(final?.title, tail);
      const source = await timed(child, "Markdown jump to end", 1_500, () => loadMarkdownSource(root, path, final!.line));
      assert.equal(source.lines[0]?.text, `## ${tail}`);
    });

    await context.test("PDF renders first and final high-resolution scans", async (child) => {
      const path = "scans.pdf";
      const pages = await writeScans(join(root, path));
      await nearLimit(join(root, path), pdfFileLimit);
      const engine = createEngine();
      try {
        const first = await timed(child, "PDF first page", 8_000, () =>
          engine.dispatch({ kind: "pdf", root, path, page: 1, pixels: 1024 }));
        assert.equal(first.pages, pages);
        assert.match(first.uri, jpeg);
        const last = await timed(child, "PDF last page at higher zoom", 3_000, () =>
          engine.dispatch({ kind: "pdf", root, path, page: pages, pixels: 1500 }));
        assert.equal(last.page, pages);
        assert.notEqual(last.uri, first.uri);
        const text = await engine.dispatch({ kind: "pdf-text", root, path, page: pages });
        assert.match(text.text, new RegExp(`Scan page ${pages}`));
        await truncate(join(root, path), pdfFileLimit + 1);
        await assert.rejects(engine.dispatch({ kind: "pdf-layout", root, path }), /preview limit/);
      } finally {
        engine.stop();
      }
    });

    await context.test("Excel switches sheets and retains the final row", async (child) => {
      const path = "large.xlsx";
      const { bytes, sheets, rows } = makeLimitWorkbook(worksheetFileLimit);
      await writeFile(join(root, path), bytes);
      await nearLimit(join(root, path), worksheetFileLimit);
      const engine = createEngine();
      try {
        const read = (sheet: number) => engine.dispatch({ kind: "worksheet", root, path, sheet });
        const first = await timed(child, "Excel first sheet", 5_000, () => read(0));
        assert.equal(first.names.length, sheets);
        assert.equal(first.sheet.rows.length, rows);
        assert.equal(first.sheet.truncated, false);
        assert.equal(first.sheet.cells.at(-1)?.[2], "第 1 张表 · 末行");
        const last = await timed(child, "Excel switch to final sheet", 3_000, () => read(sheets - 1));
        assert.equal(last.sheet.cells.at(-1)?.[2], `第 ${sheets} 张表 · 末行`);
        await truncate(join(root, path), worksheetFileLimit + 1);
        await assert.rejects(read(0), /preview limit/);
      } finally {
        engine.stop();
      }
    });

    for (const fixture of officeFixtures) {
      if (fixture.extension === "xlsx") continue;
      await context.test(`${fixture.extension} renders pages with embedded scans`, async (child) => {
        const path = `scans.${fixture.extension}`;
        await writeFile(join(root, path), fixture.make(true));
        await nearLimit(join(root, path), pagedOfficeFileLimit);
        const engine = createEngine();
        const office = createOfficePreview(engine);
        try {
          const first = await timed(child, `${fixture.extension} first page including conversion`, 25_000, () =>
            office.page(root, path, 1, 640));
          assert.ok(first);
          assert.equal(first.pages, fixture.pages);
          assert.match(first.uri, jpeg);
          const last = await timed(child, `${fixture.extension} last page at higher zoom`, 3_000, () =>
            office.page(root, path, first.pages, 1024));
          assert.equal(last?.page, first.pages);
          assert.notEqual(last?.uri, first.uri);
          assert.match((await office.text(root, path, 1))?.text ?? "", /Merong Docs/i);
          await truncate(join(root, path), pagedOfficeFileLimit + 1);
          await assert.rejects(office.page(root, path, 1, 640), /preview limit/);
        } finally {
          office.stop();
          engine.stop();
        }
      });
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
