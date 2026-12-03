import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { DEMO_ACCOUNTS_INFO } from '@/data/cilacapSeed';
import { resetSimulationData } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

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
      navigate(from ?? getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      setServerError(
        err instanceof PastaraApiError
          ? err.message
          : 'Gagal masuk. Periksa kembali email dan kata sandi Anda.',
      );
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F4F7FA] px-4 py-10 sm:px-6">
      <div className="w-full max-w-[460px] space-y-5">
        <div className="rounded-xl border border-[#DCE3EC] bg-white p-6 shadow-md sm:p-9">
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

        <div className="rounded-xl border border-[#DCE3EC] bg-white p-4">
          <button
            type="button"
            onClick={() => setShowAccounts((v) => !v)}
            aria-expanded={showAccounts}
            className="flex min-h-[44px] w-full items-center justify-between border-0 bg-transparent px-1 text-left text-[14px] font-semibold text-[#112B44]"
          >
            <span>Daftar akun uji coba per peran</span>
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
                {DEMO_ACCOUNTS_INFO.map((acc) => (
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
            </div>
          )}
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-[#425466] no-underline hover:text-[#112B44] hover:underline"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
