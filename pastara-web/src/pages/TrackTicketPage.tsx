import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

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
          : 'Tiket tidak ditemukan atau token tidak valid.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F4F7FA]">
      <section className="relative overflow-clip border-b border-[#DDE5EE] bg-white">
        <CilacapTopoPattern className="absolute inset-0 h-full w-full opacity-75" />
        <div className="relative mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#DDE5EE] bg-[#F4F7FA] px-3.5 py-1 font-mono text-xs font-bold text-[#077A57]">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Pelacakan Terbuka &amp; Akses Mode Rahasia Ber-Token</span>
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#112B44] sm:text-4xl">
            Lacak Status Tiket Laporan
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#425466] sm:text-base">
            Pantau jejak audit, bukti foto perbaikan, hingga melakukan konfirmasi penyelesaian
            langsung menggunakan kode tiket Anda.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="daylight-card rounded-2xl p-6 sm:p-8 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <search>
            <form onSubmit={handleTrack} className="space-y-4">
              <div>
                <label
                  htmlFor="track-code"
                  className="mb-1.5 block text-sm font-semibold text-[#112B44]"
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
                <div className="rounded-xl border border-[#0D986E]/30 bg-[#ECFDF5]/60 p-4 space-y-3">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-[#112B44]">
                    <Lock className="h-4 w-4 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Tiket ini dilindungi Mode Rahasia</span>
                  </div>
                  <div>
                    <label
                      htmlFor="track-token"
                      className="mb-1.5 block text-sm font-medium text-[#425466]"
                    >
                      Masukkan Token Rahasia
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
                <span>{needsToken ? 'Verifikasi Token & Buka Tiket' : 'Lacak Tiket'}</span>
              </Button>
            </form>
          </search>

          <div className="border-t border-[#DDE5EE] pt-5 space-y-2.5 text-sm">
            <div className="font-semibold text-[#425466]">Contoh kode simulasi Cilacap:</div>
            <div className="flex flex-wrap gap-2">
              {[
                { code: 'PST-PJU20491', label: 'Lampu PJU (Escrow)' },
                { code: 'PST-SD851313', label: 'Jalan Sadabumi (APBD)' },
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
                  className="min-h-[40px] rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3 py-1.5 text-xs font-medium text-[#112B44] hover:border-[#0D986E] hover:bg-[#ECFDF5] cursor-pointer transition-colors"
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
