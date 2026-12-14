import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { DEMO_ACCOUNTS_INFO } from '@/data/cilacapSeed';
import { resolvePostLoginRoute } from '@/lib/authRedirect';
import { isLiveApiMode } from '@/services/httpClient';
import { resetSimulationData } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

const LIVE_DEV_ACCOUNTS_INFO = [
  { role: 'Warga (Pelapor Uji)', email: 'warga.demo@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Unit · DPUPR', email: 'admin.dpupr@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Unit · Dishub', email: 'admin.dishub@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Unit · DLH', email: 'admin.dlh@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Unit · Disdikbud', email: 'admin.disdikbud@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Kec. Majenang', email: 'admin.kec.majenang@pastara.id', password: 'Pastara2027!' },
  { role: 'Admin Kec. Cilacap Tengah', email: 'admin.kec.cilacap-tengah@pastara.id', password: 'Pastara2027!' },
  { role: 'Petugas · DPUPR', email: 'petugas.dpupr@pastara.id', password: 'Pastara2027!' },
  { role: 'Petugas · Dishub', email: 'petugas.dishub@pastara.id', password: 'Pastara2027!' },
  { role: 'Petugas · DLH', email: 'petugas.dlh@pastara.id', password: 'Pastara2027!' },
  { role: 'Satgas · Kec. Majenang', email: 'petugas.kec.majenang@pastara.id', password: 'Pastara2027!' },
  { role: 'Auditor Inspektorat', email: 'auditor.inspektorat@pastara.id', password: 'Pastara2027!' },
  { role: 'Super Admin', email: 'superadmin@pastara.id', password: 'Pastara2027!' },
];

const loginSchema = z.object({
  email: z.string().email('Masukkan alamat email yang benar.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showAccounts, setShowAccounts] = useState(false);
  const liveMode = isLiveApiMode();
  const showDemoPanel = !liveMode || !import.meta.env.PROD;
  const quickFillAccounts = liveMode ? LIVE_DEV_ACCOUNTS_INFO : DEMO_ACCOUNTS_INFO;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      notify(`Selamat datang, ${user.name}.`, 'success');
      const from = (location.state as { from?: string } | null)?.from;
      navigate(resolvePostLoginRoute(user.role, from), { replace: true });
    } catch (err) {
      setServerError(
        err instanceof PastaraApiError
          ? err.message
          : 'Gagal masuk. Periksa kembali email dan kata sandi Anda.',
      );
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#F4F7FA] px-4 py-10 sm:px-6">
      <CilacapTopoPattern surface="light" className="absolute inset-0 h-full w-full opacity-55" />

      <div className="relative z-10 w-full max-w-[460px] space-y-4">
        <div>
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#DCE3EC] bg-white px-4 text-[14px] font-semibold text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#112B44] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4 text-[#425466]" strokeWidth={2} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="rounded-xl border border-[#DCE3EC] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(17,43,68,0.18)] sm:p-9">
          <div className="mb-7 space-y-2 text-center">
            <div className="flex justify-center">
              <Link to="/" aria-label="Kembali ke Beranda PASTARA" className="inline-flex no-underline">
                <PastaraLogo />
              </Link>
            </div>
            <h1 className="pt-2 font-display text-[26px] font-extrabold tracking-tight text-[#112B44]">
              Masuk ke PASTARA
            </h1>
            <p className="m-0 text-[15px] text-[#425466]">
              Gunakan email dan kata sandi akun Anda untuk melanjutkan.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[15px] font-medium text-[#991B1B]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Alamat Email
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="nama@email.com"
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Kata Sandi
              </label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isSubmitting}>
              Masuk
            </Button>
          </form>

          <p className="mt-6 mb-0 border-t border-[#DCE3EC] pt-5 text-center text-[15px] text-[#425466]">
            Belum punya akun warga?{' '}
            <Link to="/daftar" className="font-bold text-[#077A57] no-underline hover:underline">
              Daftar Sekarang
            </Link>
          </p>
        </div>

        {showDemoPanel && (
          <div className="rounded-xl border border-[#DCE3EC] bg-white p-4 shadow-[0_12px_30px_-20px_rgba(17,43,68,0.16)]">
            <button
              type="button"
              onClick={() => setShowAccounts((v) => !v)}
              aria-expanded={showAccounts}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between border-0 bg-transparent px-1 text-left text-[14px] font-semibold text-[#112B44] transition-colors hover:text-[#077A57]"
            >
              <span>{liveMode ? 'Daftar akun seed pengembangan per peran' : 'Daftar akun uji coba per peran'}</span>
              {showAccounts ? (
                <ChevronUp className="h-4 w-4 text-[#425466]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#425466]" aria-hidden="true" />
              )}
            </button>

            {showAccounts && (
              <div className="mt-3 space-y-2 border-t border-[#DCE3EC] pt-3">
                <p className="m-0 text-[13px] text-[#425466]">
                  Klik tombol Isi untuk memasukkan email dan kata sandi ke kolom di atas, lalu tekan
                  tombol Masuk.
                </p>
                <div className="divide-y divide-[#DCE3EC] rounded-lg border border-[#DCE3EC]">
                  {quickFillAccounts.map((acc) => (
                    <div key={acc.email} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[#112B44]">{acc.role}</div>
                        <div className="truncate font-mono text-[12px] text-[#425466]">{acc.email}</div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setValue('email', acc.email, { shouldValidate: true });
                          setValue('password', acc.password, { shouldValidate: true });
                          setServerError(null);
                        }}
                      >
                        Isi
                      </Button>
                    </div>
                  ))}
                </div>
                {!liveMode && (
                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        resetSimulationData();
                        notify('Data simulasi Cilacap telah dikembalikan ke kondisi awal.', 'info');
                      }}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reset Data Simulasi</span>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
