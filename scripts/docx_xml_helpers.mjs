/**
 * Minimal pure-Node OpenXML (.docx) + ZIP builder.
 * Zero external dependencies — produces standards-compliant .docx archives
 * readable by Microsoft Word, Google Docs, and LibreOffice Writer.
 */
import zlib from 'node:zlib';

// --- Standard CRC-32 table ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Creates a valid PKZIP Buffer from [{ name: string, data: Buffer }].
 * Uses DEFLATE (method 8) for XML/text and STORE (method 0) for PNGs.
 */
export function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const crc = crc32(raw);
    const isPng = entry.name.toLowerCase().endsWith('.png');
    const method = isPng ? 0 : 8;
    const comp = isPng ? raw : zlib.deflateRawSync(raw, { level: 6 });

    // Local file header (30 bytes + name)
    const lh = Buffer.alloc(30 + nameBuf.length);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);            // version needed
    lh.writeUInt16LE(0, 6);             // flags
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);            // mod time
    lh.writeUInt16LE(0x5597, 12);       // mod date (2022-12-23 safe DOS date)
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    nameBuf.copy(lh, 30);

    locals.push(lh, comp);

    // Central directory header (46 bytes + name)
    const ch = Buffer.alloc(46 + nameBuf.length);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);            // version made by
    ch.writeUInt16LE(20, 6);            // version needed
    ch.writeUInt16LE(0, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x5597, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    nameBuf.copy(ch, 46);
    centrals.push(ch);

    offset += lh.length + comp.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, cdBuf, eocd]);
}

// --- XML Helpers ---
export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function rPr({ font = 'Calibri', size = 21, bold = false, italic = false, color = '1F2937', underline = false } = {}) {
  return `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>` +
    (bold ? '<w:b/>' : '') +
    (italic ? '<w:i/>' : '') +
    (underline ? '<w:u w:val="single"/>' : '') +
    `<w:color w:val="${color}"/>` +
    `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
}

export function run(text, opts = {}) {
  return `<w:r>${rPr(opts)}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

export function p(contentXml, { align = 'left', before = 0, after = 120, line = 276, keepNext = false, shade = null, borderLeft = null, indent = null, pageBreakBefore = false } = {}) {
  let pPr = `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`;
  if (align !== 'left') pPr += `<w:jc w:val="${align}"/>`;
  if (keepNext) pPr += '<w:keepNext/>';
  if (pageBreakBefore) pPr += '<w:pageBreakBefore/>';
  if (shade) pPr += `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>`;
  if (borderLeft) {
    pPr += `<w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="${borderLeft}"/>` +
      `<w:top w:val="single" w:sz="4" w:space="6" w:color="E2E8F0"/>` +
      `<w:bottom w:val="single" w:sz="4" w:space="6" w:color="E2E8F0"/>` +
      `<w:right w:val="single" w:sz="4" w:space="10" w:color="E2E8F0"/></w:pBdr>`;
  }
  if (indent) {
    pPr += `<w:ind w:left="${indent.left ?? 0}"${indent.hanging ? ` w:hanging="${indent.hanging}"` : ''}${indent.right ? ` w:right="${indent.right}"` : ''}/>`;
  }
  return `<w:p><w:pPr>${pPr}</w:pPr>${contentXml}</w:p>`;
}

export function textP(text, runOpts = {}, pOpts = {}) {
  return p(run(text, runOpts), pOpts);
}

/**
 * Supports inline **bold**, `code`, and plain text inside body paragraphs.
 */
export function richP(markup, pOpts = {}, baseOpts = {}) {
  const tokens = markup.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  const xml = tokens.map(tok => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return run(tok.slice(2, -2), { ...baseOpts, bold: true, color: baseOpts.boldColor ?? '0F172A' });
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return run(tok.slice(1, -1), { font: 'Consolas', size: (baseOpts.size ?? 21) - 2, color: '1E3A8A' });
    }
    return run(tok, baseOpts);
  }).join('');
  return p(xml, { after: 115, line: 278, align: 'both', ...pOpts });
}

export function bullet(markup, opts = {}) {
  const xml = run('•  ', { bold: true, color: '2563EB', size: 21 }) +
    markup.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map(tok => {
      if (tok.startsWith('**') && tok.endsWith('**')) return run(tok.slice(2, -2), { bold: true, color: '0F172A', size: 20 });
      if (tok.startsWith('`') && tok.endsWith('`')) return run(tok.slice(1, -1), { font: 'Consolas', size: 18, color: '1E3A8A' });
      return run(tok, { size: 20, color: '1F2937' });
    }).join('');
  return p(xml, { after: 65, line: 260, indent: { left: 420, hanging: 200 }, align: 'left', ...opts });
}

export function h1(title, { pageBreak = false } = {}) {
  return `<w:p><w:pPr><w:pStyle w:val="Heading1"/>` +
    (pageBreak ? '<w:pageBreakBefore/>' : '') +
    `<w:keepNext/><w:spacing w:before="${pageBreak ? 60 : 280}" w:after="140"/>` +
    `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="5" w:color="2563EB"/></w:pBdr></w:pPr>` +
    run(title, { size: 30, bold: true, color: '1E3A5F' }) + '</w:p>';
}

export function h2(title) {
  return `<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:keepNext/><w:spacing w:before="200" w:after="80"/></w:pPr>` +
    run(title, { size: 23, bold: true, color: '2563EB' }) + '</w:p>';
}

export function callout(label, bodyMarkup) {
  const xml = run(label + '  ', { bold: true, color: '1E3A5F', size: 20 }) +
    bodyMarkup.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map(tok => {
      if (tok.startsWith('**') && tok.endsWith('**')) return run(tok.slice(2, -2), { bold: true, color: '0F172A', size: 19 });
      if (tok.startsWith('`') && tok.endsWith('`')) return run(tok.slice(1, -1), { font: 'Consolas', size: 17, color: '1E3A8A' });
      return run(tok, { size: 19, color: '1F2937' });
    }).join('');
  return p(xml, { before: 80, after: 140, line: 260, shade: 'F0F6FF', borderLeft: '2563EB', indent: { left: 160, right: 160 } });
}

export function codeBlock(codeStr) {
  const lines = codeStr.replace(/\r/g, '').split('\n');
  return lines.map((ln, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === lines.length - 1;
    const pBdr = `<w:pBdr>` +
      (isFirst ? `<w:top w:val="single" w:sz="4" w:space="5" w:color="CBD5E1"/>` : '') +
      (isLast ? `<w:bottom w:val="single" w:sz="4" w:space="5" w:color="CBD5E1"/>` : '') +
      `<w:left w:val="single" w:sz="12" w:space="8" w:color="0D9488"/>` +
      `<w:right w:val="single" w:sz="4" w:space="6" w:color="CBD5E1"/></w:pBdr>`;
    return `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>${pBdr}` +
      `<w:spacing w:before="0" w:after="${isLast ? 130 : 0}" w:line="228" w:lineRule="auto"/>` +
      `<w:ind w:left="140" w:right="120"/></w:pPr>` +
      run(ln || ' ', { font: 'Consolas', size: 16, color: '0F172A' }) + '</w:p>';
  }).join('');
}

export function pageBreak() {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

export function spacer(after = 120) {
  return `<w:p><w:pPr><w:spacing w:before="0" w:after="${after}" w:line="120" w:lineRule="auto"/></w:pPr></w:p>`;
}

export function hyperlink(rId, label, { size = 21, bold = false, color = '2563EB' } = {}) {
  return `<w:hyperlink r:id="${rId}" w:history="1">` +
    run(label, { size, bold, color, underline: true }) +
    `</w:hyperlink>`;
}

/**
 * Builds a clean bordered table with navy header, zebra stripes, and explicit column widths (in dxa/twips).
 * Total printable width on A4 with 0.8in margins ≈ 9,600 twips; Letter with 0.85in ≈ 9,792 twips.
 * Default target width: 9,400 twips.
 */
export function table(headers, rows, colWidths, { rightAlignCols = [], fontSize = 18 } = {}) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const grid = colWidths.map(w => `<w:gridCol w:w="${w}"/>`).join('');
  const borders = `<w:tblBorders>` +
    `<w:top w:val="single" w:sz="8" w:space="0" w:color="1E3A5F"/>` +
    `<w:bottom w:val="single" w:sz="8" w:space="0" w:color="1E3A5F"/>` +
    `<w:left w:val="none"/><w:right w:val="none"/>` +
    `<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
    `<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
    `</w:tblBorders>`;

  const cellPad = `<w:tcMar><w:top w:w="75" w:type="dxa"/><w:bottom w:w="75" w:type="dxa"/><w:left w:w="105" w:type="dxa"/><w:right w:w="105" w:type="dxa"/></w:tcMar>`;

  const hdrCells = headers.map((h, i) => {
    const align = rightAlignCols.includes(i) ? 'right' : 'left';
    return `<w:tc><w:tcPr><w:tcW w:w="${colWidths[i]}" w:type="dxa"/>` +
      `<w:shd w:val="clear" w:color="auto" w:fill="1E3A5F"/><w:vAlign w:val="center"/>${cellPad}</w:tcPr>` +
      textP(h, { bold: true, size: fontSize, color: 'FFFFFF' }, { align, before: 0, after: 0, line: 230 }) +
      `</w:tc>`;
  }).join('');

  const bodyRows = rows.map((row, rIdx) => {
    const fill = rIdx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    const cells = row.map((val, cIdx) => {
      const align = rightAlignCols.includes(cIdx) ? 'right' : 'left';
      const s = String(val ?? '');
      const isBold = s.startsWith('**') && s.endsWith('**');
      const txt = isBold ? s.slice(2, -2) : s;
      const color = txt === 'PASS' ? '065F46' : (txt.startsWith('-$') || (txt.startsWith('-') && txt.endsWith('%')) ? 'B91C1C' : '1F2937');
      return `<w:tc><w:tcPr><w:tcW w:w="${colWidths[cIdx]}" w:type="dxa"/>` +
        `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:vAlign w:val="center"/>${cellPad}</w:tcPr>` +
        textP(txt, { bold: isBold || txt === 'PASS', size: fontSize, color }, { align, before: 0, after: 0, line: 225 }) +
        `</w:tc>`;
    }).join('');
    return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
  }).join('');

  return `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${borders}</w:tblPr>` +
    `<w:tblGrid>${grid}</w:tblGrid>` +
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hdrCells}</w:tr>` +
    bodyRows +
    `</w:tbl>` + spacer(90);
}

/**
 * Inline DrawingML PNG image paragraph.
 * 1 inch = 914400 EMUs. Printable width (~6.4in) ≈ 5852160 EMUs.
 */
export function imageFigure(rId, docPrId, widthInches, aspectHeightOverWidth, caption, name = 'figure') {
  const cx = Math.round(widthInches * 914400);
  const cy = Math.round(cx * aspectHeightOverWidth);
  const drawing = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="${esc(name)}" descr="${esc(caption)}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${esc(name)}.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` +
    `<a:ln w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  return p(drawing, { align: 'center', before: 100, after: 50, keepNext: true }) +
    textP(caption, { italic: true, size: 17, color: '475569' }, { align: 'center', before: 0, after: 160 });
}

export function pngDimensions(buf) {
  // IHDR chunk width (offset 16) and height (offset 20), big-endian uint32
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
