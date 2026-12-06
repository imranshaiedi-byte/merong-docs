import { strToU8, zipSync } from "fflate";
import { crc32, deflateSync } from "node:zlib";

const office = "http://schemas.openxmlformats.org";
const relation = `${office}/officeDocument/2006/relationships`;
const drawing = `${office}/drawingml/2006`;

function relationships(entries: [string, string, string][]) {
  return `<Relationships xmlns="${office}/package/2006/relationships">${
    entries.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${relation}/${kind}" Target="${target}"/>`).join("")
  }</Relationships>`;
}

function packageFile(root: string, parts: Record<string, string>, types: Record<string, string>,
  media: Record<string, Uint8Array> = {}, store = false) {
  const overrides = Object.entries(types).map(([path, type]) =>
    `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join("");
  const xml = Object.fromEntries(Object.entries({
    ...parts,
    "_rels/.rels": relationships([["rId1", "officeDocument", root]]),
    "[Content_Types].xml": `<Types xmlns="${office}/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      ${Object.keys(media).length ? '<Default Extension="png" ContentType="image/png"/>' : ""}
      ${overrides}</Types>`,
  }).map(([path, content]) => [path, strToU8(content)]));
  return zipSync({ ...xml, ...media }, { level: store ? 0 : 6 });
}

const imageCount = 16;
function makeMedia(directory: string) {
  const chunk = (name: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(name), data]);
    const header = Buffer.alloc(4);
    header.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([header, body, crc]);
  };
  const width = 1024;
  const height = 1000;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Object.fromEntries(Array.from({ length: imageCount }, (_, index) => {
    const stride = 1 + width * 3;
    const pixels = Buffer.alloc(stride * height);
    for (let row = 0; row < height; row++) {
      const start = row * stride + 1;
      pixels.fill((row / 40 + index * 13) % 256, start, start + stride - 1);
    }
    return [`${directory}/media/scan${index + 1}.png`, Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header),
      chunk("IDAT", deflateSync(pixels, { level: 0 })), chunk("IEND", Buffer.alloc(0)),
    ])];
  }));
}

const word = "word/document.xml";
const docx = (large = false) => {
  const items: string[] = [];
  const rels: [string, string, string][] = [];
  for (let index = 1; large && index <= imageCount; index++) {
    rels.push([`scan${index}`, "image", `media/scan${index}.png`]);
    items.push(`<w:r><w:drawing><wp:inline><wp:extent cx="720000" cy="700000"/><wp:docPr id="${index}" name="Scan ${index}"/>
      <a:graphic><a:graphicData uri="${drawing}/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${index}" name="Scan ${index}"/><pic:cNvPicPr/></pic:nvPicPr>
      <pic:blipFill><a:blip r:embed="scan${index}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
      <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="720000" cy="700000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`);
  }
  const scans = (start: number, end: number) => items.length ? `<w:p>${items.slice(start, end).join("")}</w:p>` : "";
  return packageFile(word, {
  [word]: `<w:document xmlns:w="${office}/wordprocessingml/2006/main" xmlns:r="${relation}"
    xmlns:wp="${drawing}/wordprocessingDrawing" xmlns:a="${drawing}/main" xmlns:pic="${drawing}/picture"><w:body>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Merong Docs</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:rFonts w:eastAsia="Noto Sans SC"/></w:rPr><w:t>中文排版验收</w:t></w:r></w:p>
    ${scans(0, 4)}${scans(4, 8)}
    <w:p><w:r><w:br w:type="page"/><w:t>Second page</w:t></w:r></w:p>
    ${scans(8, 12)}${scans(12, 16)}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>
  </w:body></w:document>`,
  ...(large ? { "word/_rels/document.xml.rels": relationships(rels) } : {}),
  }, { [word]: "wordprocessingml.document.main" }, large ? makeMedia("word") : {}, large);
};

const sheet = "xl/worksheets/sheet1.xml";
const workbook = "xl/workbook.xml";
const xlsx = () => packageFile(workbook, {
  [workbook]: `<workbook xmlns="${office}/spreadsheetml/2006/main" xmlns:r="${relation}">
    <sheets><sheet name="季度 Report" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": relationships([["rId1", "worksheet", "worksheets/sheet1.xml"]]),
  "xl/styles.xml": `<styleSheet xmlns="${office}/spreadsheetml/2006/main">
    <fonts><font><sz val="11"/></font><font><b/><color rgb="FF184B68"/><sz val="12"/></font></fonts>
    <fills><fill/><fill><patternFill patternType="solid"><fgColor rgb="FFE7F3F8"/></patternFill></fill></fills>
    <cellXfs><xf fontId="0" fillId="0" numFmtId="0"/><xf fontId="1" fillId="1" numFmtId="4">
      <alignment horizontal="center" wrapText="1"/></xf></cellXfs></styleSheet>`,
  "xl/sharedStrings.xml": `<sst xmlns="${office}/spreadsheetml/2006/main"><si><r><t>季度</t></r>
    <r><t xml:space="preserve"> Quarter</t></r></si></sst>`,
  [sheet]: `<worksheet xmlns="${office}/spreadsheetml/2006/main"><dimension ref="A1:C4"/>
  <cols><col min="3" max="3" width="20" hidden="1"/></cols><sheetData>${
    [["季度 Quarter", "Sales"], ["Q1", 125], ["Q2", 350]].map((row, index) => `<row r="${index + 1}">${
      row.map((cell, column) => {
        const address = `${column === 0 ? "A" : "B"}${index + 1}`;
        if (address === "A1") return `<c r="A1" t="s" s="1"><v>0</v></c>`;
        if (address === "B3") return `<c r="B3" s="1"><v>1234.5</v></c>`;
        return typeof cell === "number" ? `<c r="${address}"><v>${cell}</v></c>`
          : `<c r="${address}" t="inlineStr"><is><t>${cell}</t></is></c>`;
      }).join("")
    }</row>`).join("")
  }<row r="4" hidden="1"><c r="A4" t="inlineStr"><is><t>隐藏 Hidden</t></is></c></row></sheetData>
  <mergeCells><mergeCell ref="B1:C1"/></mergeCells></worksheet>`,
}, { [workbook]: "spreadsheetml.sheet.main", [sheet]: "spreadsheetml.worksheet" });

const presentation = "ppt/presentation.xml";
const slideCount = 12;
const slidePath = (index: number) => `ppt/slides/slide${index}.xml`;
const pptx = (large = false) => {
  const parts: Record<string, string> = {};
  const types: Record<string, string> = {};
  const slides: [string, string, string][] = [];
  for (let index = 1; index <= slideCount; index++) {
    const title = index === 1 ? "Merong Docs" : index === 2 ? "Second slide 中文图表" : `Slide ${index}`;
    const path = slidePath(index);
    slides.push([`rId${index}`, "slide", `slides/slide${index}.xml`]);
    const ids = !large ? [] : index === slideCount ? [15, 16] : index <= 7 ? [index * 2 - 1, index * 2] : [];
    if (ids.length) parts[`ppt/slides/_rels/slide${index}.xml.rels`] =
      relationships(ids.map((id) => [`scan${id}`, "image", `../media/scan${id}.png`]));
    parts[path] = `<p:sld xmlns:p="${office}/presentationml/2006/main" xmlns:a="${drawing}/main" xmlns:r="${relation}"><p:cSld><p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/>
      <a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="700000" y="600000"/><a:ext cx="6500000" cy="900000"/></a:xfrm>
      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr sz="2600"/><a:t>${title}</a:t></a:r></a:p></p:txBody>
      </p:sp>${ids.map((id, picture) => `<p:pic><p:nvPicPr><p:cNvPr id="${picture + 3}" name="Scan ${id}"/>
      <p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="scan${id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
      <p:spPr><a:xfrm><a:off x="${700000 + picture * 2800000}" y="1900000"/><a:ext cx="2400000" cy="2300000"/></a:xfrm>
      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`).join("")}</p:spTree></p:cSld></p:sld>`;
    types[path] = "presentationml.slide";
  }
  parts[presentation] = `<p:presentation xmlns:p="${office}/presentationml/2006/main" xmlns:r="${relation}">
    <p:sldIdLst>${slides.map(([id], index) => `<p:sldId id="${256 + index}" r:id="${id}"/>`).join("")}</p:sldIdLst>
    <p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  parts["ppt/_rels/presentation.xml.rels"] = relationships(slides);
  types[presentation] = "presentationml.presentation.main";
  return packageFile(presentation, parts, types, large ? makeMedia("ppt") : {}, large);
};

export function makeLimitWorkbook(limit: number) {
  const rows = 8000;
  const columns = [..."ABCDEFGHI"];
  const parts: Record<string, string> = {};
  const types: Record<string, string> = { [workbook]: "spreadsheetml.sheet.main" };
  const sheetFiles: [string, string, string][] = [];
  const values = Array.from({ length: rows - 1 }, (_, offset) => {
    const number = offset + 1;
    return `<row r="${number}">${columns.map((column, index) =>
      `<c r="${column}${number}"><v>${(number * (index + 7)) % 9999}</v></c>`).join("")}</row>`;
  }).join("");
  let bytes = 0;
  for (let index = 1; bytes < limit; index++) {
    const target = `worksheets/sheet${index}.xml`;
    const xml = `<worksheet xmlns="${office}/spreadsheetml/2006/main"><sheetData>${values}
      <row r="${rows}"><c r="A${rows}" t="inlineStr"><is><t>第 ${index} 张表 · 末行</t></is></c></row></sheetData></worksheet>`;
    const size = Buffer.byteLength(xml);
    if (bytes + size + 32768 > limit) break;
    sheetFiles.push([`rId${index}`, "worksheet", target]);
    parts[`xl/${target}`] = xml;
    types[`xl/${target}`] = "spreadsheetml.worksheet";
    bytes += size;
  }
  parts[workbook] = `<workbook xmlns="${office}/spreadsheetml/2006/main" xmlns:r="${relation}"><sheets>${
    sheetFiles.map(([id], index) => `<sheet name="季度 ${index + 1}" sheetId="${index + 1}" r:id="${id}"/>`).join("")
  }</sheets></workbook>`;
  parts["xl/_rels/workbook.xml.rels"] = relationships(sheetFiles);
  return { bytes: packageFile(workbook, parts, types, {}, true), sheets: sheetFiles.length, rows };
}

export const officeFixtures = [
  { make: docx, extension: "docx", pages: 2 },
  { make: xlsx, extension: "xlsx" },
  { make: pptx, extension: "pptx", pages: slideCount },
] as const;
