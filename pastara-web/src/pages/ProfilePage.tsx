import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { WorkspaceShell, type WorkspaceNavItem } from '@/components/layout/WorkspaceShell';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { getUserInitials } from '@/lib/userInitials';
import { cn } from '@/lib/cn';
import { maskCitizenName, maskPhoneNumber } from '@/lib/piiSanitizer';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type User } from '@/types/pastara';

type ProfileTab = 'personal' | 'security' | 'privacy';
type ProfileNavId = ProfileTab | 'dashboard';

const TAB_HEADER_META: Record<ProfileTab, { title: string; subtitle: string }> = {
  personal: {
    title: 'Profil & Data Pribadi',
    subtitle: 'Perbarui foto profil, nama lengkap, dan nomor telepon aktif akun PASTARA Anda.',
  },
  security: {
    title: 'Keamanan & Kata Sandi',
    subtitle: 'Kelola kata sandi dan pantau sesi login aktif pada peramban ini.',
  },
  privacy: {
    title: 'Privasi & Hak Akses',
    subtitle: 'Transparansi penyamaran data pribadi di ruang publik serta batas kewenangan peran akun Anda.',
  },
};

const ROLE_META: Record<
  User['role'],
  { label: string; unitFallback: string; permissions: Array<{ text: string; allowed: boolean }> }
> = {
  WARGA: {
    label: 'Warga Pelapor',
    unitFallback: 'Masyarakat Kabupaten Cilacap',
    permissions: [
      { text: 'Mengirim laporan pengaduan publik maupun laporan bersifat rahasia', allowed: true },
      { text: 'Menyetujui hasil perbaikan atau mengajukan sanggahan dalam 72 jam', allowed: true },
      { text: 'Memantau dan mendukung laporan publik lain di sekitar wilayah Anda', allowed: true },
      { text: 'Mengubah status penugasan dinas atau data master sistem', allowed: false },
    ],
  },
  ADMIN_UNIT: {
    label: 'Admin Unit Dinas',
    unitFallback: 'Unit Kerja Dinas',
    permissions: [
      { text: 'Memverifikasi laporan masuk dan menugaskan petugas lapangan', allowed: true },
      { text: 'Menjadwalkan perbaikan skala besar ke rencana anggaran (APBD)', allowed: true },
      { text: 'Mengalihkan laporan salah sasaran ke dinas berwenang', allowed: true },
      { text: 'Menutup laporan warga secara sepihak tanpa konfirmasi warga', allowed: false },
    ],
  },
  PETUGAS: {
    label: 'Petugas Lapangan',
    unitFallback: 'Tim Lapangan Dinas',
    permissions: [
      { text: 'Melihat daftar tugas lapangan beserta koordinat lokasi pada peta', allowed: true },
      { text: 'Mencatat progres kerja dan mengunggah foto bukti hasil perbaikan', allowed: true },
      { text: 'Menutup tiket secara sepihak sebelum verifikasi warga', allowed: false },
    ],
  },
  INSPEKTORAT: {
    label: 'Inspektorat Daerah',
    unitFallback: 'Inspektorat Kab. Cilacap',
    permissions: [
      { text: 'Memeriksa bukti sanggahan 3 foto dan menerbitkan putusan audit', allowed: true },
      { text: 'Memerintahkan pengerjaan ulang jika perbaikan tidak sesuai standar', allowed: true },
      { text: 'Memantau kepatuhan SLA, proyek anggaran, dan rapor seluruh dinas', allowed: true },
    ],
  },
  SUPER_ADMIN: {
    label: 'Super Admin',
    unitFallback: 'Pengelola Sistem PASTARA',
    permissions: [
      { text: 'Mengelola akun pengguna, peran, penempatan dinas, dan reset kata sandi', allowed: true },
      { text: 'Mengatur data master dinas/unit kerja serta kategori dan SLA laporan', allowed: true },
      { text: 'Memantau seluruh tiket laporan dan jejak aktivitas audit sistem', allowed: true },
      { text: 'Mengubah atau menutup status laporan warga secara sepihak', allowed: false },
    ],
  },
};

const ID_PHONE_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{7,11}$/;

const profileSchema = z.object({
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(100),
  phone: z
    .string()
    .trim()
    .max(25, 'Nomor telepon terlalu panjang.')
    .optional()
    .refine((v) => !v || ID_PHONE_REGEX.test(v), {
      message: 'Format nomor HP Indonesia tidak valid (contoh: 081234567890 atau +6281234567890).',
    }),
});

const passwordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Kata sandi lama wajib diisi.'),
    newPassword: z
      .string()
      .min(8, 'Minimal 8 karakter.')
      .max(72)
      .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Wajib mengandung huruf dan angka.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi baru tidak cocok.',
  });

export default function ProfilePage() {
  const { user, refreshUser, updateUser, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [passError, setPassError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const avatarUrl = user?.avatarUrl ?? null;

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });

  const passForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { oldPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (!user) return;
    profileForm.reset({ name: user.name, phone: user.phone ?? '' });
  }, [user, profileForm]);

  if (!user) return null;

  const roleMeta = ROLE_META[user.role];
  const resolvedUnitName =
    masterQuery.data?.units.find((u) => u.id === user.opdUnitId)?.name ?? roleMeta.unitFallback;
  const dashboardRoute = getDefaultRouteForRole(user.role);
  const joinedDate = formatWib(user.createdAt).split(',')[0];

  const watchedPhone = profileForm.watch('phone') ?? '';
  const watchedNewPass = passForm.watch('newPassword') ?? '';
  const watchedConfirmPass = passForm.watch('confirmPassword') ?? '';

  const passChecks = [
    { label: 'Minimal 8 karakter', ok: watchedNewPass.length >= 8 },
    { label: 'Memuat huruf (A-Z / a-z)', ok: /[A-Za-z]/.test(watchedNewPass) },
    { label: 'Memuat angka (0-9)', ok: /\d/.test(watchedNewPass) },
    {
      label: 'Konfirmasi kata sandi cocok',
      ok: watchedNewPass.length > 0 && watchedNewPass === watchedConfirmPass,
    },
  ];

  const handleCopyEmail = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(user.email);
    }
    setCopiedEmail(true);
    notify('Alamat email berhasil disalin.', 'info');
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Pilih berkas gambar berformat JPG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Ukuran foto maksimal 2 MB.', 'error');
      return;
    }
    setUploadingAvatar(true);
    try {
      const updated = await pastaraService.uploadProfileAvatar(file);
      updateUser(updated);
      notify('Foto profil berhasil disimpan ke akun Anda.', 'success');
    } catch (err) {
      if (err instanceof PastaraApiError) {
        const firstField = err.fields ? Object.values(err.fields)[0] : undefined;
        notify(firstField || err.message, 'error');
      } else {
        notify('Gagal mengunggah foto profil. Silakan coba lagi.', 'error');
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setRemovingAvatar(true);
    try {
      const updated = await pastaraService.deleteProfileAvatar();
      updateUser(updated);
      notify('Foto profil dikembalikan ke inisial nama.', 'info');
    } catch (err) {
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menghapus foto profil.',
        'error',
      );
    } finally {
      setRemovingAvatar(false);
    }
  };

  const onSaveProfile = async (values: z.infer<typeof profileSchema>) => {
    try {
      await pastaraService.updateProfile(values);
      await refreshUser();
      notify('Data profil berhasil disimpan.', 'success');
    } catch (err) {
      if (err instanceof PastaraApiError) {
        if (err.fields?.name) profileForm.setError('name', { message: err.fields.name });
        if (err.fields?.phone) profileForm.setError('phone', { message: err.fields.phone });
        notify(err.message, 'error');
      } else {
        notify('Gagal menyimpan data profil.', 'error');
      }
    }
  };

  const onChangePassword = async (values: z.infer<typeof passwordSchema>) => {
    setPassError(null);
    try {
      await pastaraService.changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      passForm.reset({ oldPassword: '', newPassword: '', confirmPassword: '' });
      notify('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      if (err instanceof PastaraApiError) {
        if (err.fields?.current_password) {
          passForm.setError('oldPassword', { message: err.fields.current_password });
        }
        if (err.fields?.password) {
          passForm.setError('newPassword', { message: err.fields.password });
        }
        setPassError(err.message);
      } else {
        setPassError('Gagal memperbarui kata sandi.');
      }
    }
  };

  const handleLogout = async () => {
    navigate('/', { replace: true });
    await logout();
    notify('Anda telah keluar dari akun.', 'info');
  };

  const sidebarItems: WorkspaceNavItem<ProfileNavId>[] = [
    {
      id: 'personal',
      label: 'Data Pribadi',
      group: 'Pengaturan Akun',
      icon: <UserIcon className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      id: 'security',
      label: 'Keamanan & Sandi',
      group: 'Pengaturan Akun',
      icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      id: 'privacy',
      label: 'Privasi & Hak Akses',
      group: 'Pengaturan Akun',
      icon: <Lock className="h-4 w-4" strokeWidth={1.85} />,
    },
    {
      id: 'dashboard',
      label: 'Dashboard Saya',
      group: 'Navigasi',
      icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.85} />,
    },
  ];

  const handleSelectNav = (id: ProfileNavId) => {
    if (id === 'dashboard') {
      navigate(dashboardRoute);
      return;
    }
    setActiveTab(id);
  };

  const headerMeta = TAB_HEADER_META[activeTab];

  return (
    <WorkspaceShell
      roleBadge={roleMeta.label}
      unitLabel={resolvedUnitName}
      workspaceTitle={headerMeta.title}
      workspaceSubtitle={headerMeta.subtitle}
      escrowNotice="PASTARA melindungi identitas pelapor secara otomatis dengan menyamarkan nama dan nomor telepon pada laporan publik."
      navItems={sidebarItems}
      activeNav={activeTab}
      onSelectNav={handleSelectNav}
    >
      {/* Profile Identity Banner Card */}
      <section className="overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white shadow-[0_12px_32px_-20px_rgba(17,43,68,0.14)]">
        <div className="relative h-24 overflow-hidden bg-[#112B44] sm:h-28">
          <CilacapTopoPattern surface="dark" className="absolute inset-0 h-full w-full opacity-80" />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#077A57] via-[#0D986E] to-[#077A57]" />
        </div>

        <div className="px-5 pt-4 pb-6 sm:px-8 sm:pt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <div className="relative z-10 -mt-14 h-22 w-22 shrink-0 sm:-mt-16 sm:h-24 sm:w-24">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={`Foto profil ${user.name}`}
                  className="h-full w-full rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-2xl border-4 border-white bg-[#112B44] font-display text-[26px] font-extrabold tracking-tight text-white shadow-md">
                  {getUserInitials(user.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Ubah foto profil"
                title="Ubah foto profil"
                className="absolute -right-1.5 -bottom-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#077A57] text-white shadow-sm transition-colors hover:bg-[#065F46]"
              >
                <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 font-display text-[22px] font-extrabold tracking-tight text-[#112B44] sm:text-[24px]">
                  {user.name}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[12px] font-bold text-[#065F46]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#077A57]" aria-hidden="true" />
                  {user.isActive ? 'Akun Aktif' : 'Nonaktif'}
                </span>
                <span className="inline-flex items-center rounded-full border border-[#DCE3EC] bg-[#F4F7FA] px-2.5 py-0.5 text-[12px] font-semibold text-[#112B44]">
                  {roleMeta.label}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-[#425466]">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.85} aria-hidden="true" />
                  <span className="font-mono text-[13px] font-medium text-[#112B44]">
                    {user.email}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    aria-label="Salin alamat email"
                    title={copiedEmail ? 'Tersalin' : 'Salin email'}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[#64748B] transition-colors hover:bg-[#EDF2F7] hover:text-[#112B44]"
                  >
                    {copiedEmail ? (
                      <Check className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                    )}
                  </button>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.85} aria-hidden="true" />
                  <span>{resolvedUnitName}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.85} aria-hidden="true" />
                  <span>Terdaftar {joinedDate}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Identity Snapshot */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Konten pengaturan profil"
          className="lg:col-span-8"
        >
          <div className="rounded-2xl border border-[#DCE3EC] bg-white p-6 shadow-2xs sm:p-7">
            {activeTab === 'personal' && (
              <div className="space-y-6">
                <div className="border-b border-[#EEF2F6] pb-4">
                  <h3 className="m-0 font-display text-[18px] font-extrabold text-[#112B44]">
                    Data Pribadi
                  </h3>
                  <p className="mt-1 mb-0 text-[14px] text-[#425466]">
                    Perbarui foto profil, nama tampilan, dan nomor telepon aktif akun Anda.
                  </p>
                </div>

                {/* Avatar Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4">
                  <div className="flex items-center gap-3.5">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        className="h-14 w-14 rounded-xl border border-[#DCE3EC] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#112B44] font-display text-[17px] font-extrabold text-white">
                        {getUserInitials(user.name)}
                      </div>
                    )}
                    <div>
                      <div className="text-[14px] font-bold text-[#112B44]">Foto Profil</div>
                      <p className="mt-0.5 mb-0 text-[12.5px] text-[#64748B]">
                        Format JPG, PNG, atau WebP (maksimal 2 MB).
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={uploadingAvatar}
                      disabled={removingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Camera className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>Unggah Foto</span>
                    </Button>
                    {avatarUrl && (
                      <Button
                        size="sm"
                        variant="dangerOutline"
                        isLoading={removingAvatar}
                        disabled={uploadingAvatar}
                        onClick={() => void handleRemoveAvatar()}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Hapus</span>
                      </Button>
                    )}
                  </div>
                </div>

                <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-5" noValidate>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-name" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Nama Lengkap
                      </label>
                      <Input id="prof-name" autoComplete="name" {...profileForm.register('name')} />
                      <FieldError message={profileForm.formState.errors.name?.message} />
                    </div>

                    <div>
                      <label htmlFor="prof-phone" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Nomor HP / WhatsApp
                      </label>
                      <div className="relative">
                        <Phone
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                          strokeWidth={1.85}
                          aria-hidden="true"
                        />
                        <Input
                          id="prof-phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="08xxxxxxxxxx"
                          className="pl-10"
                          {...profileForm.register('phone')}
                        />
                      </div>
                      <FieldError message={profileForm.formState.errors.phone?.message} />
                      <p className="mt-1 mb-0 text-[12px] text-[#64748B]">
                        Tersamar otomatis di ruang publik:{' '}
                        <span className="font-mono font-semibold text-[#112B44]">
                          {maskPhoneNumber(watchedPhone)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-email" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Alamat Email
                      </label>
                      <Input id="prof-email" value={user.email} disabled readOnly />
                      <p className="mt-1 mb-0 text-[12px] text-[#64748B]">
                        Email ditetapkan sistem untuk masuk akun.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="prof-unit" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Peran &amp; Unit Kerja
                      </label>
                      <Input
                        id="prof-unit"
                        value={`${roleMeta.label} (${resolvedUnitName})`}
                        disabled
                        readOnly
                      />
                      <p className="mt-1 mb-0 text-[12px] text-[#64748B]">
                        Perubahan peran hanya dapat dilakukan Super Admin.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-[#EEF2F6] pt-4">
                    <Button
                      type="submit"
                      variant="primary"
                      isLoading={profileForm.formState.isSubmitting}
                    >
                      Simpan Perubahan
                    </Button>
                    {profileForm.formState.isDirty && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          profileForm.reset({ name: user.name, phone: user.phone ?? '' })
                        }
                      >
                        Batalkan
                      </Button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-6">
                <div className="border-b border-[#EEF2F6] pb-4">
                  <h3 className="m-0 font-display text-[18px] font-extrabold text-[#112B44]">
                    Keamanan &amp; Kata Sandi
                  </h3>
                  <p className="mt-1 mb-0 text-[14px] text-[#425466]">
                    Ganti kata sandi secara berkala untuk menjaga keamanan akses akun PASTARA Anda.
                  </p>
                </div>

                {passError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[14px] font-medium text-[#991B1B]"
                  >
                    {passError}
                  </div>
                )}

                <form onSubmit={passForm.handleSubmit(onChangePassword)} className="space-y-4" noValidate>
                  <div className="max-w-md space-y-4">
                    <div>
                      <label htmlFor="old-pass" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Kata Sandi Lama
                      </label>
                      <PasswordInput
                        id="old-pass"
                        autoComplete="current-password"
                        placeholder="Masukkan kata sandi saat ini"
                        {...passForm.register('oldPassword')}
                      />
                      <FieldError message={passForm.formState.errors.oldPassword?.message} />
                    </div>

                    <div>
                      <label htmlFor="new-pass" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Kata Sandi Baru
                      </label>
                      <PasswordInput
                        id="new-pass"
                        autoComplete="new-password"
                        placeholder="Minimal 8 karakter (huruf dan angka)"
                        {...passForm.register('newPassword')}
                      />
                      <FieldError message={passForm.formState.errors.newPassword?.message} />
                    </div>

                    <div>
                      <label htmlFor="confirm-pass" className="mb-1.5 block text-[14px] font-semibold text-[#112B44]">
                        Konfirmasi Kata Sandi Baru
                      </label>
                      <PasswordInput
                        id="confirm-pass"
                        autoComplete="new-password"
                        placeholder="Ketik ulang kata sandi baru"
                        {...passForm.register('confirmPassword')}
                      />
                      <FieldError message={passForm.formState.errors.confirmPassword?.message} />
                    </div>
                  </div>

                  <div className="max-w-md rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4">
                    <div className="text-[13px] font-bold text-[#112B44]">Syarat Kata Sandi</div>
                    <ul className="mt-2.5 mb-0 grid grid-cols-1 gap-1.5 pl-0 list-none sm:grid-cols-2">
                      {passChecks.map((rule) => (
                        <li
                          key={rule.label}
                          className={cn(
                            'flex items-center gap-1.5 text-[12.5px] font-medium',
                            rule.ok ? 'text-[#065F46]' : 'text-[#64748B]',
                          )}
                        >
                          <CheckCircle2
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              rule.ok ? 'text-[#077A57]' : 'text-[#CBD5E1]',
                            )}
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                          <span>{rule.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button type="submit" variant="primary" isLoading={passForm.formState.isSubmitting}>
                    <KeyRound className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Perbarui Kata Sandi</span>
                  </Button>
                </form>

                <div className="border-t border-[#EEF2F6] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4">
                    <div>
                      <div className="flex items-center gap-2 text-[14px] font-bold text-[#112B44]">
                        <span>Sesi Peramban Saat Ini</span>
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#065F46]">
                          Aktif
                        </span>
                      </div>
                      <p className="mt-1 mb-0 text-[13px] text-[#64748B]">
                        Masuk sebagai {roleMeta.label} ({user.email}).
                      </p>
                    </div>
                    <Button size="sm" variant="dangerOutline" onClick={handleLogout}>
                      <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      <span>Keluar dari Sesi</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-6">
                <div className="border-b border-[#EEF2F6] pb-4">
                  <h3 className="m-0 font-display text-[18px] font-extrabold text-[#112B44]">
                    Privasi &amp; Hak Akses Akun
                  </h3>
                  <p className="mt-1 mb-0 text-[14px] text-[#425466]">
                    Transparansi perlindungan data pribadi dan batas kewenangan peran Anda di sistem PASTARA.
                  </p>
                </div>

                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/70 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldCheck
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#077A57]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-[13.5px] text-[#065F46]">
                      <div className="font-bold">Sensor Data Pribadi Otomatis Aktif</div>
                      <p className="m-0 leading-relaxed">
                        PASTARA otomatis menyamarkan NIK 16 digit dan nomor HP pada laporan publik.
                        Identitas Anda tampil tersamar sebagai{' '}
                        <span className="font-mono font-bold">{maskCitizenName(user.name)}</span>{' '}
                        dan kontak{' '}
                        <span className="font-mono font-bold">
                          {maskPhoneNumber(watchedPhone || user.phone)}
                        </span>
                        .
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="m-0 text-[15px] font-bold text-[#112B44]">
                    Kewenangan Peran: {roleMeta.label}
                  </h4>
                  <ul className="m-0 divide-y divide-[#EEF2F6] rounded-xl border border-[#E2E8F0] pl-0 list-none">
                    {roleMeta.permissions.map((perm) => (
                      <li
                        key={perm.text}
                        className="flex items-start justify-between gap-3 px-4 py-3 text-[13.5px]"
                      >
                        <span className="text-[#112B44]">{perm.text}</span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                            perm.allowed
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#FEF2F2] text-[#991B1B]',
                          )}
                        >
                          {perm.allowed ? 'Diizinkan' : 'Dibatasi'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Ringkasan Identitas (without ID Akun) */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#DCE3EC] bg-white p-5 shadow-2xs">
            <h3 className="m-0 text-[13px] font-bold tracking-wider text-[#64748B] uppercase">
              Ringkasan Identitas
            </h3>
            <dl className="mt-3.5 mb-0 space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-2.5">
                <dt className="text-[#64748B]">Peran</dt>
                <dd className="m-0 font-semibold text-[#112B44]">{roleMeta.label}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-2.5">
                <dt className="text-[#64748B]">Unit / Wilayah</dt>
                <dd className="m-0 text-right font-semibold text-[#112B44]">{resolvedUnitName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-2.5">
                <dt className="text-[#64748B]">Kontak Tersamar</dt>
                <dd className="m-0 font-mono text-[12.5px] font-semibold text-[#112B44]">
                  {maskPhoneNumber(watchedPhone || user.phone)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Nama Publik</dt>
                <dd className="m-0 font-mono text-[12.5px] font-semibold text-[#065F46]">
                  {maskCitizenName(user.name)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </WorkspaceShell>
  );
}
