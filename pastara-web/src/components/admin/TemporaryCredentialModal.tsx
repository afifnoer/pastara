import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Copy, KeyRound, Mail } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/ModalDialog';

export interface TemporaryCredentialPayload {
  mode: 'reset' | 'create';
  userName: string;
  userEmail: string;
  roleLabel: string;
  unitName?: string | null;
  tempPassword: string;
}

export interface TemporaryCredentialContentProps {
  credential: TemporaryCredentialPayload;
  onClose: () => void;
  onCopied?: (field: 'email' | 'password') => void;
  onCopyError?: () => void;
}

function getCredentialModalMeta(mode: TemporaryCredentialPayload['mode']): {
  title: string;
  description: string;
} {
  if (mode === 'create') {
    return {
      title: 'Akun Baru Berhasil Dibuat',
      description:
        'Salin kredensial sementara di bawah ini dan serahkan langsung kepada pemilik akun.',
    };
  }

  return {
    title: 'Kata Sandi Sementara Siap Digunakan',
    description:
      'Kata sandi lama telah diganti. Segera salin dan serahkan kata sandi baru ini kepada pemilik akun.',
  };
}

export function TemporaryCredentialContent({
  credential,
  onClose,
  onCopied,
  onCopyError,
}: TemporaryCredentialContentProps) {
  const [copiedField, setCopiedField] = useState<'email' | 'password' | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopiedField(null);
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, [credential.userEmail, credential.tempPassword]);

  const handleCopy = async (field: 'email' | 'password', value: string) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API tidak tersedia');
      }
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      onCopied?.(field);

      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      onCopyError?.();
    }
  };

  const hasUnit = Boolean(credential.unitName && credential.unitName !== 'Tanpa unit');

  return (
    <div className="space-y-4">
      {/* Identitas Akun Target */}
      <div className="flex items-start gap-3 rounded-xl border border-[#DCE3EC] bg-[#FAFBFD] px-4 py-3.5">
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#065F46]"
          aria-hidden="true"
        >
          <CheckCircle2 className="h-5 w-5" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[14.5px] font-bold text-[#112B44]">
              {credential.userName}
            </span>
            <span className="inline-flex items-center rounded-md border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#334155]">
              {credential.roleLabel}
            </span>
          </div>
          {hasUnit && (
            <p className="mt-0.5 mb-0 text-[12.5px] text-[#64748B]">{credential.unitName}</p>
          )}
        </div>
      </div>

      {/* Baris Kredensial */}
      <div className="space-y-3">
        {/* Email Akun */}
        <div className="rounded-xl border border-[#DCE3EC] bg-white px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <Mail className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>Email Akun</span>
              </div>
              <div className="mt-1 break-all font-mono text-[14px] font-semibold text-[#112B44] select-all">
                {credential.userEmail}
              </div>
            </div>
            <Button
              size="xs"
              variant="secondary"
              aria-label="Salin email akun"
              onClick={() => void handleCopy('email', credential.userEmail)}
              className="shrink-0"
            >
              {copiedField === 'email' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.25} aria-hidden="true" />
                  <span className="text-[#065F46]">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                  <span>Salin</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Kata Sandi Sementara (Fokus Utama) */}
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/70 px-4 py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#065F46]">
                <KeyRound className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Kata Sandi Sementara</span>
              </div>
              <code
                data-testid="temporary-password-value"
                className="mt-1.5 block break-all font-mono text-[20px] font-bold tracking-[0.12em] text-[#112B44] select-all sm:text-[22px]"
              >
                {credential.tempPassword}
              </code>
            </div>
            <Button
              size="sm"
              variant="emerald"
              aria-label="Salin kata sandi sementara"
              onClick={() => void handleCopy('password', credential.tempPassword)}
              className="w-full shrink-0 sm:w-auto"
            >
              {copiedField === 'password' ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                  <span>Salin Sandi</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Peringatan Sekali Lihat */}
      <Alert variant="warning" compact>
        {credential.mode === 'reset'
          ? 'Kata sandi ini hanya ditampilkan satu kali dan seluruh sesi aktif akun ini telah dicabut. Pastikan Anda sudah menyalinnya sebelum menutup jendela ini.'
          : 'Kata sandi sementara ini hanya ditampilkan satu kali. Pastikan Anda sudah menyalinnya dan anjurkan pengguna mengganti sandi setelah login pertama.'}
      </Alert>

      {/* Status Aksesibilitas Salin */}
      <span className="sr-only" aria-live="polite">
        {copiedField === 'email'
          ? 'Email akun berhasil disalin.'
          : copiedField === 'password'
            ? 'Kata sandi sementara berhasil disalin.'
            : ''}
      </span>

      {/* Footer Aksi */}
      <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
        <Button variant="primary" onClick={onClose} className="w-full sm:w-auto">
          Saya Sudah Salin, Tutup
        </Button>
      </div>
    </div>
  );
}

export interface TemporaryCredentialModalProps {
  credential: TemporaryCredentialPayload | null;
  onClose: () => void;
  onCopied?: (field: 'email' | 'password') => void;
  onCopyError?: () => void;
}

export function TemporaryCredentialModal({
  credential,
  onClose,
  onCopied,
  onCopyError,
}: TemporaryCredentialModalProps) {
  const meta = getCredentialModalMeta(credential?.mode ?? 'create');

  return (
    <ModalDialog
      open={Boolean(credential)}
      onClose={onClose}
      title={meta.title}
      description={meta.description}
      allowLightDismiss={false}
      className="w-[min(92vw,520px)]"
    >
      {credential && (
        <TemporaryCredentialContent
          credential={credential}
          onClose={onClose}
          onCopied={onCopied}
          onCopyError={onCopyError}
        />
      )}
    </ModalDialog>
  );
}
