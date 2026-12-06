import { parentPort } from "node:worker_threads";
import type { EngineRequest, EngineResponse, EngineResults } from "./worker-protocol";

async function handle(request: EngineRequest): Promise<EngineResults[keyof EngineResults]> {
  switch (request.kind) {
    case "pdf":
      return (await import("./pdf-engine")).rasterizePdf(request.root, request.path, request.page, request.pixels);
    case "pdf-layout":
      return (await import("./pdf-engine")).inspectPdf(request.root, request.path);
    case "pdf-text":
      return (await import("./pdf-engine")).pdfText(request.root, request.path, request.page);
    case "pdf-search":
      return (await import("./pdf-engine")).searchPdf(request.root, request.path, request.query, request.options);
    case "office":
      return (await import("./pdf-engine")).rasterizePdfPage(request.key, async () => request.data, request.page, request.pixels);
    case "office-layout":
      return (await import("./pdf-engine")).inspectPdfPages(request.key, async () => request.data);
    case "office-text":
      return (await import("./pdf-engine")).readPdfText(request.key, async () => request.data, request.page);
    case "office-search":
      return (await import("./pdf-engine")).findPageTextMatches(request.key, async () => request.data, request.query, request.options);
    case "markdown-search":
      return (await import("./markdown-index")).findMarkdownLines(request.root, request.path, request.query, request.options, request.offset);
    case "document":
      return (await import("./structured-document")).loadStructuredDocument(request.root, request.path);
    case "worksheet":
      return (await import("./worksheet")).loadWorksheet(request.root, request.path, request.sheet);
    case "worksheet-search":
      return (await import("./worksheet")).searchWorksheet(request.root, request.path, request.sheet, request.query, request.options);
    default:
      throw new Error("Invalid document request.");
  }
}

parentPort?.on("message", async (request: EngineRequest) => {
  try {
    parentPort?.postMessage({ result: await handle(request) } satisfies EngineResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not render the document.";
    parentPort?.postMessage({ error: message } satisfies EngineResponse);
  }
});
