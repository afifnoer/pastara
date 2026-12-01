import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ChevronDown, ChevronUp, RotateCcw, ShieldCheck } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { DualTrackMotif } from '@/components/brand/DualTrackMotif';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { DEMO_ACCOUNTS_INFO } from '@/data/cilacapSeed';
import { resetSimulationData } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

const loginSchema = z.object({
  email: z.string().email('Masukkan alamat email yang valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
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
      setServerError(err instanceof PastaraApiError ? err.message : 'Email atau password salah.');
    }
  };

  return (
    <div className="grid min-h-[calc(100dvh-64px)] grid-cols-1 lg:grid-cols-12">
      {/* Left Crisp Cool-Mist Architectural Panel with Navy-Emerald Dual-Track Brand Accent */}
      <div className="relative hidden flex-col justify-between overflow-clip border-r border-[#DDE5EE] bg-[#F4F7FA] p-10 lg:col-span-5 lg:flex xl:p-14">
        <div className="absolute inset-y-0 left-0 w-1.5 bg-[#112B44]">
          <div className="h-32 w-full bg-[#0D986E]" />
        </div>
        <CilacapTopoPattern className="absolute inset-0 h-full w-full opacity-90" />
        <DualTrackMotif variant="light" className="absolute -right-12 -bottom-12 h-64 w-64" />

        <div className="relative space-y-6">
          <PastaraLogo />
          <div className="space-y-3">
            <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#112B44] xl:text-4xl">
              Satu Gerbang Resmi untuk Warga, OPD, dan Auditor.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-[#425466]">
              Setiap peran bekerja pada kewenangan yang terukur tanpa jalan pintas: pelapor memegang
              hak konfirmasi penutupan, petugas mengunggah bukti ber-geotag, dan Inspektorat
              memutus sengketa secara objektif.
            </p>
          </div>

          <div className="relative max-w-sm overflow-clip rounded-2xl bg-[#112B44] p-4.5 text-white shadow-md">
            <div className="absolute inset-x-0 top-0 h-1 bg-[#0D986E]" aria-hidden="true" />
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#34D399]">
              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
              <span>Escrow Citizen Sign-Off Aktif</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D6E4F0]">
              Seluruh 52 tiket simulasi di 24 kecamatan Cilacap menerapkan pemisahan jujur Tuntas
              Fisik vs Terjadwal APBD.
            </p>
          </div>
        </div>

        <ul className="relative space-y-2.5 border-t border-[#DDE5EE] pt-6 text-sm text-[#425466]">
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#077A57]" strokeWidth={2} />
            <span>Validasi geotag Haversine otomatis pada bukti foto</span>
          </li>
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#077A57]" strokeWidth={2} />
            <span>Perlindungan identitas pelapor pada Mode Rahasia</span>
          </li>
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#077A57]" strokeWidth={2} />
            <span>Jejak audit permanen lintas seluruh unit kerja</span>
          </li>
        </ul>
      </div>

      {/* Right Clean White Login Surface */}
      <div className="flex flex-col justify-center bg-white px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <div className="mb-3 lg:hidden">
              <PastaraLogo />
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#112B44] sm:text-3xl">
              Masuk ke PASTARA
            </h1>
            <p className="text-sm text-[#425466] leading-relaxed">
              Gunakan akun terdaftar Anda untuk melapor, memantau dukungan, atau mengelola tindak
              lanjut unit kerja.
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
                className="mb-1.5 block text-sm font-semibold text-[#112B44]"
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
                className="mb-1.5 block text-sm font-semibold text-[#112B44]"
              >
                Password
              </label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Masukkan password"
                aria-invalid={errors.password ? 'true' : undefined}
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={isSubmitting}>
              Masuk
            </Button>
          </form>

          <p className="text-center text-sm text-[#425466]">
            Belum punya akun warga?{' '}
            <Link to="/daftar" className="font-bold text-[#077A57] hover:underline">
              Daftar di sini
            </Link>
          </p>

          {/* Official seeded credentials guide (NO bypass/switcher per OS-13 & SR-022) */}
          <div className="border-t border-[#DDE5EE] pt-4">
            <button
              type="button"
              onClick={() => setShowAccounts((v) => !v)}
              aria-expanded={showAccounts}
              className="flex min-h-[44px] w-full items-center justify-between text-left text-sm font-semibold text-[#425466] hover:text-[#112B44] cursor-pointer bg-transparent border-0 p-0"
            >
              <span>Daftar akun uji simulasi Cilacap</span>
              {showAccounts ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showAccounts && (
              <div className="mt-2.5 space-y-2.5">
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Klik baris akun untuk mengisi formulir, lalu tekan tombol Masuk secara resmi.
                  Password seluruh akun uji:{' '}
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
                    notify('Data simulasi Cilacap telah dikembalikan ke kondisi awal.', 'info');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#112B44] cursor-pointer bg-transparent border-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Reset data simulasi lokal
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
