import { Link } from 'react-router-dom';
import { PastaraLogo } from '@/components/brand/PastaraLogo';

export function CivicFooter() {
  return (
    <footer className="border-t border-[#DDE5EE] bg-white text-[#425466]">
      <div className="h-[3px] w-full bg-[#112B44]">
        <div className="h-full w-40 bg-[#0D986E]" />
      </div>

      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <PastaraLogo />
            <p className="max-w-md text-sm text-[#425466] leading-relaxed">
              Layanan pengaduan warga Kabupaten Cilacap. Setiap laporan dipantau bersama hingga
              benar-benar selesai di lapangan.
            </p>
          </div>

          <nav aria-label="Tautan bawah" className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] font-semibold">
            <Link to="/" className="inline-flex min-h-[44px] items-center text-[#112B44] hover:text-[#077A57] no-underline">
              Beranda
            </Link>
            <Link to="/peta" className="inline-flex min-h-[44px] items-center text-[#112B44] hover:text-[#077A57] no-underline">
              Peta Laporan
            </Link>
            <Link to="/rapor-opd" className="inline-flex min-h-[44px] items-center text-[#112B44] hover:text-[#077A57] no-underline">
              Rapor Dinas
            </Link>
            <Link to="/lacak" className="inline-flex min-h-[44px] items-center text-[#112B44] hover:text-[#077A57] no-underline">
              Lacak Laporan
            </Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-[#DDE5EE] pt-5 text-sm text-[#64748B]">
          © 2026 PASTARA Kabupaten Cilacap · Melayani 24 Kecamatan.
        </div>
      </div>
    </footer>
  );
}
