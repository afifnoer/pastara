import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { OpdBreakdownChart } from '@/components/charts/OpdBreakdownChart';
import { Select, Skeleton } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';
import type { ScorecardQueryParams } from '@/types/pastara';

const JAKARTA_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

function buildPeriodOptions(): Array<{ value: string; label: string }> {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const rawYear = Number(parts.find((p) => p.type === 'year')?.value ?? 2026);
  const year = Math.min(2035, Math.max(2025, rawYear));
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 12);
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? Math.max(2025, year - 1) : year;
  const pad = (n: number) => String(n).padStart(2, '0');

  return [
    { value: 'all', label: 'Semua Periode' },
    { value: `${year}-${pad(month)}`, label: `${JAKARTA_MONTH_NAMES[month - 1]} ${year}` },
    {
      value: `${prevYear}-${pad(prevMonth)}`,
      label: `${JAKARTA_MONTH_NAMES[prevMonth - 1]} ${prevYear}`,
    },
    { value: `${year}-all`, label: `Sepanjang ${year}` },
  ];
}

function parsePeriodToQuery(period: string): ScorecardQueryParams {
  if (period === 'all') {
    return { sort: 'compliance_desc' };
  }
  const [yearStr, part] = period.split('-');
  const year = Number(yearStr);
  if (!Number.isFinite(year)) {
    return { sort: 'compliance_desc' };
  }
  if (part === 'all') {
    return { year, sort: 'compliance_desc' };
  }
  const month = Number(part);
  if (Number.isFinite(month) && month >= 1 && month <= 12) {
    return { month, year, sort: 'compliance_desc' };
  }
  return { year, sort: 'compliance_desc' };
}

export default function ScorecardPage() {
  const periodOptions = useMemo(() => buildPeriodOptions(), []);
  const [period, setPeriod] = useState('all');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'OPD' | 'KECAMATAN'>('ALL');
  const periodParams = useMemo(() => parsePeriodToQuery(period), [period]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-scorecard', period],
    queryFn: () => pastaraService.getPublicScorecard(periodParams),
  });

  const stats = data?.stats;
  const allRows = useMemo(() => data?.scorecards ?? [], [data?.scorecards]);
  const rows = useMemo(() => {
    if (levelFilter === 'OPD') {
      return allRows.filter((r) => r.level === 'OPD' || r.level === 'INSPEKTORAT');
    }
    if (levelFilter === 'KECAMATAN') {
      return allRows.filter((r) => r.level === 'KECAMATAN');
    }
    return allRows;
  }, [allRows, levelFilter]);

  const totalValid = Math.max(1, stats?.totalValid ?? 1);
  const pctVerified = stats ? Math.round((stats.verifiedPhysical / totalValid) * 1000) / 10 : 0;
  const pctApbd = stats ? Math.round((stats.budgetScheduled / totalValid) * 1000) / 10 : 0;
  const pctActive = stats
    ? Math.round(
        ((stats.inProgress + stats.pendingSignOff + stats.pendingVerification) / totalValid) * 1000,
      ) / 10
    : 0;
  const pctDisputed = stats ? Math.round((stats.disputed / totalValid) * 1000) / 10 : 0;

  const ranked = useMemo(
    () =>
      [...rows]
        .filter((r) => r.complianceScore !== null)
        .sort((a, b) => (b.complianceScore ?? 0) - (a.complianceScore ?? 0)),
    [rows],
  );
  const topUnit = ranked[0] ?? null;
  const watchUnit = ranked.length > 1 ? ranked[ranked.length - 1] : null;
  const avgScore = useMemo(() => {
    if (stats?.avgComplianceScore !== undefined && stats?.avgComplianceScore !== null) {
      return Math.round(stats.avgComplianceScore);
    }
    if (ranked.length === 0) return 0;
    return Math.round(
      ranked.reduce((acc, r) => acc + (r.complianceScore ?? 0), 0) / ranked.length,
    );
  }, [stats?.avgComplianceScore, ranked]);

  return (
    <div className="bg-[#F4F7FA]">
      <section className="border-b border-[#DCE3EC] bg-white">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="m-0 text-[14px] font-bold text-[#077A57]">
                Transparansi Layanan Kabupaten Cilacap
              </p>
              <h1 className="fluid-section-title m-0 font-display font-extrabold text-[#112B44]">
                Rapor Kinerja Dinas
              </h1>
              <p className="m-0 text-[16px] leading-relaxed text-[#425466]">
                Data memisahkan secara jelas antara laporan yang sudah selesai diperbaiki dan
                laporan yang masih menunggu anggaran tahun depan.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="rapor-period" className="text-[15px] font-semibold text-[#425466]">
                Periode
              </label>
              <Select
                id="rapor-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-48"
              >
                {periodOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {isError ? (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-6 text-[15px] text-[#991B1B]">
            Gagal memuat data rapor dinas. Silakan muat ulang halaman.
          </div>
        ) : isLoading || !stats ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="rounded-xl border border-[#DCE3EC] bg-white p-6">
                <ComplianceGauge
                  value={avgScore}
                  label="Rata-Rata Skor Layanan"
                  sublabel={`Dihitung dari ${ranked.length} dinas dan kelurahan aktif.`}
                  tone="navy"
                />
              </div>
              <div className="rounded-xl border border-[#DCE3EC] bg-white p-6">
                <ComplianceGauge
                  value={topUnit?.complianceScore ?? 0}
                  label={topUnit ? `Tertinggi: ${topUnit.unitName}` : 'Dinas Tertinggi'}
                  sublabel={
                    topUnit
                      ? `Tepat waktu ${topUnit.slaComplianceRate ?? 0}% dari ${topUnit.validTickets} laporan.`
                      : 'Belum ada data.'
                  }
                  tone="emerald"
                />
              </div>
              <div className="rounded-xl border border-[#DCE3EC] bg-white p-6">
                <ComplianceGauge
                  value={Math.round(pctVerified)}
                  suffix="%"
                  label="Benar-Benar Selesai"
                  sublabel={`${stats.verifiedPhysical} selesai diperbaiki, ${stats.budgetScheduled} menunggu anggaran.`}
                  tone="apbd"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[#DCE3EC] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 text-[15px] tabular-nums">
                <span className="font-bold text-[#112B44]">
                  Ringkasan Status ({stats.totalValid} laporan diterima, {stats.rejected} ditolak)
                </span>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] font-medium text-[#425466]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#077A57]" aria-hidden="true" />
                    Sudah Selesai {pctVerified}%
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
                    Masuk Anggaran {pctApbd}%
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" aria-hidden="true" />
                    Sedang Ditangani {pctActive}%
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
                    Diperiksa {pctDisputed}%
                  </span>
                </div>
              </div>
              <div
                className="flex h-3.5 w-full overflow-clip rounded-full bg-[#E2E8F0]"
                role="img"
                aria-label={`Proporsi penanganan: Sudah Selesai ${pctVerified}%, Masuk Anggaran ${pctApbd}%, Sedang Ditangani ${pctActive}%, Diperiksa ${pctDisputed}%`}
              >
                <div style={{ width: `${pctVerified}%` }} className="bg-[#077A57]" />
                <div style={{ width: `${pctApbd}%` }} className="bg-[#2563EB]" />
                <div style={{ width: `${pctActive}%` }} className="bg-[#EA580C]" />
                <div style={{ width: `${pctDisputed}%` }} className="bg-[#DC2626]" />
              </div>
            </div>

            {rows.length > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-[#DCE3EC] bg-white p-6 lg:col-span-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="m-0 text-[19px] font-bold text-[#112B44]">
                      Dinas &amp; Kecamatan mana yang paling banyak menyelesaikan laporan?
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter tingkat unit kerja">
                      {(
                        [
                          { id: 'ALL', label: 'Semua' },
                          { id: 'OPD', label: 'OPD & Inspektorat' },
                          { id: 'KECAMATAN', label: 'Kecamatan' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLevelFilter(opt.id)}
                          aria-pressed={levelFilter === opt.id}
                          className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                            levelFilter === opt.id
                              ? 'bg-[#112B44] text-white'
                              : 'border border-[#DCE3EC] bg-[#F8FAFC] text-[#425466] hover:bg-[#EEF2F6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <OpdBreakdownChart
                    scorecards={rows}
                    maxUnits={levelFilter === 'ALL' ? 12 : undefined}
                    height={310}
                  />
                </div>

                <div className="flex flex-col gap-5 lg:col-span-4">
                  {topUnit && (
                    <div className="space-y-3 rounded-xl bg-[#112B44] p-6 text-white">
                      <div className="text-[13px] font-bold tracking-wider text-[#34D399] uppercase">
                        Kinerja Terbaik
                      </div>
                      <div className="text-[20px] font-extrabold text-white">{topUnit.unitName}</div>
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="font-mono text-[36px] font-extrabold text-[#34D399]">
                          {topUnit.complianceScore}
                        </span>
                        <span className="text-[14px] text-[#D6E4F0]">/ 100 Skor</span>
                      </div>
                      <p className="m-0 text-[15px] text-[#D6E4F0]">
                        Tepat waktu <strong className="text-white">{topUnit.slaComplianceRate}%</strong>{' '}
                        dan selesai diperbaiki{' '}
                        <strong className="text-white">{topUnit.physicalResolutionRate}%</strong>.
                      </p>
                    </div>
                  )}

                  {watchUnit && (
                    <div className="flex-1 space-y-3 rounded-xl border border-[#DCE3EC] bg-white p-6">
                      <div className="text-[13px] font-bold tracking-wider text-[#92400E] uppercase">
                        Perlu Perhatian
                      </div>
                      <div className="text-[20px] font-extrabold text-[#112B44]">{watchUnit.unitName}</div>
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="font-mono text-[36px] font-extrabold text-[#92400E]">
                          {watchUnit.complianceScore}
                        </span>
                        <span className="text-[14px] text-[#425466]">/ 100 Skor</span>
                      </div>
                      <p className="m-0 text-[15px] text-[#425466]">
                        Ditolak warga <strong className="text-[#112B44]">{watchUnit.disputeRate ?? 0}%</strong>,{' '}
                        <strong className="text-[#1E40AF]">{watchUnit.budgetScheduledCount} laporan</strong>{' '}
                        menunggu anggaran.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[20px] font-bold text-[#112B44]">Rincian Nilai Setiap Dinas</h2>
                <p className="m-0 text-[14px] text-[#425466]">
                  Skor dihitung dari ketepatan waktu (50%), selesai diperbaiki (30%), dan tanpa penolakan ulang (20%).
                </p>
              </div>

              <div
                role="region"
                aria-labelledby="rapor-table-caption"
                className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white"
              >
                <table className="hidden w-full table-fixed border-collapse text-[14px] tabular-nums md:table">
                  <caption id="rapor-table-caption" className="visually-hidden">
                    Tabel Rapor Kinerja Dinas Kabupaten Cilacap
                  </caption>
                  <thead>
                    <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                      <th scope="col" className="w-[26%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                        Dinas / Unit Kerja
                      </th>
                      <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                        Tepat Waktu
                      </th>
                      <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                        Selesai
                      </th>
                      <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                        Ditolak
                      </th>
                      <th scope="col" className="w-[14%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                        Anggaran
                      </th>
                      <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                        Nilai Warga
                      </th>
                      <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-4 py-3.5 text-right font-bold">
                        Skor
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE3EC]">
                    {rows.map((row) => (
                      <tr key={row.unitId} className="hover:bg-[#F8FAFC]">
                        <th scope="row" className="px-4 py-3.5 text-left font-semibold text-[#112B44]">
                          <div className="break-words">{row.unitName}</div>
                          <div className="text-[12px] font-normal text-[#5B687A]">
                            {row.validTickets > 0 ? `${row.validTickets} laporan` : 'Belum ada data'}
                          </div>
                        </th>
                        <td className="px-3 py-3.5 text-right font-mono font-semibold text-[#112B44]">
                          {row.slaComplianceRate !== null ? `${row.slaComplianceRate}%` : 'Belum ada'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-[#425466]">
                          {row.physicalResolutionRate !== null ? `${row.physicalResolutionRate}%` : 'Belum ada'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-[#425466]">
                          {row.disputeRate !== null ? `${row.disputeRate}%` : 'Belum ada'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono font-semibold text-[#1E40AF]">
                          {row.budgetScheduledCount} laporan
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-[#425466]">
                          {row.physicalQualityIndex !== null ? `${row.physicalQualityIndex}/5` : 'Belum ada'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-[16px] font-extrabold">
                          {row.complianceScore !== null ? (
                            <span
                              className={
                                row.complianceScore >= 85
                                  ? 'text-[#077A57]'
                                  : row.complianceScore >= 70
                                    ? 'text-[#92400E]'
                                    : 'text-[#991B1B]'
                              }
                            >
                              {row.complianceScore}
                            </span>
                          ) : (
                            <span className="font-sans text-[12px] font-normal text-[#5B687A]">
                              Belum ada
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="divide-y divide-[#DCE3EC] md:hidden">
                  {rows.map((row) => (
                    <div key={row.unitId} className="space-y-2 p-4 tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="font-bold text-[#112B44]">{row.unitName}</div>
                        <span className="font-mono text-[18px] font-extrabold text-[#077A57]">
                          {row.complianceScore ?? 'Belum ada'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[13px] text-[#425466]">
                        <span>Tepat Waktu: {row.slaComplianceRate !== null ? `${row.slaComplianceRate}%` : 'Belum ada'}</span>
                        <span>Selesai: {row.physicalResolutionRate !== null ? `${row.physicalResolutionRate}%` : 'Belum ada'}</span>
                        <span>Masuk Anggaran: {row.budgetScheduledCount}</span>
                        <span>Nilai Warga: {row.physicalQualityIndex !== null ? `${row.physicalQualityIndex}/5` : 'Belum ada'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
