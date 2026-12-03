import { Link } from 'react-router-dom';
import { PastaraLogo } from '@/components/brand/PastaraLogo';

export function CivicFooter() {
  return (
    <footer className="border-t border-[#DCE3EC] bg-white text-[#425466]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <PastaraLogo />
            <p className="max-w-md text-[15px] leading-relaxed text-[#425466]">
              Layanan pengaduan warga Kabupaten Cilacap. Setiap laporan dipantau bersama sampai
              benar-benar selesai di lapangan.
            </p>
          </div>

          <nav aria-label="Tautan bawah" className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] font-semibold">
            <Link to="/" className="inline-flex min-h-[44px] items-center text-[#112B44] no-underline hover:text-[#077A57]">
              Beranda
            </Link>
            <Link to="/peta" className="inline-flex min-h-[44px] items-center text-[#112B44] no-underline hover:text-[#077A57]">
              Peta Laporan
            </Link>
            <Link to="/rapor-opd" className="inline-flex min-h-[44px] items-center text-[#112B44] no-underline hover:text-[#077A57]">
              Rapor Dinas
            </Link>
            <Link to="/lacak" className="inline-flex min-h-[44px] items-center text-[#112B44] no-underline hover:text-[#077A57]">
              Lacak Laporan
            </Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-[#DCE3EC] pt-5 text-[14px] text-[#5B687A]">
          © 2026 PASTARA Kabupaten Cilacap. Melayani 24 Kecamatan.
        </div>
      </div>
    </footer>
  );
}
