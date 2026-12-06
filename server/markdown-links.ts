import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { decodeString } from "micromark-util-decode-string";
import { markdownExtensions } from "../shared/markdown-constants";
import { markdownEvents } from "../shared/markdown-references";

const localLineSuffix = /(?::\d+(?::\d+)?(?:-\d+(?::\d+)?)?|\(\d+(?:,\d+)?(?:-\d+(?:,\d+)?)?\))$/;
const bareMarkdownFile = new RegExp(`^[^:/?#]+\\.(?:${markdownExtensions.join("|")})$`, "i");

function workspaceDestination(target: string, root: string, directory: string): string | undefined {
  if (!target || /^[/\\~#?]/.test(target)) return;
  const hash = target.indexOf("#");
  const route = hash === -1 ? target : target.slice(0, hash);
  if (route.includes("?")) return;
  const lines = localLineSuffix.exec(route)?.[0] ?? "";
  const fileRoute = route.slice(0, route.length - lines.length);
  if (/^[a-z][a-z\d+.-]*:/i.test(route) && !(lines.startsWith(":") && bareMarkdownFile.test(fileRoute))) return;
  let decoded: string;
  try {
    decoded = decodeURIComponent(fileRoute);
  } catch {
    return;
  }
  const path = relative(root, resolve(directory, decoded));
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) return;
  const encoded = path.split(sep).map((part) =>
    encodeURIComponent(part).replace(/[()]/g, (mark) => mark === "(" ? "%28" : "%29"),
  ).join("/");
  return `./${encoded}${lines}${hash === -1 ? "" : target.slice(hash)}`;
}

export function rebaseMarkdownDestination(destination: string, root: string, filePath: string) {
  return workspaceDestination(destination, root, dirname(resolve(root, filePath))) ?? destination;
}

export function rebaseMarkdownLinks(markdown: string, root: string, filePath: string): string {
  const resolvedRoot = resolve(root);
  const directory = dirname(resolve(resolvedRoot, filePath));
  if (directory === resolvedRoot || (!markdown.includes("](") && !markdown.includes("]:"))) return markdown;
  const events = markdownEvents(markdown);
  const parts: string[] = [];
  let offset = 0;
  for (const [action, token] of events) {
    if (action !== "enter" || (token.type !== "resourceDestinationString" && token.type !== "definitionDestinationString")) continue;
    const { start, end } = token;
    const destination = workspaceDestination(decodeString(markdown.slice(start.offset, end.offset)), resolvedRoot, directory);
    if (destination === undefined) continue;
    parts.push(markdown.slice(offset, start.offset), destination);
    offset = end.offset;
  }
  return offset === 0 ? markdown : parts.join("") + markdown.slice(offset);
}
