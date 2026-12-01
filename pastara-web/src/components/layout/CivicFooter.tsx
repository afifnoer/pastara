import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';

export function CivicFooter() {
  return (
    <footer className="border-t border-[#DDE5EE] bg-white text-[#425466]">
      <div className="h-[3px] w-full bg-[#112B44]">
        <div className="h-full w-40 bg-[#0D986E]" />
      </div>

      <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <PastaraLogo />
            <p className="max-w-md text-sm leading-relaxed text-[#425466]">
              Sistem Pengaduan &amp; Resolusi Layanan Publik Dua Arah Kabupaten Cilacap berbasis{' '}
              <strong className="font-semibold text-[#112B44]">Escrow Citizen Sign-Off</strong> dan
              penegakan batas waktu SLA lintas 24 kecamatan.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3 py-2 text-xs font-semibold text-[#112B44]">
              <ShieldCheck className="h-4 w-4 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
              <span>Aksesibilitas WCAG 2.1 AA · Keterbukaan Data Publik</span>
            </div>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#112B44]">
              Portal Publik
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-[#425466] hover:text-[#077A57] no-underline transition-colors">
                  Beranda
                </Link>
              </li>
              <li>
                <Link to="/peta" className="text-[#425466] hover:text-[#077A57] no-underline transition-colors">
                  Peta &amp; Jelajah Cilacap
                </Link>
              </li>
              <li>
                <Link to="/rapor-opd" className="text-[#425466] hover:text-[#077A57] no-underline transition-colors">
                  Rapor Kepatuhan OPD
                </Link>
              </li>
              <li>
                <Link to="/lacak" className="text-[#425466] hover:text-[#077A57] no-underline transition-colors">
                  Lacak Tiket &amp; Mode Rahasia
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#112B44]">
              Jaminan Akuntabilitas
            </h2>
            <ul className="space-y-2 text-sm text-[#425466]">
              <li>• Penutupan tiket hanya sah lewat konfirmasi pelapor atau putusan audit.</li>
              <li>• Proyek Terjadwal APBD dipisahkan tegas dan tidak dihitung tuntas fisik.</li>
              <li>• Bukti foto lapangan diperiksa jarak koordinatnya secara otomatis.</li>
            </ul>
            <div className="pt-1">
              <Link
                to="/lapor"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#077A57] hover:text-[#066346] no-underline transition-colors"
              >
                <span>Sampaikan laporan baru</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-[#DDE5EE] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <p>© 2026 PASTARA Kabupaten Cilacap — Transparansi Layanan Publik Dua Arah.</p>
          <p className="font-mono font-medium tabular-nums">Cakupan: 24 Kecamatan · 8 Unit OPD &amp; Pemdes</p>
        </div>
      </div>
    </footer>
  );
}
