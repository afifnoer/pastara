import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { maskPhoneNumber } from '@/lib/piiSanitizer';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

const profileSchema = z.object({
  name: z.string().min(3, 'Minimal 3 karakter.').max(100),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Password lama wajib diisi.'),
    newPassword: z
      .string()
      .min(8, 'Minimal 8 karakter.')
      .max(72)
      .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Wajib mengandung huruf dan angka.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password baru tidak cocok.',
  });

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();
  const [passError, setPassError] = useState<string | null>(null);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });

  const passForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
  });

  if (!user) return null;

  const onSaveProfile = async (values: z.infer<typeof profileSchema>) => {
    await pastaraService.updateProfile(values);
    await refreshUser();
    notify('Profil berhasil diperbarui.', 'success');
  };

  const onChangePassword = async (values: z.infer<typeof passwordSchema>) => {
    setPassError(null);
    try {
      await pastaraService.changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
      });
      passForm.reset();
      notify('Password berhasil diperbarui.', 'success');
    } catch (err) {
      setPassError(err instanceof PastaraApiError ? err.message : 'Gagal mengganti password.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-[#DDE5EE] bg-white p-6 sm:p-8 space-y-8">
        <div className="border-b border-[#DDE5EE] pb-5">
          <h1 className="font-display text-2xl font-extrabold text-[#112B44]">
            Profil &amp; Keamanan Akun
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Email (<span className="font-mono font-semibold text-[#112B44]">{user.email}</span>)
            dan peran akun tidak dapat diubah sendiri. Nomor tersamar:{' '}
            <span className="font-mono">{maskPhoneNumber(user.phone)}</span>.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#112B44]">Data Pribadi</h2>
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                  Nama Lengkap
                </label>
                <Input id="prof-name" autoComplete="name" {...profileForm.register('name')} />
                <FieldError message={profileForm.formState.errors.name?.message} />
              </div>
              <div>
                <label htmlFor="prof-phone" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                  Nomor HP
                </label>
                <Input id="prof-phone" type="tel" autoComplete="tel" {...profileForm.register('phone')} />
              </div>
            </div>
            <Button type="submit" variant="primary" isLoading={profileForm.formState.isSubmitting}>
              Simpan Perubahan
            </Button>
          </form>
        </section>

        <section className="space-y-4 border-t border-[#DDE5EE] pt-6">
          <h2 className="font-display text-base font-bold text-[#112B44]">Ganti Password</h2>
          {passError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
            >
              {passError}
            </div>
          )}
          <form onSubmit={passForm.handleSubmit(onChangePassword)} className="space-y-4 max-w-md">
            <div>
              <label htmlFor="old-pass" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Password Lama
              </label>
              <PasswordInput id="old-pass" autoComplete="current-password" {...passForm.register('oldPassword')} />
              <FieldError message={passForm.formState.errors.oldPassword?.message} />
            </div>
            <div>
              <label htmlFor="new-pass" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Password Baru
              </label>
              <PasswordInput id="new-pass" autoComplete="new-password" {...passForm.register('newPassword')} />
              <FieldError message={passForm.formState.errors.newPassword?.message} />
            </div>
            <div>
              <label htmlFor="confirm-pass" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Konfirmasi Password Baru
              </label>
              <PasswordInput id="confirm-pass" autoComplete="new-password" {...passForm.register('confirmPassword')} />
              <FieldError message={passForm.formState.errors.confirmPassword?.message} />
            </div>
            <Button type="submit" variant="outline" isLoading={passForm.formState.isSubmitting}>
              Perbarui Password
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
