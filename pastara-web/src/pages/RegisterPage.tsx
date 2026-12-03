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
    name: z.string().min(3, 'Nama lengkap minimal 3 karakter.'),
    email: z.string().email('Masukkan alamat email yang benar.'),
    phone: z.string().optional(),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter.')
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
      });
      notify('Akun warga berhasil dibuat.', 'success');
      navigate('/warga', { replace: true });
    } catch (err) {
      setServerError(err instanceof PastaraApiError ? err.message : 'Pendaftaran gagal.');
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F4F7FA] px-4 py-10 sm:px-6">
      <div className="w-full max-w-[480px] space-y-4">
        <div className="rounded-xl border border-[#DCE3EC] bg-white p-6 shadow-md sm:p-9">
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
