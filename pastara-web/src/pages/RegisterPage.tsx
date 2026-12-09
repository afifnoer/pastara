import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { PastaraApiError } from '@/types/pastara';

const ID_PHONE_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{7,11}$/;

const registerSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(100, 'Maksimal 100 karakter.'),
    email: z.string().trim().email('Masukkan alamat email yang benar.'),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || ID_PHONE_REGEX.test(v), {
        message: 'Format nomor HP Indonesia tidak valid (contoh: 081234567890 atau +6281234567890).',
      }),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter.')
      .max(72, 'Kata sandi maksimal 72 karakter.')
      .regex(/[A-Za-z]/, 'Harus memuat huruf.')
      .regex(/[0-9]/, 'Harus memuat angka.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi tidak cocok.',
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        passwordConfirmation: values.confirmPassword,
      });
      notify('Akun warga berhasil dibuat.', 'success');
      navigate('/warga', { replace: true });
    } catch (err) {
      if (err instanceof PastaraApiError) {
        if (err.fields) {
          if (err.fields.name) setError('name', { message: err.fields.name });
          if (err.fields.email) setError('email', { message: err.fields.email });
          if (err.fields.phone) setError('phone', { message: err.fields.phone });
          if (err.fields.password) setError('password', { message: err.fields.password });
        }
        setServerError(err.message);
      } else {
        setServerError('Pendaftaran gagal.');
      }
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#F4F7FA] px-4 py-10 sm:px-6">
      <CilacapTopoPattern surface="light" className="absolute inset-0 h-full w-full opacity-55" />

      <div className="relative z-10 w-full max-w-[480px] space-y-4">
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
              Daftar Akun Warga
            </h1>
            <p className="m-0 text-[15px] text-[#425466]">
              Buat akun untuk mengirim laporan dan memantau penanganannya.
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

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Nama Lengkap
              </label>
              <Input id="reg-name" autoComplete="name" placeholder="Nama lengkap Anda" {...register('name')} />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Alamat Email
              </label>
              <Input id="reg-email" type="email" autoComplete="email" placeholder="nama@email.com" {...register('email')} />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Nomor Telepon <span className="font-normal text-[#5B687A]">(opsional)</span>
              </label>
              <Input id="reg-phone" type="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" {...register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>

            <div>
              <label htmlFor="reg-pass" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Kata Sandi
              </label>
              <PasswordInput
                id="reg-pass"
                autoComplete="new-password"
                placeholder="Minimal 8 karakter (huruf dan angka)"
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <div>
              <label htmlFor="reg-pass2" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Ulangi Kata Sandi
              </label>
              <PasswordInput
                id="reg-pass2"
                autoComplete="new-password"
                placeholder="Ketik ulang kata sandi"
                {...register('confirmPassword')}
              />
              <FieldError message={errors.confirmPassword?.message} />
            </div>

            <Button type="submit" variant="emerald" size="lg" className="mt-2 w-full" isLoading={isSubmitting}>
              Buat Akun Warga
            </Button>
          </form>

          <p className="mt-6 mb-0 border-t border-[#DCE3EC] pt-5 text-center text-[15px] text-[#425466]">
            Sudah punya akun?{' '}
            <Link to="/masuk" className="font-bold text-[#112B44] no-underline hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
