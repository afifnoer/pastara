import {
  STATUS_CONFIG,
  STATUS_FILTER_GROUPS,
  matchesStatusGroup,
  type StatusGroupKey,
} from '@/config/statuses';
import { formatWib } from '@/lib/sla';
import {
  buildXlsxWorkbook,
  colIndexToLetter,
  type XlsxFontDef,
  type XlsxRowDef,
  type XlsxSheetDef,
  type XlsxStyleDef,
} from '@/lib/xlsxBuilder';
import type { Category, District, OpdUnit, Report, TicketStatus, Village } from '@/types/pastara';

export interface ExportReportsInput {
  reports: Report[];
  categories: Category[];
  districts: District[];
  villages: Village[];
  units: OpdUnit[];
  activeStatusGroup?: StatusGroupKey;
  searchQuery?: string;
  exportedAt?: Date;
}

interface NormalizedRow {
  no: number;
  ticketCode: string;
  createdAtWib: string;
  title: string;
  village: string;
  district: string;
  category: string;
  unit: string;
  status: TicketStatus;
  statusLabel: string;
  slaNote: string;
  slaTone: 'overdue' | 'secret' | 'done' | 'normal';
}

const GROUP_PALETTE: Record<Exclude<StatusGroupKey, 'ALL'>, { fill: string; text: string }> = {
  NOT_STARTED: { fill: 'FFF1F5F9', text: 'FF334155' },
  IN_PROGRESS: { fill: 'FFFFF7ED', text: 'FF9A3412' },
  WAITING_CONFIRM: { fill: 'FFFEFCE8', text: 'FF854D0E' },
  BUDGET: { fill: 'FFEFF6FF', text: 'FF1E40AF' },
  DISPUTED: { fill: 'FFFEF2F2', text: 'FF991B1B' },
  DONE: { fill: 'FFECFDF5', text: 'FF065F46' },
  REJECTED: { fill: 'FFF1F5F9', text: 'FF1E293B' },
};

function getStatusGroupForTicket(status: TicketStatus): Exclude<StatusGroupKey, 'ALL'> {
  for (const g of STATUS_FILTER_GROUPS) {
    if (g.key === 'ALL') continue;
    if (g.statuses.includes(status)) return g.key;
  }
  return 'NOT_STARTED';
}

function normalizeRows(input: ExportReportsInput): NormalizedRow[] {
  const catMap = new Map(input.categories.map((c) => [c.id, c.shortName]));
  const distMap = new Map(input.districts.map((d) => [d.id, d.name]));
  const vilMap = new Map(input.villages.map((v) => [v.id, v.name]));
  const unitMap = new Map(input.units.map((u) => [u.id, u.name]));

  return input.reports.map((report, idx) => {
    const village = vilMap.get(report.villageId) ?? report.addressHint;
    const dist = distMap.get(report.districtId);
    const district = dist ? `Kec. ${dist}` : 'Kab. Cilacap';
    const isOverdue = Boolean(report.isSlaOverdue || report.isMilestoneOverdue);
    const isFinal = STATUS_CONFIG[report.status].isFinal;

    let slaNote = 'Sesuai SLA';
    let slaTone: NormalizedRow['slaTone'] = 'normal';

    if (isOverdue && report.isSecret) {
      slaNote = 'Rahasia | Lewat Batas Waktu';
      slaTone = 'overdue';
    } else if (isOverdue) {
      slaNote = 'Melewati Batas Waktu';
      slaTone = 'overdue';
    } else if (report.isSecret) {
      slaNote = 'Laporan Rahasia';
      slaTone = 'secret';
    } else if (isFinal) {
      slaNote = report.status === 'REJECTED' ? 'Ditutup (Ditolak)' : 'Tuntas';
      slaTone = report.status === 'REJECTED' ? 'normal' : 'done';
    }

    return {
      no: idx + 1,
      ticketCode: report.ticketCode,
      createdAtWib: formatWib(report.createdAt),
      title: report.title,
      village,
      district,
      category: catMap.get(report.categoryId) ?? 'Umum',
      unit: unitMap.get(report.opdUnitId) ?? 'Unit Pemerintah',
      status: report.status,
      statusLabel: STATUS_CONFIG[report.status].label,
      slaNote,
      slaTone,
    };
  });
}

function getStatusCounts(reports: Report[]): Record<Exclude<StatusGroupKey, 'ALL'>, number> {
  const counts = {
    NOT_STARTED: 0,
    IN_PROGRESS: 0,
    WAITING_CONFIRM: 0,
    BUDGET: 0,
    DISPUTED: 0,
    DONE: 0,
    REJECTED: 0,
  };
  for (const r of reports) {
    for (const g of STATUS_FILTER_GROUPS) {
      if (g.key === 'ALL') continue;
      if (matchesStatusGroup(r.status, g.key)) {
        counts[g.key] += 1;
        break;
      }
    }
  }
  return counts;
}

function getFilterLabel(group?: StatusGroupKey): string {
  if (!group || group === 'ALL') return 'Semua Status';
  return STATUS_FILTER_GROUPS.find((g) => g.key === group)?.label ?? 'Semua Status';
}

function fillMergedRowStyle(
  row: XlsxRowDef,
  startCol: number,
  endCol: number,
  styleIndex: number,
): void {
  for (let c = startCol; c <= endCol; c++) {
    if (!row.cells[c]) {
      row.cells[c] = { type: 'empty', style: styleIndex };
    }
  }
}

function estimateRowHeight(title: string, village: string, unit: string): number {
  const titleLines = Math.max(1, Math.ceil(title.length / 36));
  const villageLines = Math.max(1, Math.ceil(village.length / 20));
  const unitLines = Math.max(1, Math.ceil(unit.length / 24));
  const maxLines = Math.max(titleLines, villageLines, unitLines);
  return Math.min(54, Math.max(24, maxLines * 15 + 9));
}

export function buildReportsExcelBytes(input: ExportReportsInput): Uint8Array {
  const exportedAt = input.exportedAt ?? new Date();
  const exportedLabel = formatWib(exportedAt.toISOString());
  const filterLabel = getFilterLabel(input.activeStatusGroup);
  const queryLabel = input.searchQuery?.trim() ? `"${input.searchQuery.trim()}"` : 'Semua';
  const rows = normalizeRows(input);
  const counts = getStatusCounts(input.reports);
  const totalCount = rows.length;
  const completionRate = totalCount > 0 ? counts.DONE / totalCount : 0;

  // Reusable typography palette (Calibri renders crisply across Excel, LibreOffice, and Google Sheets)
  const fonts: XlsxFontDef[] = [
    { name: 'Calibri', size: 10, color: 'FF112B44' }, // 0: Default navy body
    { name: 'Calibri', size: 14, bold: true, color: 'FFFFFFFF' }, // 1: Banner title
    { name: 'Calibri', size: 10, bold: true, color: 'FFFFFFFF' }, // 2: Banner subtitle / Table header
    { name: 'Calibri', size: 9.5, color: 'FF334155' }, // 3: Metadata bar
    { name: 'Calibri', size: 9, bold: true, color: 'FF475569' }, // 4: KPI label
    { name: 'Calibri', size: 13, bold: true, color: 'FF112B44' }, // 5: KPI value navy
    { name: 'Calibri', size: 13, bold: true, color: 'FF334155' }, // 6: KPI slate
    { name: 'Calibri', size: 13, bold: true, color: 'FF9A3412' }, // 7: KPI orange
    { name: 'Calibri', size: 13, bold: true, color: 'FF854D0E' }, // 8: KPI amber
    { name: 'Calibri', size: 13, bold: true, color: 'FF1E40AF' }, // 9: KPI blue
    { name: 'Calibri', size: 13, bold: true, color: 'FF991B1B' }, // 10: KPI red
    { name: 'Calibri', size: 13, bold: true, color: 'FF065F46' }, // 11: KPI emerald
    { name: 'Consolas', size: 10, bold: true, color: 'FF112B44' }, // 12: Monospace ticket code
    { name: 'Calibri', size: 10, bold: true, color: 'FF112B44' }, // 13: Bold body / totals
    { name: 'Calibri', size: 9.5, color: 'FF64748B' }, // 14: Muted row number / subtle text
    { name: 'Calibri', size: 9.5, italic: true, color: 'FF475569' }, // 15: Footer note
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF334155' }, // 16: Status NOT_STARTED
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF9A3412' }, // 17: Status IN_PROGRESS
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF854D0E' }, // 18: Status WAITING_CONFIRM
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF1E40AF' }, // 19: Status BUDGET
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF991B1B' }, // 20: Status DISPUTED / Overdue
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF065F46' }, // 21: Status DONE / Tuntas
    { name: 'Calibri', size: 9.5, bold: true, color: 'FF1E293B' }, // 22: Status REJECTED
    { name: 'Calibri', size: 11, bold: true, color: 'FF112B44' }, // 23: Section title (Sheet 2)
  ];

  const styles: XlsxStyleDef[] = [
    { fontIndex: 0, alignH: 'left', alignV: 'center' }, // 0: Default
    { fontIndex: 1, fillColor: 'FF112B44', alignH: 'left', alignV: 'center' }, // 1: Banner title
    { fontIndex: 2, fillColor: 'FF077A57', alignH: 'left', alignV: 'center' }, // 2: Banner emerald subtitle
    { fontIndex: 3, fillColor: 'FFEDF2F7', border: 'thin', alignH: 'left', alignV: 'center' }, // 3: Metadata bar
    { fontIndex: 4, fillColor: 'FFF1F5F9', border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 4: KPI label
    { fontIndex: 5, fillColor: 'FFEBF1F6', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 5: KPI Total
    { fontIndex: 6, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 6: KPI Belum
    { fontIndex: 7, fillColor: 'FFFFF7ED', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 7: KPI Dikerjakan
    { fontIndex: 8, fillColor: 'FFFEFCE8', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 8: KPI Konfirmasi
    { fontIndex: 9, fillColor: 'FFEFF6FF', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 9: KPI Anggaran
    { fontIndex: 10, fillColor: 'FFFEF2F2', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 10: KPI Diperiksa
    { fontIndex: 11, fillColor: 'FFECFDF5', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 11: KPI Selesai
    { fontIndex: 6, fillColor: 'FFF1F5F9', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 12: KPI Ditolak
    { fontIndex: 11, fillColor: 'FFECFDF5', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '0.0%' }, // 13: KPI Completion %
    { fontIndex: 2, fillColor: 'FF112B44', border: 'header', alignH: 'center', alignV: 'center', wrapText: true }, // 14: Table header center
    { fontIndex: 2, fillColor: 'FF112B44', border: 'header', alignH: 'left', alignV: 'center', wrapText: true }, // 15: Table header left
    // Even rows (white)
    { fontIndex: 14, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 16: No (white)
    { fontIndex: 12, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'center', alignV: 'center' }, // 17: Ticket code (white)
    { fontIndex: 3, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'center', alignV: 'center' }, // 18: Date (white)
    { fontIndex: 13, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'left', alignV: 'center', wrapText: true }, // 19: Title bold (white)
    { fontIndex: 0, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'left', alignV: 'center', wrapText: true }, // 20: Text left (white)
    { fontIndex: 14, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'center', alignV: 'center' }, // 21: SLA normal (white)
    // Odd rows (soft slate #F8FAFC)
    { fontIndex: 14, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'center', alignV: 'center', customNumFmt: '#,##0' }, // 22: No (zebra)
    { fontIndex: 12, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'center', alignV: 'center' }, // 23: Ticket code (zebra)
    { fontIndex: 3, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'center', alignV: 'center' }, // 24: Date (zebra)
    { fontIndex: 13, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'left', alignV: 'center', wrapText: true }, // 25: Title bold (zebra)
    { fontIndex: 0, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'left', alignV: 'center', wrapText: true }, // 26: Text left (zebra)
    { fontIndex: 14, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'center', alignV: 'center' }, // 27: SLA normal (zebra)
    // Status badge cell styles (28..34)
    { fontIndex: 16, fillColor: GROUP_PALETTE.NOT_STARTED.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 28
    { fontIndex: 17, fillColor: GROUP_PALETTE.IN_PROGRESS.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 29
    { fontIndex: 18, fillColor: GROUP_PALETTE.WAITING_CONFIRM.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 30
    { fontIndex: 19, fillColor: GROUP_PALETTE.BUDGET.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 31
    { fontIndex: 20, fillColor: GROUP_PALETTE.DISPUTED.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 32
    { fontIndex: 21, fillColor: GROUP_PALETTE.DONE.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 33
    { fontIndex: 22, fillColor: GROUP_PALETTE.REJECTED.fill, border: 'thin', alignH: 'center', alignV: 'center', wrapText: true }, // 34
    // Footer total row styles (35..37)
    { fontIndex: 13, fillColor: 'FFEBF1F6', border: 'total', alignH: 'center', alignV: 'center' }, // 35: Total label
    { fontIndex: 13, fillColor: 'FFEBF1F6', border: 'total', alignH: 'left', alignV: 'center', customNumFmt: '#,##0" laporan"' }, // 36: Total count
    { fontIndex: 15, fillColor: 'FFEBF1F6', border: 'total', alignH: 'right', alignV: 'center' }, // 37: Footer source
    // Sheet 2 specific styles (38..44)
    { fontIndex: 23, alignH: 'left', alignV: 'center' }, // 38: Section heading
    { fontIndex: 13, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'right', alignV: 'center', customNumFmt: '#,##0' }, // 39: Number right (white)
    { fontIndex: 13, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'right', alignV: 'center', customNumFmt: '#,##0' }, // 40: Number right (zebra)
    { fontIndex: 21, fillColor: 'FFFFFFFF', border: 'thin', alignH: 'right', alignV: 'center', customNumFmt: '0.0%' }, // 41: Percent right (white)
    { fontIndex: 21, fillColor: 'FFF8FAFC', border: 'thin', alignH: 'right', alignV: 'center', customNumFmt: '0.0%' }, // 42: Percent right (zebra)
    { fontIndex: 13, fillColor: 'FFEBF1F6', border: 'total', alignH: 'right', alignV: 'center', customNumFmt: '#,##0' }, // 43: Total num right
    { fontIndex: 21, fillColor: 'FFEBF1F6', border: 'total', alignH: 'right', alignV: 'center', customNumFmt: '0.0%' }, // 44: Total percent right
  ];

  const statusStyleMap: Record<Exclude<StatusGroupKey, 'ALL'>, number> = {
    NOT_STARTED: 28,
    IN_PROGRESS: 29,
    WAITING_CONFIRM: 30,
    BUDGET: 31,
    DISPUTED: 32,
    DONE: 33,
    REJECTED: 34,
  };

  // --- SHEET 1: Daftar Laporan ---
  const sheet1Rows: Record<number, XlsxRowDef> = {};

  sheet1Rows[1] = {
    height: 34,
    cells: {
      1: {
        type: 'string',
        value: '  PASTARA | REKAPITULASI LAPORAN PENGADUAN WARGA KABUPATEN CILACAP',
        style: 1,
      },
    },
  };
  fillMergedRowStyle(sheet1Rows[1], 1, 10, 1);

  sheet1Rows[2] = {
    height: 22,
    cells: {
      1: {
        type: 'string',
        value: '  Layanan Pengaduan & Penyelesaian Masalah Publik Dua Arah  |  Pemerintah Kabupaten Cilacap',
        style: 2,
      },
    },
  };
  fillMergedRowStyle(sheet1Rows[2], 1, 10, 2);

  sheet1Rows[3] = {
    height: 22,
    cells: {
      1: {
        type: 'string',
        value: `  Waktu Unduh: ${exportedLabel}   |   Filter Status: ${filterLabel}   |   Pencarian: ${queryLabel}   |   Total Data: ${totalCount} laporan`,
        style: 3,
      },
    },
  };
  fillMergedRowStyle(sheet1Rows[3], 1, 10, 3);

  sheet1Rows[4] = { height: 8, cells: {} };

  sheet1Rows[5] = {
    height: 20,
    cells: {
      1: { type: 'string', value: 'Total', style: 4 },
      2: { type: 'string', value: 'Belum Dikerjakan', style: 4 },
      3: { type: 'string', value: 'Sedang Dikerjakan', style: 4 },
      4: { type: 'string', value: 'Konfirmasi Warga', style: 4 },
      5: { type: 'string', value: 'Masuk Anggaran', style: 4 },
      6: { type: 'string', value: 'Perlu Diperiksa', style: 4 },
      7: { type: 'string', value: 'Sudah Selesai', style: 4 },
      8: { type: 'string', value: 'Ditolak', style: 4 },
      9: { type: 'string', value: 'Tingkat Penyelesaian', style: 4 },
      10: { type: 'empty', style: 4 },
    },
  };

  sheet1Rows[6] = {
    height: 26,
    cells: {
      1: { type: 'number', value: totalCount, style: 5 },
      2: { type: 'number', value: counts.NOT_STARTED, style: 6 },
      3: { type: 'number', value: counts.IN_PROGRESS, style: 7 },
      4: { type: 'number', value: counts.WAITING_CONFIRM, style: 8 },
      5: { type: 'number', value: counts.BUDGET, style: 9 },
      6: { type: 'number', value: counts.DISPUTED, style: 10 },
      7: { type: 'number', value: counts.DONE, style: 11 },
      8: { type: 'number', value: counts.REJECTED, style: 12 },
      9: {
        type: 'formula',
        formula: 'IF(A6=0,0,G6/A6)',
        cachedValue: completionRate,
        style: 13,
      },
      10: { type: 'empty', style: 13 },
    },
  };

  sheet1Rows[7] = { height: 10, cells: {} };

  const headers = [
    { label: 'No.', style: 14 },
    { label: 'Kode Tiket', style: 14 },
    { label: 'Tanggal Lapor (WIB)', style: 14 },
    { label: 'Judul Laporan', style: 15 },
    { label: 'Desa / Kelurahan', style: 15 },
    { label: 'Kecamatan', style: 15 },
    { label: 'Kategori', style: 15 },
    { label: 'Dinas / Unit Penanganan', style: 15 },
    { label: 'Status Penanganan', style: 14 },
    { label: 'Keterangan & SLA', style: 14 },
  ];

  sheet1Rows[8] = {
    height: 28,
    cells: Object.fromEntries(
      headers.map((h, i) => [i + 1, { type: 'string', value: h.label, style: h.style }]),
    ),
  };

  const firstDataRow = 9;
  rows.forEach((row, idx) => {
    const rowNum = firstDataRow + idx;
    const isZebra = idx % 2 === 1;
    const noStyle = isZebra ? 22 : 16;
    const codeStyle = isZebra ? 23 : 17;
    const dateStyle = isZebra ? 24 : 18;
    const titleStyle = isZebra ? 25 : 19;
    const textStyle = isZebra ? 26 : 20;
    const statusStyle = statusStyleMap[getStatusGroupForTicket(row.status)];

    let slaStyle = isZebra ? 27 : 21;
    if (row.slaTone === 'overdue') slaStyle = 32;
    else if (row.slaTone === 'secret') slaStyle = 28;
    else if (row.slaTone === 'done') slaStyle = 33;

    sheet1Rows[rowNum] = {
      height: estimateRowHeight(row.title, row.village, row.unit),
      cells: {
        1: { type: 'number', value: row.no, style: noStyle },
        2: { type: 'string', value: row.ticketCode, style: codeStyle },
        3: { type: 'string', value: row.createdAtWib, style: dateStyle },
        4: { type: 'string', value: row.title, style: titleStyle },
        5: { type: 'string', value: row.village, style: textStyle },
        6: { type: 'string', value: row.district, style: textStyle },
        7: { type: 'string', value: row.category, style: textStyle },
        8: { type: 'string', value: row.unit, style: textStyle },
        9: { type: 'string', value: row.statusLabel, style: statusStyle },
        10: { type: 'string', value: row.slaNote, style: slaStyle },
      },
    };
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + rows.length - 1);
  const footerRowNum = firstDataRow + rows.length;
  sheet1Rows[footerRowNum] = {
    height: 26,
    cells: {
      1: { type: 'string', value: 'TOTAL LAPORAN TEREKAP', style: 35 },
      2: { type: 'empty', style: 35 },
      3: { type: 'empty', style: 35 },
      4:
        rows.length > 0
          ? {
              type: 'formula',
              formula: `COUNTA(B${firstDataRow}:B${lastDataRow})`,
              cachedValue: totalCount,
              style: 36,
            }
          : { type: 'number', value: 0, style: 36 },
      5: {
        type: 'string',
        value: `Sumber: Portal Resmi PASTARA Kabupaten Cilacap (${exportedLabel})`,
        style: 37,
      },
    },
  };
  fillMergedRowStyle(sheet1Rows[footerRowNum], 5, 10, 37);

  const sheet1: XlsxSheetDef = {
    name: 'Daftar Laporan',
    colWidths: [8, 17, 23, 42, 23, 18, 22, 27, 27, 24],
    rows: sheet1Rows,
    merges: [
      'A1:J1',
      'A2:J2',
      'A3:J3',
      'I5:J5',
      'I6:J6',
      `A${footerRowNum}:C${footerRowNum}`,
      `E${footerRowNum}:J${footerRowNum}`,
    ],
    freezeRow: 8,
    autoFilterRef: rows.length > 0 ? `A8:J${lastDataRow}` : undefined,
    landscape: true,
    fitToOnePageWide: true,
  };

  // --- SHEET 2: Ringkasan Status & Dinas ---
  const sheet2Rows: Record<number, XlsxRowDef> = {};
  const sheet2Merges: string[] = ['A1:E1', 'A2:E2', 'A4:E4'];

  sheet2Rows[1] = {
    height: 32,
    cells: {
      1: { type: 'string', value: '  PASTARA | RINGKASAN STATUS & DISTRIBUSI DINAS', style: 1 },
    },
  };
  fillMergedRowStyle(sheet2Rows[1], 1, 5, 1);

  sheet2Rows[2] = {
    height: 22,
    cells: {
      1: {
        type: 'string',
        value: `  Rekap Otomatis Berdasarkan Filter Aktif (${filterLabel})  |  Diekspor: ${exportedLabel}`,
        style: 2,
      },
    },
  };
  fillMergedRowStyle(sheet2Rows[2], 1, 5, 2);

  sheet2Rows[3] = { height: 10, cells: {} };
  sheet2Rows[4] = {
    height: 24,
    cells: {
      1: { type: 'string', value: '1. Rekapitulasi per Kelompok Status', style: 38 },
    },
  };

  sheet2Rows[5] = {
    height: 26,
    cells: {
      1: { type: 'string', value: 'Kelompok Status', style: 15 },
      2: { type: 'string', value: 'Jumlah Laporan', style: 14 },
      3: { type: 'string', value: 'Persentase', style: 14 },
    },
  };

  const statusGroups = STATUS_FILTER_GROUPS.filter(
    (g): g is typeof g & { key: Exclude<StatusGroupKey, 'ALL'> } => g.key !== 'ALL',
  );
  const statusTotalRow = 6 + statusGroups.length;

  statusGroups.forEach((group, idx) => {
    const rNum = 6 + idx;
    const val = counts[group.key];
    const pct = totalCount > 0 ? val / totalCount : 0;
    const isZebra = idx % 2 === 1;
    sheet2Rows[rNum] = {
      height: 23,
      cells: {
        1: { type: 'string', value: group.label, style: statusStyleMap[group.key] },
        2: { type: 'number', value: val, style: isZebra ? 40 : 39 },
        3: {
          type: 'formula',
          formula: `IF($B$${statusTotalRow}=0,0,B${rNum}/$B$${statusTotalRow})`,
          cachedValue: pct,
          style: isZebra ? 42 : 41,
        },
      },
    };
  });

  sheet2Rows[statusTotalRow] = {
    height: 25,
    cells: {
      1: { type: 'string', value: 'Total Keseluruhan', style: 35 },
      2: {
        type: 'formula',
        formula: `SUM(B6:B${statusTotalRow - 1})`,
        cachedValue: totalCount,
        style: 43,
      },
      3: {
        type: 'formula',
        formula: `SUM(C6:C${statusTotalRow - 1})`,
        cachedValue: totalCount > 0 ? 1 : 0,
        style: 44,
      },
    },
  };

  // Table 2: Per-Unit Distribution
  const unitHeadingRow = statusTotalRow + 2;
  const unitHeaderRow = unitHeadingRow + 1;
  sheet2Merges.push(`A${unitHeadingRow}:E${unitHeadingRow}`);

  sheet2Rows[statusTotalRow + 1] = { height: 14, cells: {} };
  sheet2Rows[unitHeadingRow] = {
    height: 24,
    cells: {
      1: { type: 'string', value: '2. Rekapitulasi per Dinas / Unit Penanganan', style: 38 },
    },
  };

  sheet2Rows[unitHeaderRow] = {
    height: 26,
    cells: {
      1: { type: 'string', value: 'Dinas / Unit Penanganan', style: 15 },
      2: { type: 'string', value: 'Total Laporan', style: 14 },
      3: { type: 'string', value: 'Sudah Selesai', style: 14 },
      4: { type: 'string', value: 'Belum / Proses', style: 14 },
      5: { type: 'string', value: 'Tingkat Penyelesaian', style: 14 },
    },
  };

  const unitStatsMap = new Map<string, { name: string; total: number; done: number; active: number }>();
  for (const r of rows) {
    const entry = unitStatsMap.get(r.unit) ?? { name: r.unit, total: 0, done: 0, active: 0 };
    entry.total += 1;
    if (matchesStatusGroup(r.status, 'DONE')) {
      entry.done += 1;
    } else if (r.status !== 'REJECTED') {
      entry.active += 1;
    }
    unitStatsMap.set(r.unit, entry);
  }
  const unitStats = Array.from(unitStatsMap.values()).sort((a, b) => b.total - a.total);
  const firstUnitRow = unitHeaderRow + 1;

  unitStats.forEach((u, idx) => {
    const rNum = firstUnitRow + idx;
    const isZebra = idx % 2 === 1;
    const pct = u.total > 0 ? u.done / u.total : 0;
    sheet2Rows[rNum] = {
      height: 23,
      cells: {
        1: { type: 'string', value: u.name, style: isZebra ? 26 : 20 },
        2: { type: 'number', value: u.total, style: isZebra ? 40 : 39 },
        3: { type: 'number', value: u.done, style: isZebra ? 40 : 39 },
        4: { type: 'number', value: u.active, style: isZebra ? 40 : 39 },
        5: {
          type: 'formula',
          formula: `IF(B${rNum}=0,0,C${rNum}/B${rNum})`,
          cachedValue: pct,
          style: isZebra ? 42 : 41,
        },
      },
    };
  });

  const unitTotalRow = firstUnitRow + unitStats.length;
  const totalDone = unitStats.reduce((s, u) => s + u.done, 0);
  const totalActive = unitStats.reduce((s, u) => s + u.active, 0);
  const lastUnitRow = Math.max(firstUnitRow, unitTotalRow - 1);

  sheet2Rows[unitTotalRow] = {
    height: 25,
    cells: {
      1: { type: 'string', value: 'Total Semua Dinas', style: 35 },
      2:
        unitStats.length > 0
          ? { type: 'formula', formula: `SUM(B${firstUnitRow}:B${lastUnitRow})`, cachedValue: totalCount, style: 43 }
          : { type: 'number', value: 0, style: 43 },
      3:
        unitStats.length > 0
          ? { type: 'formula', formula: `SUM(C${firstUnitRow}:C${lastUnitRow})`, cachedValue: totalDone, style: 43 }
          : { type: 'number', value: 0, style: 43 },
      4:
        unitStats.length > 0
          ? { type: 'formula', formula: `SUM(D${firstUnitRow}:D${lastUnitRow})`, cachedValue: totalActive, style: 43 }
          : { type: 'number', value: 0, style: 43 },
      5: {
        type: 'formula',
        formula: `IF(${colIndexToLetter(2)}${unitTotalRow}=0,0,${colIndexToLetter(3)}${unitTotalRow}/${colIndexToLetter(2)}${unitTotalRow})`,
        cachedValue: completionRate,
        style: 44,
      },
    },
  };

  const sheet2: XlsxSheetDef = {
    name: 'Ringkasan',
    colWidths: [34, 18, 18, 18, 22],
    rows: sheet2Rows,
    merges: sheet2Merges,
    landscape: false,
    fitToOnePageWide: true,
  };

  return buildXlsxWorkbook({
    fonts,
    styles,
    sheets: [sheet1, sheet2],
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadReportsExcel(input: ExportReportsInput): void {
  const bytes = buildReportsExcelBytes(input);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateStamp = (input.exportedAt ?? new Date()).toISOString().slice(0, 10);
  triggerBlobDownload(blob, `laporan-pastara-${dateStamp}.xlsx`);
}
