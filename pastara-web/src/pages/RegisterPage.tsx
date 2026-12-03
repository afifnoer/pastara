import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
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
      .min(8, 'Kata sandi minimal 8 karakter.')
      .max(72, 'Kata sandi maksimal 72 karakter.')
      .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Kata sandi wajib mengandung huruf dan angka.'),
    passwordConfirmation: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Konfirmasi kata sandi tidak cocok.',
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
    <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center bg-[#F4F7FA] px-4 py-12">
      <div className="daylight-card w-full max-w-md overflow-clip rounded-2xl bg-white">
        <div className="h-1.5 w-full bg-[#112B44]">
          <div className="h-full w-32 bg-[#0D986E]" />
        </div>

        <div className="p-7 sm:p-9 space-y-5">
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <PastaraLogo />
            </div>
            <h1 className="pt-2 font-display text-2xl font-extrabold tracking-tight text-[#112B44]">
              Daftar Akun Warga
            </h1>
            <p className="text-[15px] text-[#425466]">
              Buat akun untuk melapor dan memantau hasil perbaikan di sekitar Anda.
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
              <label htmlFor="reg-name" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Nama Lengkap
              </label>
              <Input id="reg-name" autoComplete="name" placeholder="Nama sesuai KTP" {...register('name')} />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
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
              <label htmlFor="reg-phone" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Nomor HP <span className="font-normal text-[#64748B]">(opsional)</span>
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
              <label htmlFor="reg-pass" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Kata Sandi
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
              <label htmlFor="reg-confirm" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Ulangi Kata Sandi
              </label>
              <PasswordInput
                id="reg-confirm"
                autoComplete="new-password"
                placeholder="Ketik ulang kata sandi"
                {...register('passwordConfirmation')}
              />
              <FieldError message={errors.passwordConfirmation?.message} />
            </div>

            <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={isSubmitting}>
              Buat Akun Warga
            </Button>
          </form>

          <p className="text-center text-[15px] text-[#425466]">
            Sudah punya akun?{' '}
            <Link to="/masuk" className="font-bold text-[#077A57] hover:underline">
              Masuk
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
