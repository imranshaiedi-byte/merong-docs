const { execFile } = require("node:child_process");
const { open, readdir, readFile, stat } = require("node:fs/promises");
const { homedir } = require("node:os");
const { basename, extname, join, win32 } = require("node:path");
const { promisify } = require("node:util");
const { fromBufferPromise } = require("yauzl");

const execFileAsync = promisify(execFile);

const FONT_EXTENSIONS = new Set([".ttf", ".otf", ".ttc", ".otc"]);
const MAX_XML_ENTRY_BYTES = 8 * 1024 * 1024;
const MAX_XML_TOTAL_BYTES = 32 * 1024 * 1024;
const MAX_NAME_TABLE_BYTES = 1024 * 1024;
const DEFAULT_MAX_FILE_BYTES = 48 * 1024 * 1024;
const DEFAULT_MAX_TOTAL_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_FILES = 48;

const FILENAME_FAMILY_ALIASES = {
  times: "timesnewroman",
  timesbd: "timesnewroman",
  timesi: "timesnewroman",
  timesbi: "timesnewroman",
  arial: "arial",
  arialbd: "arial",
  ariali: "arial",
  arialbi: "arial",
  cour: "couriernew",
  courbd: "couriernew",
  couri: "couriernew",
  courbi: "couriernew",
  calibri: "calibri",
  calibrib: "calibri",
  calibrii: "calibri",
  calibriz: "calibri",
  calibril: "calibri",
  calibrili: "calibri",
  cambria: "cambria",
  cambriab: "cambria",
  cambriai: "cambria",
  cambriaz: "cambria",
  georgia: "georgia",
  georgiab: "georgia",
  georgiai: "georgia",
  georgiaz: "georgia",
  verdana: "verdana",
  verdanab: "verdana",
  verdanai: "verdana",
  verdanaz: "verdana",
  tahoma: "tahoma",
  tahomabd: "tahoma",
  trebuc: "trebuchetms",
  trebucbd: "trebuchetms",
  trebucit: "trebuchetms",
  trebucbi: "trebuchetms",
  consola: "consolas",
  consolab: "consolas",
  consolai: "consolas",
  consolaz: "consolas",
  simsun: "simsun",
  simsunb: "simsun",
  simhei: "simhei",
  msyh: "microsoftyahei",
  msyhbd: "microsoftyahei",
  msyhl: "microsoftyahei",
  simkai: "kaiti",
  simfang: "fangsong",
  deng: "dengxian",
  dengb: "dengxian",
  dengl: "dengxian",
  pingfang: "pingfangsc",
  songti: "songtisc",
  stsong: "stsong",
  stheiti: "stheiti",
  stkaiti: "stkaiti",
  stfangsong: "stfangsong",
};

const FONT_SUBSTITUTIONS = {
  timesnewroman: ["timesnewroman", "liberationserif", "caladea", "dejavuserif", "notoserif", "nimbusroman"],
  times: ["timesnewroman", "liberationserif", "caladea", "dejavuserif", "nimbusroman"],
  georgia: ["georgia", "liberationserif", "caladea", "dejavuserif"],
  cambria: ["cambria", "caladea", "liberationserif", "dejavuserif"],
  arial: ["arial", "liberationsans", "carlito", "dejavusans", "notosans", "nimbussans"],
  helvetica: ["helvetica", "arial", "liberationsans", "carlito", "dejavusans", "nimbussans"],
  calibri: ["calibri", "carlito", "liberationsans", "dejavusans"],
  verdana: ["verdana", "dejavusans", "liberationsans", "carlito"],
  tahoma: ["tahoma", "dejavusans", "liberationsans"],
  trebuchetms: ["trebuchetms", "liberationsans", "carlito", "dejavusans"],
  segoeui: ["segoeui", "liberationsans", "carlito", "dejavusans"],
  courier: ["couriernew", "liberationmono", "dejavusansmono", "notosansmono", "nimbusmono"],
  couriernew: ["couriernew", "liberationmono", "dejavusansmono", "notosansmono", "nimbusmono"],
  consolas: ["consolas", "liberationmono", "dejavusansmono", "notosansmono"],
  monaco: ["monaco", "liberationmono", "dejavusansmono"],
  menlo: ["menlo", "liberationmono", "dejavusansmono"],
  宋体: ["simsun", "宋体", "stsong", "songtisc", "notoserifcjksc", "notoserifsc", "sourcehanserifsc", "wqyzenhei"],
  simsun: ["simsun", "宋体", "stsong", "songtisc", "notoserifcjksc", "notoserifsc", "sourcehanserifsc"],
  新宋体: ["nsimsun", "simsun", "宋体", "songtisc", "notoserifcjksc", "notoserifsc"],
  nsimsun: ["nsimsun", "simsun", "宋体", "songtisc", "notoserifcjksc", "notoserifsc"],
  仿宋: ["fangsong", "仿宋", "stfangsong", "notoserifcjksc", "notoserifsc"],
  fangsong: ["fangsong", "仿宋", "stfangsong", "notoserifcjksc", "notoserifsc"],
  黑体: ["simhei", "黑体", "stheiti", "heitisc", "notosanscjksc", "notosanssc", "sourcehansanssc", "wqyzenhei"],
  simhei: ["simhei", "黑体", "stheiti", "heitisc", "notosanscjksc", "notosanssc", "sourcehansanssc", "wqyzenhei"],
  微软雅黑: ["microsoftyahei", "微软雅黑", "pingfangsc", "notosanscjksc", "notosanssc", "sourcehansanssc", "wqyzenhei"],
  microsoftyahei: ["microsoftyahei", "微软雅黑", "pingfangsc", "notosanscjksc", "notosanssc", "sourcehansanssc", "wqyzenhei"],
  等线: ["dengxian", "等线", "pingfangsc", "notosanscjksc", "notosanssc", "sourcehansanssc"],
  dengxian: ["dengxian", "等线", "pingfangsc", "notosanscjksc", "notosanssc", "sourcehansanssc"],
  苹方: ["pingfangsc", "苹方", "notosanscjksc", "notosanssc", "microsoftyahei"],
  pingfangsc: ["pingfangsc", "苹方", "notosanscjksc", "notosanssc", "microsoftyahei"],
  楷体: ["kaiti", "楷体", "stkaiti", "kaitisc", "notoserifcjksc"],
  kaiti: ["kaiti", "楷体", "stkaiti", "kaitisc", "notoserifcjksc"],
  notosanssc: ["notosanssc", "notosanscjksc", "sourcehansanssc", "microsoftyahei", "pingfangsc"],
  notoserifsc: ["notoserifsc", "notoserifcjksc", "sourcehanserifsc", "simsun", "songtisc"],
};

const LATIN_BASELINE_FAMILIES = [
  "liberationserif",
  "liberationsans",
  "liberationmono",
  "carlito",
  "caladea",
  "dejavuserif",
  "dejavusans",
  "dejavusansmono",
  "timesnewroman",
  "arial",
  "couriernew",
];

const CJK_BASELINE_FAMILIES = [
  "simsun",
  "microsoftyahei",
  "pingfangsc",
  "songtisc",
  "notoserifcjksc",
  "notosanscjksc",
  "notoserifsc",
  "notosanssc",
  "wqyzenhei",
];

function normalizeFontKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[\s\-_'".,]+/g, "");
}

function decodeXmlEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function isBodyOfficeXml(fileName, extension) {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith(".xml")) return false;
  if (extension === "docx") {
    return (
      lower === "word/document.xml" ||
      lower.startsWith("word/header") ||
      lower.startsWith("word/footer") ||
      lower === "word/footnotes.xml" ||
      lower === "word/endnotes.xml"
    );
  }
  if (extension === "pptx") {
    return lower.startsWith("ppt/slides/slide");
  }
  if (extension === "xlsx") {
    return lower === "xl/sharedstrings.xml" || lower.startsWith("xl/worksheets/sheet");
  }
  return false;
}

function isStyleOrThemeOfficeXml(fileName, extension) {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith(".xml")) return false;
  if (extension === "docx") {
    return lower === "word/styles.xml" || lower.startsWith("word/theme/");
  }
  if (extension === "pptx") {
    return (
      lower === "ppt/presentation.xml" ||
      lower.startsWith("ppt/slidelayouts/") ||
      lower.startsWith("ppt/slidemasters/") ||
      lower.startsWith("ppt/theme/")
    );
  }
  if (extension === "xlsx") {
    return lower === "xl/styles.xml" || lower.startsWith("xl/theme/");
  }
  return false;
}

const CJK_CHAR_RE = /[\u3001-\u303F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{2EBFF}]/u;
const KANA_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\uFF65-\uFF9F]/;
const HANGUL_CHAR_RE = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;

function detectTextScripts(xml, scripts) {
  for (const match of xml.matchAll(/>([^<]+)</g)) {
    const text = match[1];
    if (!scripts.hasCjk && CJK_CHAR_RE.test(text)) scripts.hasCjk = true;
    if (!scripts.hasKana && KANA_CHAR_RE.test(text)) scripts.hasKana = true;
    if (!scripts.hasHangul && HANGUL_CHAR_RE.test(text)) scripts.hasHangul = true;
    if (scripts.hasCjk && scripts.hasKana && scripts.hasHangul) break;
  }
}

function collectReferencedStyleIds(xml, styleIds) {
  for (const match of xml.matchAll(/<w:(?:pStyle|rStyle|tblStyle)\b[^>]*\bw:val\s*=\s*(["'])(.*?)\1/g)) {
    const id = decodeXmlEntities(match[2]).trim();
    if (id) styleIds.add(id);
  }
}

function addFontName(out, raw) {
  const name = decodeXmlEntities(raw).trim();
  if (name && !name.startsWith("+")) out.add(name);
}

function extractFontsFromXmlFragment(xml, out, { includeEastAsia = true } = {}) {
  const attrPattern = includeEastAsia
    ? /\bw:(?:ascii|eastAsia|hAnsi|cs)="([^"]+)"/g
    : /\bw:(?:ascii|hAnsi|cs)="([^"]+)"/g;
  for (const tag of xml.matchAll(/<w:rFonts\b[^>]*>/g)) {
    for (const match of tag[0].matchAll(attrPattern)) {
      addFontName(out, match[1]);
    }
  }
  for (const match of xml.matchAll(/<a:latin\b[^>]*\btypeface="([^"]+)"/g)) {
    addFontName(out, match[1]);
  }
  for (const match of xml.matchAll(/<a:cs\b[^>]*\btypeface="([^"]+)"/g)) {
    addFontName(out, match[1]);
  }
  if (includeEastAsia) {
    for (const match of xml.matchAll(/<a:ea\b[^>]*\btypeface="([^"]+)"/g)) {
      addFontName(out, match[1]);
    }
  }
  for (const match of xml.matchAll(/<name\b[^>]*\bval="([^"]+)"/g)) {
    addFontName(out, match[1]);
  }
}

function extractFontsFromThemeXml(xml, out, scripts) {
  const includeEastAsia = scripts.hasCjk || scripts.hasKana || scripts.hasHangul;
  extractFontsFromXmlFragment(xml, out, { includeEastAsia });
  for (const tag of xml.matchAll(/<a:font\b[^>]*>/g)) {
    const scriptMatch = tag[0].match(/\bscript="([^"]+)"/);
    const typefaceMatch = tag[0].match(/\btypeface="([^"]+)"/);
    if (!scriptMatch || !typefaceMatch) continue;
    const script = scriptMatch[1];
    if ((script === "Hans" || script === "Hant") && scripts.hasCjk) {
      addFontName(out, typefaceMatch[1]);
    } else if (script === "Jpan" && scripts.hasKana) {
      addFontName(out, typefaceMatch[1]);
    } else if (script === "Hang" && scripts.hasHangul) {
      addFontName(out, typefaceMatch[1]);
    }
  }
}

function extractFontsFromStylesXml(xml, out, referencedStyleIds, includeEastAsia) {
  for (const match of xml.matchAll(/<w:docDefaults\b[\s\S]*?<\/w:docDefaults>/g)) {
    extractFontsFromXmlFragment(match[0], out, { includeEastAsia });
  }
  const styles = new Map();
  const pending = new Set(referencedStyleIds);
  for (const match of xml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const id = match[1].match(/\bw:styleId\s*=\s*(["'])(.*?)\1/)?.[2];
    if (!id) continue;
    const styleId = decodeXmlEntities(id).trim();
    styles.set(styleId, match[2]);
    if (styleId === "Normal" || /\bw:default\s*=\s*(["'])(?:1|on|true)\1/.test(match[1])) pending.add(styleId);
  }
  for (const styleId of pending) {
    const style = styles.get(styleId);
    if (!style) continue;
    extractFontsFromXmlFragment(style, out, { includeEastAsia });
    const parent = style.match(/<w:basedOn\b[^>]*\bw:val\s*=\s*(["'])(.*?)\1/)?.[2];
    if (parent) pending.add(decodeXmlEntities(parent).trim());
  }
}

async function extractDocumentFontInfo(content, extension) {
  const fonts = new Set();
  const scripts = { hasCjk: false, hasKana: false, hasHangul: false };
  if (!Buffer.isBuffer(content) && !(content instanceof Uint8Array)) return { fonts, scripts };
  const ext = String(extension || "").toLowerCase();
  if (!["docx", "pptx", "xlsx"].includes(ext)) return { fonts, scripts };

  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
  const archive = await fromBufferPromise(buffer, { lazyEntries: true, validateEntrySizes: true }).catch(() => null);
  if (!archive) return { fonts, scripts };

  let totalBytes = 0;
  const bodyXmls = [];
  const styleXmls = [];
  const referencedStyleIds = new Set();
  try {
    for await (const entry of archive.eachEntry()) {
      const fileName = entry.fileName;
      const isBody = isBodyOfficeXml(fileName, ext);
      const isStyleOrTheme = !isBody && isStyleOrThemeOfficeXml(fileName, ext);
      if (!isBody && !isStyleOrTheme) continue;
      if (entry.uncompressedSize > MAX_XML_ENTRY_BYTES) continue;
      if (totalBytes + entry.uncompressedSize > MAX_XML_TOTAL_BYTES) break;
      totalBytes += entry.uncompressedSize;
      const stream = await archive.openReadStreamPromise(entry);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const xml = Buffer.concat(chunks).toString("utf8");
      if (isBody) {
        detectTextScripts(xml, scripts);
        if (ext === "docx") collectReferencedStyleIds(xml, referencedStyleIds);
        bodyXmls.push(xml);
      } else {
        styleXmls.push({ fileName: fileName.toLowerCase(), xml });
      }
    }
  } catch {
    return { fonts, scripts };
  } finally {
    archive.close();
  }

  const includeEastAsia = scripts.hasCjk || scripts.hasKana || scripts.hasHangul;
  for (const xml of bodyXmls) {
    extractFontsFromXmlFragment(xml, fonts, { includeEastAsia });
  }
  for (const { fileName, xml } of styleXmls) {
    if (fileName.includes("/theme/")) {
      extractFontsFromThemeXml(xml, fonts, scripts);
    } else if (fileName === "word/styles.xml") {
      extractFontsFromStylesXml(xml, fonts, referencedStyleIds, includeEastAsia);
    } else {
      extractFontsFromXmlFragment(xml, fonts, { includeEastAsia });
    }
  }
  return { fonts, scripts };
}

async function extractDocumentFonts(content, extension) {
  const { fonts } = await extractDocumentFontInfo(content, extension);
  return fonts;
}

function systemFontDirectories(platform = process.platform, env = process.env) {
  const home = env.HOME || env.USERPROFILE || homedir();
  if (platform === "linux") {
    return [
      "/usr/share/fonts",
      "/usr/local/share/fonts",
      home ? join(home, ".local", "share", "fonts") : "",
      home ? join(home, ".fonts") : "",
    ].filter(Boolean);
  }
  if (platform === "darwin") {
    return [
      "/System/Library/Fonts",
      "/Library/Fonts",
      home ? join(home, "Library", "Fonts") : "",
    ].filter(Boolean);
  }
  if (platform === "win32") {
    return [
      win32.join(env.WINDIR || env.SystemRoot || "C:\\Windows", "Fonts"),
      env.LOCALAPPDATA ? win32.join(env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts") : "",
    ].filter(Boolean);
  }
  return [];
}

function systemFontPaths(platform = process.platform, env = process.env) {
  const paths = [];
  if (platform === "linux") {
    const linuxGroups = [
      [
        ["/usr/share/fonts/truetype/liberation", "/usr/share/fonts/truetype/liberation2", "/usr/share/fonts/liberation-serif", "/usr/share/fonts/liberation", "/usr/local/share/fonts"],
        ["LiberationSerif-Regular.ttf", "LiberationSerif-Bold.ttf", "LiberationSerif-Italic.ttf", "LiberationSerif-BoldItalic.ttf"],
      ],
      [
        ["/usr/share/fonts/truetype/liberation", "/usr/share/fonts/truetype/liberation2", "/usr/share/fonts/liberation-sans", "/usr/share/fonts/liberation", "/usr/local/share/fonts"],
        ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSans-Italic.ttf", "LiberationSans-BoldItalic.ttf"],
      ],
      [
        ["/usr/share/fonts/truetype/liberation", "/usr/share/fonts/truetype/liberation2", "/usr/share/fonts/liberation-mono", "/usr/share/fonts/liberation", "/usr/local/share/fonts"],
        ["LiberationMono-Regular.ttf", "LiberationMono-Bold.ttf", "LiberationMono-Italic.ttf", "LiberationMono-BoldItalic.ttf"],
      ],
      [
        ["/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/dejavu"],
        [
          "DejaVuSerif.ttf", "DejaVuSerif-Bold.ttf", "DejaVuSerif-Italic.ttf", "DejaVuSerif-BoldItalic.ttf",
          "DejaVuSans.ttf", "DejaVuSans-Bold.ttf", "DejaVuSans-Oblique.ttf", "DejaVuSans-BoldOblique.ttf",
          "DejaVuSansMono.ttf", "DejaVuSansMono-Bold.ttf", "DejaVuSansMono-Oblique.ttf", "DejaVuSansMono-BoldOblique.ttf",
        ],
      ],
      [
        ["/usr/share/fonts/truetype/crosextra", "/usr/share/fonts/google-crosextra-carlito"],
        ["Carlito-Regular.ttf", "Carlito-Bold.ttf", "Carlito-Italic.ttf", "Carlito-BoldItalic.ttf"],
      ],
      [
        ["/usr/share/fonts/truetype/crosextra", "/usr/share/fonts/google-crosextra-caladea"],
        ["Caladea-Regular.ttf", "Caladea-Bold.ttf", "Caladea-Italic.ttf", "Caladea-BoldItalic.ttf"],
      ],
    ];
    for (const [directories, files] of linuxGroups) {
      for (const directory of directories) {
        for (const file of files) paths.push(join(directory, file));
      }
    }
  } else if (platform === "darwin") {
    const directory = "/System/Library/Fonts/Supplemental";
    for (const file of [
      "Times New Roman.ttf", "Times New Roman Bold.ttf", "Times New Roman Italic.ttf", "Times New Roman Bold Italic.ttf",
      "Arial.ttf", "Arial Bold.ttf", "Arial Italic.ttf", "Arial Bold Italic.ttf",
      "Courier New.ttf", "Courier New Bold.ttf", "Courier New Italic.ttf", "Courier New Bold Italic.ttf",
      "Georgia.ttf", "Georgia Bold.ttf", "Georgia Italic.ttf", "Georgia Bold Italic.ttf",
      "Verdana.ttf", "Verdana Bold.ttf", "Verdana Italic.ttf", "Verdana Bold Italic.ttf",
      "Tahoma.ttf", "Tahoma Bold.ttf",
      "Trebuchet MS.ttf", "Trebuchet MS Bold.ttf", "Trebuchet MS Italic.ttf", "Trebuchet MS Bold Italic.ttf",
    ]) {
      paths.push(join(directory, file));
    }
  } else if (platform === "win32") {
    const directory = win32.join(env.WINDIR || env.SystemRoot || "C:\\Windows", "Fonts");
    for (const file of [
      "times.ttf", "timesbd.ttf", "timesi.ttf", "timesbi.ttf",
      "arial.ttf", "arialbd.ttf", "ariali.ttf", "arialbi.ttf",
      "cour.ttf", "courbd.ttf", "couri.ttf", "courbi.ttf",
      "calibri.ttf", "calibrib.ttf", "calibrii.ttf", "calibriz.ttf", "calibril.ttf", "calibrili.ttf",
      "cambria.ttc", "cambriab.ttf", "cambriai.ttf", "cambriaz.ttf",
      "georgia.ttf", "georgiab.ttf", "georgiai.ttf", "georgiaz.ttf",
      "verdana.ttf", "verdanab.ttf", "verdanai.ttf", "verdanaz.ttf",
      "tahoma.ttf", "tahomabd.ttf",
      "trebuc.ttf", "trebucbd.ttf", "trebucit.ttf", "trebucbi.ttf",
      "consola.ttf", "consolab.ttf", "consolai.ttf", "consolaz.ttf",
    ]) {
      paths.push(win32.join(directory, file));
    }
  }
  return [...new Set(paths)];
}

async function discoverViaFcList() {
  try {
    const { stdout } = await execFileAsync(
      "fc-list",
      ["--format=%{family}\t%{style}\t%{file}\n"],
      { timeout: 2_000, maxBuffer: 8 * 1024 * 1024, encoding: "utf8" },
    );
    const byPath = new Map();
    for (const line of stdout.split(/\r?\n/)) {
      if (!line) continue;
      const [rawFamilies, rawStyles, filePath] = line.split("\t");
      if (!filePath || !FONT_EXTENSIONS.has(extname(filePath).toLowerCase())) continue;
      const existing = byPath.get(filePath) || { path: filePath, families: new Set(), styles: new Set() };
      for (const fam of (rawFamilies || "").split(",")) {
        const key = normalizeFontKey(fam);
        if (key) existing.families.add(key);
      }
      for (const sty of (rawStyles || "").split(",")) {
        const s = sty.trim().toLowerCase();
        if (s) existing.styles.add(s);
      }
      byPath.set(filePath, existing);
    }
    return [...byPath.values()].map((entry) => ({
      path: entry.path,
      families: [...entry.families],
      styles: [...entry.styles],
    }));
  } catch {
    return null;
  }
}

async function readSlice(handle, offset, length) {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length) || length <= 0 || length > MAX_NAME_TABLE_BYTES) {
    return null;
  }
  const buf = Buffer.allocUnsafe(length);
  let total = 0;
  while (total < length) {
    const { bytesRead } = await handle.read(buf, total, length - total, offset + total);
    if (bytesRead <= 0) break;
    total += bytesRead;
  }
  return total === length ? buf : null;
}

function isValidSfntHeader(buf, offset = 0) {
  if (!buf || buf.length < offset + 12) return false;
  const ver = buf.readUInt32BE(offset);
  const tag = buf.toString("ascii", offset, offset + 4);
  return ver === 0x00010000 || tag === "OTTO" || tag === "true" || tag === "typ1";
}

function decodeNameString(rawSlice, platformID, encodingID) {
  if (!rawSlice || rawSlice.length === 0) return "";
  if (platformID === 0 || (platformID === 3 && (encodingID === 0 || encodingID === 1 || encodingID === 10))) {
    const evenLen = rawSlice.length & ~1;
    if (evenLen === 0) return "";
    const copy = Buffer.from(rawSlice.subarray(0, evenLen));
    copy.swap16();
    return copy.toString("utf16le").replace(/\0/g, "").trim();
  }
  if (platformID === 1 && encodingID === 0) {
    return rawSlice.toString("latin1").replace(/\0/g, "").trim();
  }
  return "";
}

async function readFontNameTableMetadata(filePath) {
  let handle;
  try {
    handle = await open(filePath, "r");
  } catch {
    return null;
  }
  try {
    const header = await readSlice(handle, 0, 12);
    if (!header) return null;

    const tag = header.toString("ascii", 0, 4);
    let sfntOffsets = [];
    if (tag === "ttcf") {
      const numFonts = header.readUInt32BE(8);
      const count = Math.min(numFonts, 32);
      if (count === 0) return null;
      const offsetBuf = await readSlice(handle, 12, count * 4);
      if (!offsetBuf) return null;
      for (let i = 0; i < count; i++) {
        sfntOffsets.push(offsetBuf.readUInt32BE(i * 4));
      }
    } else if (isValidSfntHeader(header, 0)) {
      sfntOffsets = [0];
    } else {
      return null;
    }

    const families = new Set();
    const styles = new Set();

    for (const sfntOffset of sfntOffsets) {
      const sfntHeader = sfntOffset === 0 ? header : await readSlice(handle, sfntOffset, 12);
      if (!isValidSfntHeader(sfntHeader, 0)) continue;
      const numTables = Math.min(sfntHeader.readUInt16BE(4), 128);
      if (numTables === 0) continue;
      const tableRecords = await readSlice(handle, sfntOffset + 12, numTables * 16);
      if (!tableRecords) continue;

      let nameOffset = 0;
      let nameLength = 0;
      for (let i = 0; i < numTables; i++) {
        const recStart = i * 16;
        if (tableRecords.toString("ascii", recStart, recStart + 4) === "name") {
          nameOffset = tableRecords.readUInt32BE(recStart + 8);
          nameLength = tableRecords.readUInt32BE(recStart + 12);
          break;
        }
      }
      if (!nameOffset || nameLength < 6 || nameLength > MAX_NAME_TABLE_BYTES) continue;

      const nameBuf = await readSlice(handle, nameOffset, nameLength);
      if (!nameBuf) continue;
      const count = nameBuf.readUInt16BE(2);
      const stringOffset = nameBuf.readUInt16BE(4);
      const maxRecords = Math.min(count, Math.floor((nameBuf.length - 6) / 12));

      for (let i = 0; i < maxRecords; i++) {
        const recStart = 6 + i * 12;
        const platformID = nameBuf.readUInt16BE(recStart);
        const encodingID = nameBuf.readUInt16BE(recStart + 2);
        const nameID = nameBuf.readUInt16BE(recStart + 6);
        if (nameID !== 1 && nameID !== 2 && nameID !== 16 && nameID !== 17) continue;

        const strLen = nameBuf.readUInt16BE(recStart + 8);
        const strOff = nameBuf.readUInt16BE(recStart + 10);
        const start = stringOffset + strOff;
        const end = start + strLen;
        if (strLen === 0 || end > nameBuf.length) continue;

        const text = decodeNameString(nameBuf.subarray(start, end), platformID, encodingID);
        if (!text) continue;
        if (nameID === 1 || nameID === 16) {
          const key = normalizeFontKey(text);
          if (key) families.add(key);
        } else {
          styles.add(text.toLowerCase());
        }
      }
    }

    if (families.size === 0) return null;
    if (styles.size === 0) styles.add("regular");
    return {
      path: filePath,
      families: [...families],
      styles: [...styles],
    };
  } catch {
    return null;
  } finally {
    await handle.close().catch(() => {});
  }
}

async function inspectFontEntry(filePath) {
  const parsed = await readFontNameTableMetadata(filePath);
  if (!parsed) return inferFontEntryFromPath(filePath);
  const stem = basename(filePath, extname(filePath)).toLowerCase();
  const alias = FILENAME_FAMILY_ALIASES[stem];
  const families = alias && !parsed.families.includes(alias)
    ? [...parsed.families, alias]
    : parsed.families;
  return {
    path: filePath,
    families,
    styles: parsed.styles,
  };
}

async function walkFontDirectories(directories, maxDepth = 6) {
  const fontFiles = [];
  const seenDirs = new Set();
  const seenFiles = new Set();

  async function walk(dir, depth) {
    if (depth > maxDepth || seenDirs.has(dir)) return;
    seenDirs.add(dir);
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, depth + 1);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        if (!FONT_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue;
        if (seenFiles.has(fullPath)) continue;
        seenFiles.add(fullPath);
        fontFiles.push(fullPath);
      }
    }
  }

  for (const directory of directories) {
    await walk(directory, 0);
  }

  const results = new Array(fontFiles.length);
  const concurrency = 16;
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < fontFiles.length) {
      const index = nextIndex++;
      results[index] = await inspectFontEntry(fontFiles[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, fontFiles.length) }, () => worker()));
  return results;
}

function inferFontEntryFromPath(filePath) {
  const stem = basename(filePath, extname(filePath));
  const lowerStem = stem.toLowerCase();
  const families = new Set();

  const alias = FILENAME_FAMILY_ALIASES[lowerStem];
  if (alias) families.add(alias);

  const stripped = stem.replace(/(?:[-_\s]+(?:Regular|Bold|Italic|Oblique|BoldItalic|Bold Italic|BoldOblique|Light|Thin|Medium|SemiBold|ExtraLight|Black))+$/i, "");
  const normStripped = normalizeFontKey(stripped);
  if (normStripped) families.add(normStripped);

  const normFull = normalizeFontKey(stem);
  if (normFull) families.add(normFull);

  const styles = new Set();
  if (/bold\s*italic|bold\s*oblique|bi$|z$/i.test(lowerStem)) styles.add("bold italic");
  else if (/bold|bd$/i.test(lowerStem)) styles.add("bold");
  else if (/italic|oblique|i$|it$/i.test(lowerStem)) styles.add("italic");
  else if (/thin|extralight|light|medium|semibold|black|heavy/i.test(lowerStem)) styles.add("other");
  else styles.add("regular");

  return {
    path: filePath,
    families: [...families],
    styles: [...styles],
  };
}

async function discoverSystemFonts({ platform = process.platform, env = process.env, useFcList = true } = {}) {
  if (platform === "linux" && useFcList) {
    const fcEntries = await discoverViaFcList();
    if (fcEntries && fcEntries.length > 0) return fcEntries;
  }
  return walkFontDirectories(systemFontDirectories(platform, env));
}

const CORE_STYLE_SET = new Set(["regular", "bold", "italic", "bolditalic"]);

function coreStyles(styles) {
  const normalized = (styles?.length ? styles : ["regular"]).map((style) => style
    .toLowerCase().replace(/[\s_-]+/g, "").replace("oblique", "italic")
    .replace(/^(?:roman|book|normal)$/, "regular").replace(/^italicbold$/, "bolditalic"));
  return normalized.filter((style) => CORE_STYLE_SET.has(style));
}

const CJK_FAMILY_SET = new Set([
  ...CJK_BASELINE_FAMILIES,
  "宋体", "新宋体", "仿宋", "黑体", "微软雅黑", "等线", "苹方", "楷体",
  "nsimsun", "fangsong", "kaiti", "dengxian", "stsong", "stheiti", "stkaiti", "stfangsong",
  "heitisc", "kaitisc", "sourcehansanssc", "sourcehanserifsc",
]);

function isCjkFontEntry(entry) {
  const families = entry.families || [];
  if (families.some((f) => CJK_FAMILY_SET.has(f) || /cjk/.test(f))) return true;
  return /noto(?:sans|serif)cjk|simsun|simhei|msyh|pingfang|songti|wqy/i.test(entry.path || "");
}

function selectSystemFonts(discovered, requestedFonts = [], scripts) {
  const hasEastAsian = scripts ? Boolean(scripts.hasCjk || scripts.hasKana || scripts.hasHangul) : true;
  const families = new Map();
  for (const entry of discovered) {
    if (!entry?.path || (!hasEastAsian && isCjkFontEntry(entry))) continue;
    const styles = coreStyles(entry.styles);
    for (const key of entry.families || []) {
      if (!families.has(key)) families.set(key, { styles: new Set(), core: new Set(), other: new Set() });
      const family = families.get(key);
      for (const style of styles) family.styles.add(style);
      (styles.length ? family.core : family.other).add(entry.path);
    }
  }

  const requested = new Set(requestedFonts.map(normalizeFontKey).filter(Boolean));
  const selected = new Set();
  const selectedEastAsian = new Set();
  const extra = new Set();
  for (const key of requested) {
    if (key === "notosanssc") continue;
    const original = families.get(key);
    const eastAsian = isCjkFontEntry({ families: [key] });
    let chosen = original;
    for (const substitute of FONT_SUBSTITUTIONS[key] ?? []) {
      if (substitute === "notosanssc") continue;
      const candidate = families.get(substitute);
      if (!candidate?.core.size) continue;
      if (!chosen?.core.size) {
        chosen = candidate;
      } else if (!eastAsian && candidate.styles.has("regular") &&
        candidate.styles.size > chosen.styles.size &&
        [...chosen.styles].every((style) => candidate.styles.has(style))) {
        chosen = candidate;
      }
      if (eastAsian || chosen.styles.size === 4) break;
    }
    if (chosen) {
      const target = eastAsian ? selectedEastAsian : selected;
      for (const path of chosen.core) target.add(path);
      if (chosen === original) for (const path of chosen.other) extra.add(path);
    }
  }

  if (selected.size === 0) {
    for (const family of LATIN_BASELINE_FAMILIES) {
      for (const path of families.get(family)?.core ?? []) selected.add(path);
    }
  }
  return [...new Set([...selected, ...selectedEastAsian, ...extra])];
}

async function readSelectedFonts(paths, {
  maxFileBytes = DEFAULT_MAX_FILE_BYTES,
  maxTotalBytes = DEFAULT_MAX_TOTAL_BYTES,
  maxFiles = DEFAULT_MAX_FILES,
} = {}) {
  const buffers = [];
  let totalBytes = 0;

  for (const filePath of paths) {
    if (buffers.length >= maxFiles || totalBytes >= maxTotalBytes) break;
    try {
      const info = await stat(filePath);
      if (!info.isFile() || info.size <= 0 || info.size > maxFileBytes) continue;
      if (totalBytes + info.size > maxTotalBytes) continue;
      const buf = await readFile(filePath);
      totalBytes += buf.byteLength;
      buffers.push(buf);
    } catch {
      // Ignore unreadable or vanished font files
    }
  }
  return buffers;
}

async function loadFontsForDocument(content, extension, options = {}) {
  const [{ fonts: requestedFonts, scripts }, discovered] = await Promise.all([
    extractDocumentFontInfo(content, extension),
    discoverSystemFonts(options),
  ]);
  const selectedPaths = selectSystemFonts(discovered, [...requestedFonts], scripts);
  return readSelectedFonts(selectedPaths, options);
}

module.exports = {
  extractDocumentFontInfo,
  extractDocumentFonts,
  loadFontsForDocument,
  readFontNameTableMetadata,
  readSelectedFonts,
  selectSystemFonts,
  systemFontDirectories,
  systemFontPaths,
};
