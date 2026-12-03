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
      navigate(from || getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      setServerError(err instanceof PastaraApiError ? err.message : 'Email atau kata sandi salah.');
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center bg-[#F4F7FA] px-4 py-12">
      <div className="daylight-card w-full max-w-md overflow-clip rounded-2xl bg-white">
        <div className="h-1.5 w-full bg-[#112B44]">
          <div className="h-full w-32 bg-[#0D986E]" />
        </div>

        <div className="p-7 sm:p-9 space-y-6">
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <PastaraLogo />
            </div>
            <h1 className="pt-2 font-display text-2xl font-extrabold tracking-tight text-[#112B44]">
              Masuk ke PASTARA
            </h1>
            <p className="text-[15px] text-[#425466] leading-relaxed">
              Masuk dengan akun Anda untuk membuat laporan atau memantau penanganannya.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-[15px] font-semibold text-[#112B44]"
              >
                Email
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nama@contoh.id"
                aria-invalid={errors.email ? 'true' : undefined}
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-[15px] font-semibold text-[#112B44]"
              >
                Kata Sandi
              </label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                aria-invalid={errors.password ? 'true' : undefined}
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={isSubmitting}>
              Masuk
            </Button>
          </form>

          <p className="text-center text-[15px] text-[#425466]">
            Belum punya akun warga?{' '}
            <Link to="/daftar" className="font-bold text-[#077A57] hover:underline">
              Daftar di sini
            </Link>
          </p>

          {/* Official seeded credentials guide (NO 1-Click bypass per OS-13 & SR-022) */}
          <div className="border-t border-[#DDE5EE] pt-4">
            <button
              type="button"
              onClick={() => setShowAccounts((v) => !v)}
              aria-expanded={showAccounts}
              className="flex min-h-[44px] w-full items-center justify-between text-left text-sm font-semibold text-[#425466] hover:text-[#112B44] cursor-pointer bg-transparent border-0 p-0"
            >
              <span>Daftar akun uji coba per peran</span>
              {showAccounts ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showAccounts && (
              <div className="mt-2.5 space-y-2.5">
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Klik akun untuk mengisi formulir, lalu tekan tombol Masuk. Kata sandi semua akun uji:{' '}
                  <code className="font-mono font-bold text-[#112B44]">Pastara2027</code>
                </p>
                <div className="stable-scroll max-h-56 divide-y divide-[#DDE5EE] rounded-xl border border-[#DDE5EE]">
                  {DEMO_ACCOUNTS_INFO.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setValue('email', acc.email, { shouldValidate: true });
                        setValue('password', acc.password, { shouldValidate: true });
                      }}
                      className="flex min-h-[48px] w-full items-center justify-between gap-2 bg-white px-3.5 py-2 text-left hover:bg-[#F4F7FA] cursor-pointer border-0"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#112B44]">{acc.role}</div>
                        <div className="truncate font-mono text-xs text-[#64748B]">{acc.email}</div>
                      </div>
                      <span className="shrink-0 rounded-md bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#077A57]">
                        Isi
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetSimulationData();
                    notify('Data simulasi dikembalikan ke kondisi awal.', 'info');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#112B44] cursor-pointer bg-transparent border-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Atur ulang data simulasi
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
