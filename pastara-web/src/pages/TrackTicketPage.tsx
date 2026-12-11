import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isLiveApiMode, shouldShowDemoAccounts } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

const MOCK_TRACK_EXAMPLES: Array<{ code: string; token?: string; label: string }> = [
  { code: 'PST-PJU20491', label: 'Lampu Jalan (Menunggu Konfirmasi)' },
  { code: 'PST-SD851313', label: 'Jalan Sadabumi (Masuk Anggaran)' },
  {
    code: 'PST-PRD17943',
    token: 'TKN-PRW7-9431',
    label: 'Sekolah Purwodadi (Rahasia)',
  },
];

const LIVE_DEV_TRACK_EXAMPLES: Array<{ code: string; token?: string; label: string }> = [
  { code: 'PST-ESCROW01', label: 'Lampu PJU (Menunggu Konfirmasi)' },
  { code: 'PST-SADA2027', label: 'Jalan Sadabumi (Masuk Anggaran)' },
  {
    code: 'PST-PURW2027',
    token: 'TKN-DEMO-2027',
    label: 'Sekolah Purwodadi (Rahasia)',
  },
];

export default function TrackTicketPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [ticketCode, setTicketCode] = useState(
    () => (searchParams.get('code') ?? '').trim().toUpperCase(),
  );
  const [secretToken, setSecretToken] = useState('');
  const [needsToken, setNeedsToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const liveMode = isLiveApiMode();
  const showExamples = !liveMode || shouldShowDemoAccounts();
  const trackExamples = liveMode ? LIVE_DEV_TRACK_EXAMPLES : MOCK_TRACK_EXAMPLES;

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
      <section className="border-b border-[#DCE3EC] bg-white">
        <div className="mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
          <h1 className="fluid-section-title m-0 font-display font-extrabold text-[#112B44]">
            Lacak Laporan Anda
          </h1>
          <p className="mt-2.5 mb-0 text-[16px] leading-relaxed text-[#425466]">
            Lihat perkembangan penanganan, foto bukti perbaikan, dan lakukan konfirmasi penyelesaian
            menggunakan kode tiket.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="space-y-6 rounded-xl border border-[#DCE3EC] bg-white p-6 shadow-xs sm:p-8">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[15px] font-medium text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div role="search" aria-label="Pencarian kode tiket">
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
                  placeholder={liveMode ? 'Contoh: PST-ESCROW01' : 'Contoh: PST-PJU20491'}
                  className="font-mono uppercase"
                />
              </div>

              {needsToken && (
                <div className="space-y-3 rounded-lg border border-[#077A57]/35 bg-[#ECFDF5] p-4">
                  <div className="inline-flex items-center gap-2 text-[15px] font-bold text-[#065F46]">
                    <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Laporan ini menggunakan Mode Rahasia</span>
                  </div>
                  <div>
                    <label
                      htmlFor="track-token"
                      className="mb-1.5 block text-[14px] font-semibold text-[#112B44]"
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
          </div>

          {showExamples && (
            <div className="space-y-3 border-t border-[#DCE3EC] pt-5 text-[14px]">
              <div className="font-semibold text-[#425466]">Contoh kode laporan untuk dicoba:</div>
              <div className="flex flex-wrap gap-2">
                {trackExamples.map((ex) => (
                  <button
                    key={ex.code}
                    type="button"
                    onClick={() => {
                      setTicketCode(ex.code);
                      setSecretToken(ex.token ?? '');
                      setNeedsToken(Boolean(ex.token));
                      setError(null);
                    }}
                    className="min-h-[44px] rounded-lg border border-[#7B8FA6] bg-white px-3.5 py-2 text-[13px] font-medium text-[#112B44] transition-colors hover:border-[#077A57] hover:bg-[#ECFDF5]"
                  >
                    <span className="font-mono font-bold">{ex.code}</span>: {ex.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
