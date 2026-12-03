import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Award } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { OpdBreakdownChart } from '@/components/charts/OpdBreakdownChart';
import { Select, Skeleton } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';

export default function ScorecardPage() {
  const [period, setPeriod] = useState('2026-11');

  const { data, isLoading } = useQuery({
    queryKey: ['public-portal'],
    queryFn: () => pastaraService.getPublicPortalData(),
  });

  const stats = data?.stats;
  const rows = useMemo(() => data?.scorecards ?? [], [data?.scorecards]);
  const reports = useMemo(() => data?.reports ?? [], [data?.reports]);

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
    if (ranked.length === 0) return 0;
    return Math.round(
      ranked.reduce((acc, r) => acc + (r.complianceScore ?? 0), 0) / ranked.length,
    );
  }, [ranked]);

  return (
    <div className="bg-[#F4F7FA]">
      <section className="relative overflow-clip border-b border-[#DCE3EC] bg-white">
        <CilacapTopoPattern className="pointer-events-none absolute inset-0 h-full w-full opacity-55" />
        <div className="relative mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5 border-l-4 border-l-[#0D986E] pl-5">
              <div className="text-[14px] font-bold text-[#077A57]">
                Transparansi Kinerja Layanan · Kabupaten Cilacap
              </div>
              <h1 className="font-display text-[32px] font-extrabold tracking-tight text-[#112B44] sm:text-[38px]">
                Rapor Kinerja Dinas
              </h1>
              <p className="text-[16px] leading-relaxed text-[#425466]">
                Data memisahkan dengan jelas antara laporan yang{' '}
                <strong className="text-[#112B44]">sudah selesai diperbaiki</strong> dan laporan
                yang masih <strong className="text-[#112B44]">menunggu anggaran tahun depan</strong>.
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
                className="w-48 bg-white text-[#112B44]"
              >
                <option value="2026-11">November 2026</option>
                <option value="2026-all">Sepanjang 2026</option>
              </Select>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        {!isLoading && stats ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-[#DCE3EC] border-t-4 border-t-[#112B44] bg-white p-6">
              <ComplianceGauge
                value={avgScore}
                label="Rata-Rata Skor Layanan"
                sublabel={`Dihitung dari ${ranked.length} dinas dan kelurahan aktif di Cilacap.`}
                tone="navy"
              />
            </div>
            <div className="rounded-2xl border border-[#DCE3EC] border-t-4 border-t-[#0D986E] bg-white p-6">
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
            <div className="rounded-2xl border border-[#DCE3EC] border-t-4 border-t-[#2563EB] bg-white p-6">
              <ComplianceGauge
                value={Math.round(pctVerified)}
                suffix="%"
                label="Benar-Benar Selesai"
                sublabel={`${stats.verifiedPhysical} selesai diperbaiki · ${stats.budgetScheduled} menunggu anggaran.`}
                tone="apbd"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-2xl" />
            ))}
          </div>
        )}

        {!isLoading && stats && (
          <div className="space-y-4 rounded-2xl border border-[#DCE3EC] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[15px] tabular-nums">
              <span className="font-bold text-[#112B44]">
                Ringkasan Status ({stats.totalValid} laporan diterima · {stats.rejected} ditolak)
              </span>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] font-medium text-[#425466]">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#077A57]" />
                  Sudah Selesai {pctVerified}%
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                  Masuk Anggaran {pctApbd}%
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
                  Sedang Ditangani {pctActive}%
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
                  Diperiksa {pctDisputed}%
                </span>
              </div>
            </div>
            <div
              className="flex h-3.5 w-full overflow-clip rounded-full bg-[#EBF1F6]"
              role="img"
              aria-label={`Proporsi penanganan: Sudah Selesai ${pctVerified}%, Masuk Anggaran ${pctApbd}%, Sedang Ditangani ${pctActive}%, Diperiksa ${pctDisputed}%`}
            >
              <div style={{ width: `${pctVerified}%` }} className="bg-[#077A57]" />
              <div style={{ width: `${pctApbd}%` }} className="bg-[#2563EB]" />
              <div style={{ width: `${pctActive}%` }} className="bg-[#EA580C]" />
              <div style={{ width: `${pctDisputed}%` }} className="bg-[#DC2626]" />
            </div>
          </div>
        )}

        {!isLoading && rows.length > 0 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#DCE3EC] bg-white p-6 lg:col-span-8">
              <h2 className="mb-4 text-[19px] font-bold text-[#112B44]">
                Perbandingan Laporan Selesai vs Masuk Anggaran per Dinas
              </h2>
              <OpdBreakdownChart scorecards={rows} reports={reports} height={310} />
            </div>

            <div className="flex flex-col gap-5 lg:col-span-4">
              {topUnit && (
                <div className="space-y-3 rounded-2xl border-t-4 border-t-[#0D986E] bg-[#112B44] p-6 text-white">
                  <div className="inline-flex items-center gap-2 text-[13px] font-bold tracking-wider text-[#34D399] uppercase">
                    <Award className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Kinerja Terbaik</span>
                  </div>
                  <div className="text-[20px] font-extrabold text-white">{topUnit.unitName}</div>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-display text-[38px] font-extrabold text-[#34D399]">
                      {topUnit.complianceScore}
                    </span>
                    <span className="text-[14px] text-[#C9D7E6]">/ 100 Skor</span>
                  </div>
                  <p className="text-[15px] text-[#D6E4F0]">
                    Tepat waktu <strong className="text-white">{topUnit.slaComplianceRate}%</strong>{' '}
                    dan selesai diperbaiki{' '}
                    <strong className="text-white">{topUnit.physicalResolutionRate}%</strong>.
                  </p>
                </div>
              )}

              {watchUnit && (
                <div className="flex-1 space-y-3 rounded-2xl border border-[#DCE3EC] border-t-4 border-t-[#D97706] bg-white p-6">
                  <div className="inline-flex items-center gap-2 text-[13px] font-bold tracking-wider text-[#92400E] uppercase">
                    <AlertTriangle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Perlu Perhatian</span>
                  </div>
                  <div className="text-[20px] font-extrabold text-[#112B44]">{watchUnit.unitName}</div>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-display text-[38px] font-extrabold text-[#92400E]">
                      {watchUnit.complianceScore}
                    </span>
                    <span className="text-[14px] text-[#5B687A]">/ 100 Skor</span>
                  </div>
                  <p className="text-[15px] text-[#425466]">
                    Ditolak warga <strong className="text-[#112B44]">{watchUnit.disputeRate ?? 0}%</strong> ·{' '}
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
            <p className="text-[14px] text-[#5B687A]">
              Skor dihitung dari ketepatan waktu (50%), selesai diperbaiki (30%), dan tanpa keluhan ulang (20%).
            </p>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="rapor-table-caption"
            className="table-wrapper overflow-x-auto rounded-2xl border border-[#DCE3EC] bg-white"
          >
            <table className="civic-table w-full min-w-[740px] text-[15px] tabular-nums">
              <caption id="rapor-table-caption" className="visually-hidden">
                Tabel Rapor Kinerja Dinas Kabupaten Cilacap
              </caption>
              <thead>
                <tr className="bg-[#F4F7FA] text-[14px] text-[#425466]">
                  <th scope="col" className="border-b border-[#DCE3EC] px-5 py-4 text-left font-bold">
                    Dinas / Unit Kerja
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-4 py-4 text-right font-bold">
                    Tepat Waktu
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-4 py-4 text-right font-bold">
                    Sudah Selesai
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-4 py-4 text-right font-bold">
                    Ditolak Warga
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-4 py-4 text-right font-bold">
                    Masuk Anggaran
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-4 py-4 text-right font-bold">
                    Nilai Warga
                  </th>
                  <th scope="col" className="border-b border-[#DCE3EC] px-5 py-4 text-right font-bold">
                    Skor (0–100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF3]">
                {rows.map((row) => (
                  <tr key={row.unitId} className="transition-colors hover:bg-[#F8FAFC]">
                    <th scope="row" className="px-5 py-4 text-left font-semibold text-[#112B44]">
                      <div>{row.unitName}</div>
                      <div className="text-[13px] font-normal text-[#5B687A]">
                        {row.validTickets > 0 ? `${row.validTickets} laporan` : 'Belum ada data'}
                      </div>
                    </th>
                    <td data-label="Tepat Waktu" className="px-4 py-4 text-right font-mono font-semibold text-[#112B44]">
                      {row.slaComplianceRate !== null ? `${row.slaComplianceRate}%` : '—'}
                    </td>
                    <td data-label="Sudah Selesai" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.physicalResolutionRate !== null ? `${row.physicalResolutionRate}%` : '—'}
                    </td>
                    <td data-label="Ditolak Warga" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.disputeRate !== null ? `${row.disputeRate}%` : '—'}
                    </td>
                    <td data-label="Masuk Anggaran" className="px-4 py-4 text-right font-mono font-semibold text-[#1E40AF]">
                      {row.budgetScheduledCount} laporan
                    </td>
                    <td data-label="Nilai Warga" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.physicalQualityIndex !== null ? `${row.physicalQualityIndex} / 5` : 'Belum ada'}
                    </td>
                    <td data-label="Skor (0–100)" className="px-5 py-4 text-right font-mono text-[17px] font-extrabold">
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
                        <span className="font-sans text-[13px] font-normal text-[#5B687A]">
                          Belum ada data
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
