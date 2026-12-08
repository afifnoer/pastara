/**
 * Lightweight, zero-dependency OpenXML (.xlsx) workbook builder (ISO/IEC 29500-1).
 * Generates standards-compliant multi-sheet Excel files with custom colors,
 * borders, merged banners, frozen panes, auto-filters, formulas, and print setup.
 */

export type XlsxCellValue =
  | { type: 'string'; value: string; style?: number }
  | { type: 'number'; value: number; style?: number }
  | { type: 'formula'; formula: string; cachedValue?: number; style?: number }
  | { type: 'empty'; style?: number };

export interface XlsxRowDef {
  height?: number;
  cells: Record<number, XlsxCellValue>; // 1-based column index
}

export interface XlsxSheetDef {
  name: string;
  colWidths: number[]; // width per column in Excel character units
  rows: Record<number, XlsxRowDef>; // 1-based row index
  merges?: string[]; // e.g. ['A1:J1', 'A2:J2']
  freezeRow?: number; // freezes rows 1..freezeRow
  autoFilterRef?: string; // e.g. 'A8:J34'
  landscape?: boolean;
  fitToOnePageWide?: boolean;
}

export interface XlsxFontDef {
  name?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string; // 8-char ARGB e.g. 'FF112B44'
}

export interface XlsxStyleDef {
  fontIndex?: number;
  fillColor?: string; // 8-char ARGB e.g. 'FF112B44'
  border?: 'none' | 'thin' | 'header' | 'total';
  alignH?: 'left' | 'center' | 'right';
  alignV?: 'top' | 'center' | 'bottom';
  wrapText?: boolean;
  numFmtId?: number;
  customNumFmt?: string;
}

function escapeXml(raw: string): string {
  // Strip illegal XML 1.0 control characters while preserving tab/newline/CR
  let cleaned = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d || code >= 0x20) {
      cleaned += raw[i];
    }
  }
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function colIndexToLetter(colIndex: number): string {
  let n = colIndex;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Sheet';
}

function buildStylesXml(fonts: XlsxFontDef[], styles: XlsxStyleDef[]): string {
  const customFmtMap = new Map<string, number>();
  let nextNumFmtId = 164;

  for (const s of styles) {
    if (s.customNumFmt && !customFmtMap.has(s.customNumFmt)) {
      customFmtMap.set(s.customNumFmt, nextNumFmtId++);
    }
  }

  const numFmtsXml =
    customFmtMap.size > 0
      ? `<numFmts count="${customFmtMap.size}">${Array.from(customFmtMap.entries())
          .map(
            ([code, id]) =>
              `<numFmt numFmtId="${id}" formatCode="${escapeXml(code)}"/>`,
          )
          .join('')}</numFmts>`
      : '';

  const fontsXml = `<fonts count="${fonts.length}">${fonts
    .map((f) => {
      const parts = [
        f.bold ? '<b/>' : '',
        f.italic ? '<i/>' : '',
        `<sz val="${f.size ?? 10}"/>`,
        `<color rgb="${f.color ?? 'FF112B44'}"/>`,
        `<name val="${escapeXml(f.name ?? 'Calibri')}"/>`,
      ];
      return `<font>${parts.join('')}</font>`;
    })
    .join('')}</fonts>`;

  // Excel strictly reserves fill indices 0 (none) and 1 (gray125)
  const fillColors: string[] = [];
  const fillIndexMap = new Map<string, number>();
  for (const s of styles) {
    if (s.fillColor && !fillIndexMap.has(s.fillColor)) {
      fillIndexMap.set(s.fillColor, fillColors.length + 2);
      fillColors.push(s.fillColor);
    }
  }

  const fillsXml = `<fills count="${fillColors.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fillColors
    .map(
      (argb) =>
        `<fill><patternFill patternType="solid"><fgColor rgb="${argb}"/><bgColor indexed="64"/></patternFill></fill>`,
    )
    .join('')}</fills>`;

  // Border indices: 0 = none, 1 = thin slate grid, 2 = header dark navy, 3 = total top medium navy
  const bordersXml = `<borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFDCE3EC"/></left>
      <right style="thin"><color rgb="FFDCE3EC"/></right>
      <top style="thin"><color rgb="FFDCE3EC"/></top>
      <bottom style="thin"><color rgb="FFDCE3EC"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF1F3E5C"/></left>
      <right style="thin"><color rgb="FF1F3E5C"/></right>
      <top style="thin"><color rgb="FF112B44"/></top>
      <bottom style="medium"><color rgb="FF077A57"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="medium"><color rgb="FF112B44"/></top>
      <bottom style="medium"><color rgb="FF112B44"/></bottom>
      <diagonal/>
    </border>
  </borders>`;

  const borderToIndex = (b: XlsxStyleDef['border']): number => {
    if (b === 'thin') return 1;
    if (b === 'header') return 2;
    if (b === 'total') return 3;
    return 0;
  };

  const xfsXml = `<cellXfs count="${styles.length}">${styles
    .map((s) => {
      const numFmtId = s.customNumFmt
        ? (customFmtMap.get(s.customNumFmt) ?? 0)
        : (s.numFmtId ?? 0);
      const fontId = s.fontIndex ?? 0;
      const fillId = s.fillColor ? (fillIndexMap.get(s.fillColor) ?? 0) : 0;
      const borderId = borderToIndex(s.border);
      const alignAttrs = [
        s.alignH ? `horizontal="${s.alignH}"` : '',
        `vertical="${s.alignV ?? 'center'}"`,
        s.wrapText ? 'wrapText="1"' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="${numFmtId > 0 ? 1 : 0}" applyFont="1" applyFill="${fillId > 0 ? 1 : 0}" applyBorder="${borderId > 0 ? 1 : 0}" applyAlignment="1"><alignment ${alignAttrs}/></xf>`;
    })
    .join('')}</cellXfs>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${numFmtsXml}
  ${fontsXml}
  ${fillsXml}
  ${bordersXml}
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  ${xfsXml}
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function buildWorksheetXml(sheet: XlsxSheetDef, isFirstSheet: boolean): string {
  const sheetPr = sheet.fitToOnePageWide
    ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    : '';

  const paneXml = sheet.freezeRow
    ? `<pane ySplit="${sheet.freezeRow}" topLeftCell="A${sheet.freezeRow + 1}" activePane="bottomLeft" state="frozen"/>`
    : '';

  const sheetViews = `<sheetViews><sheetView${isFirstSheet ? ' tabSelected="1"' : ''} workbookViewId="0">${paneXml}</sheetView></sheetViews>`;

  const colsXml =
    sheet.colWidths.length > 0
      ? `<cols>${sheet.colWidths
          .map(
            (w, idx) =>
              `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
          )
          .join('')}</cols>`
      : '';

  const sortedRowNums = Object.keys(sheet.rows)
    .map(Number)
    .sort((a, b) => a - b);

  const rowsXml = sortedRowNums
    .map((rowNum) => {
      const row = sheet.rows[rowNum];
      const htAttrs = row.height ? ` ht="${row.height}" customHeight="1"` : '';
      const sortedColNums = Object.keys(row.cells)
        .map(Number)
        .sort((a, b) => a - b);

      const cellsXml = sortedColNums
        .map((colNum) => {
          const cell = row.cells[colNum];
          const ref = `${colIndexToLetter(colNum)}${rowNum}`;
          const styleAttr = cell.style !== undefined ? ` s="${cell.style}"` : '';

          if (cell.type === 'empty') {
            return `<c r="${ref}"${styleAttr}/>`;
          }
          if (cell.type === 'number') {
            return `<c r="${ref}"${styleAttr}><v>${cell.value}</v></c>`;
          }
          if (cell.type === 'formula') {
            const cached =
              cell.cachedValue !== undefined ? `<v>${cell.cachedValue}</v>` : '';
            return `<c r="${ref}"${styleAttr}><f>${escapeXml(cell.formula)}</f>${cached}</c>`;
          }
          return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
        })
        .join('');

      return `<row r="${rowNum}"${htAttrs}>${cellsXml}</row>`;
    })
    .join('');

  const autoFilterXml = sheet.autoFilterRef
    ? `<autoFilter ref="${sheet.autoFilterRef}"/>`
    : '';

  const mergesXml =
    sheet.merges && sheet.merges.length > 0
      ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join('')}</mergeCells>`
      : '';

  const pageSetupAttrs = [
    sheet.landscape ? 'orientation="landscape"' : 'orientation="portrait"',
    sheet.fitToOnePageWide ? 'fitToWidth="1" fitToHeight="0"' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetPr}
  ${sheetViews}
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${autoFilterXml}
  ${mergesXml}
  <pageMargins left="0.45" right="0.45" top="0.55" bottom="0.55" header="0.25" footer="0.25"/>
  <pageSetup ${pageSetupAttrs}/>
</worksheet>`;
}

// IEEE 802.3 CRC-32 table for valid ZIP entries
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function buildZipArchive(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = getDosDateTime(new Date());

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 filename flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralDirOffset = offset;
  const centralDirSize = centralParts.reduce((sum, p) => sum + p.length, 0);

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirOffset, true);
  ev.setUint16(20, 0, true);

  const totalSize = centralDirOffset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);
  return output;
}

export function buildXlsxWorkbook(options: {
  fonts: XlsxFontDef[];
  styles: XlsxStyleDef[];
  sheets: XlsxSheetDef[];
}): Uint8Array {
  const { fonts, styles, sheets } = options;

  const sheetOverrides = sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetOverrides}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookSheetsXml = sheets
    .map(
      (s, idx) =>
        `<sheet name="${escapeXml(sanitizeSheetName(s.name))}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
    )
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheetsXml}</sheets>
</workbook>`;

  const sheetRelsXml = sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
    )
    .join('');

  const stylesRelId = sheets.length + 1;
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetRelsXml}
  <Relationship Id="rId${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const files: Array<{ name: string; content: string }> = [
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: buildStylesXml(fonts, styles) },
  ];

  sheets.forEach((sheet, idx) => {
    files.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: buildWorksheetXml(sheet, idx === 0),
    });
  });

  return buildZipArchive(files);
}
