import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { DualTrackMotif } from '@/components/brand/DualTrackMotif';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { PastaraApiError } from '@/types/pastara';

const registerSchema = z
  .object({
    name: z.string().min(3, 'Nama lengkap minimal 3 karakter.').max(100, 'Maksimal 100 karakter.'),
    email: z.string().email('Format email tidak valid.'),
    phone: z
      .string()
      .optional()
      .refine(
        (v) => !v || /^(?:\+62|62|0)8\d{8,12}$/.test(v.replace(/[\s-]/g, '')),
        'Gunakan nomor HP Indonesia (contoh: 0812xxxxxxxx).',
      ),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter.')
      .max(72, 'Password maksimal 72 karakter.')
      .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Password wajib mengandung huruf dan angka.'),
    passwordConfirmation: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Konfirmasi password tidak cocok.',
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      notify('Pendaftaran berhasil. Anda telah masuk sebagai Warga.', 'success');
      navigate('/warga', { replace: true });
    } catch (err) {
      setServerError(err instanceof PastaraApiError ? err.message : 'Pendaftaran gagal.');
    }
  };

  return (
    <div className="grid min-h-[calc(100dvh-64px)] grid-cols-1 lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-clip border-r border-[#DDE5EE] bg-[#F4F7FA] p-10 lg:col-span-5 lg:flex xl:p-14">
        <div className="absolute inset-y-0 left-0 w-1.5 bg-[#112B44]">
          <div className="h-32 w-full bg-[#0D986E]" />
        </div>
        <CilacapTopoPattern className="absolute inset-0 h-full w-full opacity-90" />
        <DualTrackMotif variant="light" className="absolute -right-12 -bottom-12 h-64 w-64" />
        <div className="relative space-y-5">
          <PastaraLogo />
          <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#112B44] xl:text-4xl">
            Suara Warga yang Terjaga Hingga Benar-Benar Tuntas.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-[#425466]">
            Dengan akun warga PASTARA, Anda dapat melaporkan masalah geospasial, mendukung laporan
            lingkungan sekitar, dan memverifikasi hasil foto perbaikan sebelum tiket ditutup.
          </p>
        </div>
        <div className="relative flex items-center gap-2.5 rounded-xl bg-[#112B44] px-4 py-3.5 text-sm font-medium text-[#D6E4F0]">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#34D399]" strokeWidth={1.75} />
          <span>Nomor HP dan data pribadi Anda otomatis disensor dari publik.</span>
        </div>
      </div>

      <div className="flex flex-col justify-center bg-white px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md space-y-5">
          <div className="space-y-1.5">
            <div className="mb-3 lg:hidden">
              <PastaraLogo />
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#112B44] sm:text-3xl">
              Daftar Akun Warga
            </h1>
            <p className="text-sm text-[#425466]">
              Buat akun resmi untuk melapor, mendukung laporan warga lain, dan memverifikasi hasil
              perbaikan.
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
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Nama Lengkap
              </label>
              <Input id="reg-name" autoComplete="name" placeholder="Nama sesuai KTP" {...register('name')} />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Email
              </label>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nama@email.com"
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Nomor HP{' '}
                <span className="font-normal text-[#64748B]">(opsional, tidak tampil di publik)</span>
              </label>
              <Input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="0812xxxxxxxx"
                {...register('phone')}
              />
              <FieldError message={errors.phone?.message} />
            </div>

            <div>
              <label htmlFor="reg-pass" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Password
              </label>
              <PasswordInput
                id="reg-pass"
                autoComplete="new-password"
                placeholder="Minimal 8 karakter (huruf & angka)"
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Konfirmasi Password
              </label>
              <PasswordInput
                id="reg-confirm"
                autoComplete="new-password"
                placeholder="Ulangi password"
                {...register('passwordConfirmation')}
              />
              <FieldError message={errors.passwordConfirmation?.message} />
            </div>

            <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={isSubmitting}>
              Buat Akun Warga
            </Button>
          </form>

          <p className="text-center text-sm text-[#425466]">
            Sudah memiliki akun?{' '}
            <Link to="/masuk" className="font-bold text-[#077A57] hover:underline">
              Masuk
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
