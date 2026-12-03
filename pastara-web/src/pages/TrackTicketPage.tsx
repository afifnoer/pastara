import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

export default function TrackTicketPage() {
  const navigate = useNavigate();
  const [ticketCode, setTicketCode] = useState('');
  const [secretToken, setSecretToken] = useState('');
  const [needsToken, setNeedsToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ticketCode.trim()) {
      setError('Masukkan kode tiket terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const res = await pastaraService.trackTicket(
        ticketCode.trim(),
        secretToken.trim() || undefined,
      );
      if (res.requiresToken) {
        setNeedsToken(true);
        setLoading(false);
        return;
      }
      const query = secretToken.trim()
        ? `?token=${encodeURIComponent(secretToken.trim().toUpperCase())}`
        : '';
      navigate(`/tiket/${res.report.ticketCode}${query}`);
    } catch (err) {
      setError(
        err instanceof PastaraApiError
          ? err.message
          : 'Laporan tidak ditemukan atau kode rahasia tidak cocok.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-[#F4F7FA]">
      <section className="relative overflow-clip border-b border-[#DCE3EC] bg-white">
        <CilacapTopoPattern className="pointer-events-none absolute inset-0 h-full w-full opacity-55" />
        <div className="relative mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#DCE3EC] bg-[#F4F7FA] px-4 py-1.5 text-[13px] font-bold text-[#077A57]">
            <ShieldCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Cek Perkembangan &amp; Laporan Rahasia</span>
          </div>
          <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#112B44] sm:text-[36px]">
            Lacak Laporan Anda
          </h1>
          <p className="mt-2.5 text-[16px] leading-relaxed text-[#425466]">
            Lihat status pengerjaan, foto bukti perbaikan, dan konfirmasi penyelesaian cukup
            dengan kode tiket.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="space-y-6 rounded-2xl border border-[#DCE3EC] bg-white p-6 shadow-xs sm:p-8">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[15px] font-medium text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <search>
            <form onSubmit={handleTrack} className="space-y-4">
              <div>
                <label
                  htmlFor="track-code"
                  className="mb-1.5 block text-[15px] font-semibold text-[#112B44]"
                >
                  Kode Tiket
                </label>
                <Input
                  id="track-code"
                  name="ticketCode"
                  value={ticketCode}
                  onChange={(e) => {
                    setTicketCode(e.target.value.toUpperCase());
                    setNeedsToken(false);
                  }}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Contoh: PST-PJU20491"
                  className="font-mono uppercase"
                />
              </div>

              {needsToken && (
                <div className="space-y-3 rounded-xl border border-[#0D986E]/35 bg-[#E6F7F1]/70 p-4">
                  <div className="inline-flex items-center gap-2 text-[15px] font-bold text-[#112B44]">
                    <Lock className="h-4 w-4 text-[#077A57]" strokeWidth={1.85} aria-hidden="true" />
                    <span>Laporan ini menggunakan Mode Rahasia</span>
                  </div>
                  <div>
                    <label
                      htmlFor="track-token"
                      className="mb-1.5 block text-[14px] font-medium text-[#425466]"
                    >
                      Masukkan Kode Rahasia
                    </label>
                    <Input
                      id="track-token"
                      name="secretToken"
                      value={secretToken}
                      onChange={(e) => setSecretToken(e.target.value.toUpperCase())}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="TKN-XXXX-XXXX"
                      className="font-mono uppercase"
                      autoFocus
                    />
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={loading}>
                <Search className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>{needsToken ? 'Buka Laporan Rahasia' : 'Lacak Laporan'}</span>
              </Button>
            </form>
          </search>

          <div className="space-y-3 border-t border-[#E8EDF3] pt-5 text-[14px]">
            <div className="font-semibold text-[#425466]">Contoh kode laporan untuk dicoba:</div>
            <div className="flex flex-wrap gap-2">
              {[
                { code: 'PST-PJU20491', label: 'Lampu Jalan (Menunggu Konfirmasi)' },
                { code: 'PST-SD851313', label: 'Jalan Sadabumi (Masuk Anggaran)' },
                {
                  code: 'PST-PRD17943',
                  token: 'TKN-PRW7-9431',
                  label: 'Sekolah Purwodadi (Rahasia)',
                },
              ].map((ex) => (
                <button
                  key={ex.code}
                  type="button"
                  onClick={() => {
                    setTicketCode(ex.code);
                    setSecretToken(ex.token ?? '');
                    setNeedsToken(Boolean(ex.token));
                    setError(null);
                  }}
                  className="min-h-[42px] cursor-pointer rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] px-3.5 py-2 text-[13px] font-medium text-[#112B44] transition-colors hover:border-[#077A57] hover:bg-[#E6F7F1]"
                >
                  <span className="font-mono font-bold">{ex.code}</span> · {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
