import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, AlertTriangle } from 'lucide-react';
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
      {/* Light Architectural Header Band with Emerald Accent Bar */}
      <section className="relative overflow-clip border-b border-[#DDE5EE] bg-white">
        <CilacapTopoPattern className="absolute inset-0 h-full w-full opacity-75" />
        <div className="relative mx-auto max-w-[1380px] px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl border-l-4 border-l-[#0D986E] pl-4 space-y-2">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
                <span>Transparansi Kinerja Publik · Kabupaten Cilacap</span>
              </div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#112B44] sm:text-4xl">
                Rapor Kepatuhan Layanan OPD
              </h1>
              <p className="text-sm leading-relaxed text-[#425466] sm:text-[15px]">
                Statistik memisahkan secara tegas antara laporan{' '}
                <strong className="text-[#112B44]">Tuntas Fisik</strong> yang disahkan warga dan
                usulan proyek <strong className="text-[#112B44]">Terjadwal APBD</strong>. Laporan
                rahasia tetap terhitung secara agregat tanpa membocorkan tiketnya.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <label htmlFor="rapor-period" className="text-sm font-semibold text-[#425466]">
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

      <div className="mx-auto max-w-[1380px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* NEW: 3 Radial Compliance Score Gauge Cards */}
        {!isLoading && stats && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="daylight-card rounded-2xl border-t-4 border-t-[#112B44] p-5">
              <ComplianceGauge
                value={avgScore}
                label="Rata-rata Skor Kabupaten"
                sublabel={`Dihitung dari ${ranked.length} unit OPD & Pemdes aktif di Cilacap.`}
                tone="navy"
              />
            </div>
            <div className="daylight-card rounded-2xl border-t-4 border-t-[#0D986E] p-5">
              <ComplianceGauge
                value={topUnit?.complianceScore ?? 0}
                label={topUnit ? `Tertinggi: ${topUnit.unitName}` : 'Unit Tertinggi'}
                sublabel={
                  topUnit
                    ? `Kepatuhan SLA ${topUnit.slaComplianceRate ?? 0}% dari ${topUnit.validTickets} tiket valid.`
                    : 'Belum ada data.'
                }
                tone="emerald"
              />
            </div>
            <div className="daylight-card rounded-2xl border-t-4 border-t-[#2563EB] p-5">
              <ComplianceGauge
                value={Math.round(pctVerified)}
                suffix="%"
                label="Tuntas Fisik Murni"
                sublabel={`${stats.verifiedPhysical} tuntas fisik · ${stats.budgetScheduled} Terjadwal APBD dipisah tegas.`}
                tone="apbd"
              />
            </div>
          </div>
        )}

        {/* Honest Global Statistics Ledger + Proportion Bar */}
        {isLoading || !stats ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-px overflow-clip rounded-2xl border border-[#DDE5EE] bg-[#DDE5EE] sm:grid-cols-4 lg:grid-cols-7 tabular-nums">
              {[
                { label: 'Laporan Valid', value: stats.totalValid, tone: 'text-[#112B44]' },
                { label: 'Verifikasi', value: stats.pendingVerification, tone: 'text-[#425466]' },
                { label: 'Pengerjaan', value: stats.inProgress, tone: 'text-[#9A3412]' },
                { label: 'Terjadwal APBD', value: stats.budgetScheduled, tone: 'text-[#1E40AF]' },
                { label: 'Escrow Warga', value: stats.pendingSignOff, tone: 'text-[#92400E]' },
                { label: 'Sengketa', value: stats.disputed, tone: 'text-[#991B1B]' },
                { label: 'Tuntas Fisik', value: stats.verifiedPhysical, tone: 'text-[#077A57]' },
              ].map((item, idx) => (
                <div
                  key={item.label}
                  className={`bg-white px-4 py-4 ${idx === 0 ? 'col-span-2 sm:col-span-4 lg:col-span-1' : ''}`}
                >
                  <div className="text-xs font-semibold text-[#64748B]">{item.label}</div>
                  <div className={`mt-1.5 font-display text-2xl font-extrabold ${item.tone}`}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="daylight-card rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm tabular-nums">
                <span className="font-bold text-[#112B44]">
                  Proporsi Penanganan ({stats.totalValid} laporan valid · {stats.rejected} ditolak)
                </span>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-[#425466]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#077A57]" />
                    Tuntas Fisik {pctVerified}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                    Terjadwal APBD {pctApbd}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
                    Aktif &amp; Escrow {pctActive}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
                    Sengketa {pctDisputed}%
                  </span>
                </div>
              </div>
              <div
                className="flex h-3 w-full overflow-clip rounded-full bg-[#EBF1F6]"
                role="img"
                aria-label={`Proporsi penanganan: Tuntas Fisik ${pctVerified}%, Terjadwal APBD ${pctApbd}%, Aktif dan Escrow ${pctActive}%, Sengketa ${pctDisputed}%`}
              >
                <div style={{ width: `${pctVerified}%` }} className="bg-[#077A57]" />
                <div style={{ width: `${pctApbd}%` }} className="bg-[#2563EB]" />
                <div style={{ width: `${pctActive}%` }} className="bg-[#EA580C]" />
                <div style={{ width: `${pctDisputed}%` }} className="bg-[#DC2626]" />
              </div>
            </div>
          </div>
        )}

        {/* Interactive Recharts Analytics + Editorial Top/Watch Callout */}
        {!isLoading && rows.length > 0 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="daylight-card rounded-2xl p-5 sm:p-6 lg:col-span-8">
              <div className="mb-4 flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold text-[#112B44]">
                  Perbandingan Realisasi Fisik vs Terjadwal APBD per OPD
                </h2>
              </div>
              <OpdBreakdownChart scorecards={rows} reports={reports} height={300} />
            </div>

            <div className="flex flex-col gap-4 lg:col-span-4">
              {topUnit && (
                <div className="rounded-2xl bg-[#112B44] p-5 text-white space-y-3 border-t-4 border-t-[#0D986E]">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                    <Award className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Kepatuhan Tertinggi</span>
                  </div>
                  <div className="text-xl font-extrabold text-white">{topUnit.unitName}</div>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-display text-4xl font-extrabold text-[#34D399]">
                      {topUnit.complianceScore}
                    </span>
                    <span className="text-xs font-semibold text-[#C9D7E6]">/ 100 Skor Kepatuhan</span>
                  </div>
                  <p className="text-sm text-[#D6E4F0]">
                    Kepatuhan SLA <strong className="text-white">{topUnit.slaComplianceRate}%</strong>{' '}
                    dan Tuntas Fisik <strong className="text-white">{topUnit.physicalResolutionRate}%</strong>{' '}
                    dari {topUnit.validTickets} tiket valid.
                  </p>
                </div>
              )}

              {watchUnit && (
                <div className="daylight-card flex-1 rounded-2xl border-t-4 border-t-[#D97706] p-5 space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#92400E]">
                    <AlertTriangle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Perlu Pengawasan Prioritas</span>
                  </div>
                  <div className="text-xl font-extrabold text-[#112B44]">{watchUnit.unitName}</div>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-display text-4xl font-extrabold text-[#92400E]">
                      {watchUnit.complianceScore}
                    </span>
                    <span className="text-xs font-semibold text-[#64748B]">/ 100 Skor Kepatuhan</span>
                  </div>
                  <p className="text-sm text-[#425466]">
                    Rasio sengketa <strong className="text-[#112B44]">{watchUnit.disputeRate ?? 0}%</strong> ·{' '}
                    <strong className="text-[#1E40AF]">{watchUnit.budgetScheduledCount} tiket</strong>{' '}
                    berstatus Terjadwal APBD.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* @container Responsive Semantic Table */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-[#112B44]">Rincian Kinerja Per Unit Kerja</h2>
            <p className="text-xs font-medium text-[#425466]">
              Rumus Skor = 50% Kepatuhan SLA + 30% Tuntas Fisik + 20% (100 − Rasio Sengketa)
            </p>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="rapor-table-caption"
            className="table-wrapper daylight-card rounded-2xl"
          >
            <table className="civic-table text-sm tabular-nums">
              <caption id="rapor-table-caption" className="visually-hidden">
                Tabel Rapor Kepatuhan OPD Kabupaten Cilacap
              </caption>
              <thead>
                <tr className="text-[#425466]">
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-left font-semibold">
                    Unit Kerja
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">
                    Kepatuhan SLA
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">
                    Tuntas Fisik
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">
                    Sengketa
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">
                    Terjadwal APBD
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">
                    Indeks Mutu
                  </th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-right font-semibold">
                    Skor (0–100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE5EE]">
                {rows.map((row) => (
                  <tr key={row.unitId} className="hover:bg-[#F4F7FA]/80 transition-colors">
                    <th scope="row" className="px-5 py-4 font-semibold text-[#112B44]">
                      <div>{row.unitName}</div>
                      <div className="text-xs font-normal text-[#64748B]">
                        {row.validTickets > 0 ? `${row.validTickets} tiket valid` : 'Belum ada data'}
                      </div>
                    </th>
                    <td data-label="Kepatuhan SLA" className="px-4 py-4 text-right font-mono font-semibold text-[#112B44]">
                      {row.slaComplianceRate !== null ? `${row.slaComplianceRate}%` : 'N/A'}
                    </td>
                    <td data-label="Tuntas Fisik" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.physicalResolutionRate !== null ? `${row.physicalResolutionRate}%` : 'N/A'}
                    </td>
                    <td data-label="Sengketa" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.disputeRate !== null ? `${row.disputeRate}%` : 'N/A'}
                    </td>
                    <td data-label="Terjadwal APBD" className="px-4 py-4 text-right font-mono font-semibold text-[#1E40AF]">
                      {row.budgetScheduledCount} tiket
                    </td>
                    <td data-label="Indeks Mutu" className="px-4 py-4 text-right font-mono text-[#425466]">
                      {row.physicalQualityIndex !== null ? `${row.physicalQualityIndex} / 5` : 'Belum ada'}
                    </td>
                    <td data-label="Skor (0–100)" className="px-5 py-4 text-right font-mono text-base font-extrabold">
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
                        <span className="font-sans text-xs font-normal text-[#64748B]">Belum ada data</span>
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
