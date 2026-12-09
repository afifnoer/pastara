import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, PasswordInput } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';
import { maskCitizenName, maskPhoneNumber } from '@/lib/piiSanitizer';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type User } from '@/types/pastara';

type ProfileTab = 'personal' | 'security' | 'notifications' | 'privacy';

interface NotificationPrefs {
  statusUpdates: boolean;
  signOffReminder: boolean;
  slaAlerts: boolean;
  weeklyDigest: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  statusUpdates: true,
  signOffReminder: true,
  slaAlerts: true,
  weeklyDigest: false,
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

function getInitials(name?: string | null): string {
  if (!name) return 'PS';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function loadStoredAvatar(userId: string): string | null {
  try {
    return localStorage.getItem(`pastara_avatar_${userId}`);
  } catch {
    return null;
  }
}

function loadStoredPrefs(userId: string): NotificationPrefs {
  try {
    const raw = localStorage.getItem(`pastara_prefs_${userId}`);
    if (raw) return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) };
  } catch {
    // Fallback to defaults if unavailable
  }
  return DEFAULT_PREFS;
}

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [passError, setPassError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    user ? loadStoredAvatar(user.id) : null,
  );
  const [prefs, setPrefs] = useState<NotificationPrefs>(() =>
    user ? loadStoredPrefs(user.id) : DEFAULT_PREFS,
  );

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
    setAvatarUrl(loadStoredAvatar(user.id));
    setPrefs(loadStoredPrefs(user.id));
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

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Pilih berkas gambar berformat JPG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Ukuran foto maksimal 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      setAvatarUrl(result);
      try {
        localStorage.setItem(`pastara_avatar_${user.id}`, result);
      } catch {
        // Ignore storage quota issues
      }
      notify('Foto profil berhasil diperbarui.', 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl(null);
    try {
      localStorage.removeItem(`pastara_avatar_${user.id}`);
    } catch {
      // Ignore storage errors
    }
    notify('Foto profil dikembalikan ke inisial nama.', 'info');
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

  const handleSavePrefs = () => {
    try {
      localStorage.setItem(`pastara_prefs_${user.id}`, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
    notify('Preferensi notifikasi berhasil disimpan.', 'success');
  };

  const handleLogout = async () => {
    await logout();
    notify('Anda telah keluar dari akun.', 'info');
    navigate('/');
  };

  const navItems: Array<{
    id: ProfileTab;
    label: string;
    desc: string;
    icon: typeof UserIcon;
  }> = [
    {
      id: 'personal',
      label: 'Data Pribadi',
      desc: 'Foto profil, nama lengkap, dan kontak',
      icon: UserIcon,
    },
    {
      id: 'security',
      label: 'Keamanan & Sandi',
      desc: 'Ganti kata sandi dan status sesi aktif',
      icon: ShieldCheck,
    },
    {
      id: 'notifications',
      label: 'Preferensi Notifikasi',
      desc: 'Pengingat konfirmasi dan peringatan SLA',
      icon: Bell,
    },
    {
      id: 'privacy',
      label: 'Privasi & Hak Akses',
      desc: 'Sensor data publik dan kewenangan peran',
      icon: Lock,
    },
  ];

  const prefItems: Array<{
    key: keyof NotificationPrefs;
    title: string;
    desc: string;
  }> = [
    {
      key: 'statusUpdates',
      title: 'Pembaruan Status Laporan',
      desc: 'Tampilkan notifikasi saat laporan ditugaskan, dikerjakan, atau diperbarui oleh dinas.',
    },
    {
      key: 'signOffReminder',
      title: 'Pengingat Konfirmasi Warga (72 Jam)',
      desc: 'Notifikasi prioritas ketika perbaikan selesai dan menunggu persetujuan pelapor.',
    },
    {
      key: 'slaAlerts',
      title: 'Peringatan Batas Waktu SLA',
      desc: 'Tandai laporan yang mendekati atau melewati tenggat waktu penanganan dinas.',
    },
    {
      key: 'weeklyDigest',
      title: 'Ringkasan Aktivitas Mingguan',
      desc: 'Rekap singkat perkembangan laporan dan rapor kinerja dinas di Kabupaten Cilacap.',
    },
  ];

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[#F4F7FA] px-4 py-6 sm:px-6 sm:py-8">
      <CilacapTopoPattern surface="light" className="pointer-events-none absolute inset-0 h-full w-full opacity-40" />

      <div className="relative z-10 mx-auto max-w-[1040px] space-y-5">
        {/* Focused Standalone Top Bar (No Public Navbar / Footer) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={dashboardRoute}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD8E6] bg-white px-4 text-[14px] font-semibold text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#112B44] hover:bg-[#F8FAFC]"
            >
              <ArrowLeft className="h-4 w-4 text-[#425466]" strokeWidth={2} aria-hidden="true" />
              <span>Kembali ke Dashboard</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#DCE3EC] bg-white/90 px-3.5 text-[14px] font-semibold text-[#425466] no-underline transition-colors hover:border-[#94A3B8] hover:bg-white hover:text-[#112B44]"
            >
              <Home className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              aria-label="Beranda PASTARA"
              className="hidden items-center no-underline sm:inline-flex"
            >
              <PastaraLogo />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#F5C2C7] bg-white px-3.5 text-[14px] font-semibold text-[#991B1B] shadow-2xs transition-colors hover:border-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Profile Identity Header Card */}
        <section className="overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white shadow-[0_12px_32px_-20px_rgba(17,43,68,0.16)]">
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
                    {getInitials(user.name)}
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
                  <h1 className="m-0 font-display text-[22px] font-extrabold tracking-tight text-[#112B44] sm:text-[24px]">
                    {user.name}
                  </h1>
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

        {/* Main 2-Column Account Settings Area */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Navigation & Account Snapshot */}
          <aside className="space-y-4 lg:col-span-4">
            <nav
              aria-label="Menu pengaturan profil"
              role="tablist"
              className="overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white p-2 shadow-2xs"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      'flex min-h-[54px] w-full items-start gap-3 rounded-xl border-0 px-3.5 py-3 text-left transition-colors',
                      active
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : 'bg-transparent text-[#112B44] hover:bg-[#F8FAFC]',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        active ? 'bg-[#077A57] text-white' : 'bg-[#F1F5F9] text-[#425466]',
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-bold leading-snug">{item.label}</span>
                      <span
                        className={cn(
                          'mt-0.5 block text-[12px] leading-snug',
                          active ? 'text-[#065F46]/85' : 'text-[#64748B]',
                        )}
                      >
                        {item.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-2xl border border-[#DCE3EC] bg-white p-5 shadow-2xs">
              <h2 className="m-0 text-[13px] font-bold tracking-wider text-[#64748B] uppercase">
                Ringkasan Identitas
              </h2>
              <dl className="mt-3.5 mb-0 space-y-3 text-[13.5px]">
                <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-2.5">
                  <dt className="text-[#64748B]">ID Akun</dt>
                  <dd className="m-0 font-mono text-[12.5px] font-semibold text-[#112B44]">
                    {user.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-2.5">
                  <dt className="text-[#64748B]">Peran</dt>
                  <dd className="m-0 font-semibold text-[#112B44]">{roleMeta.label}</dd>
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

          {/* Right Content Panel */}
          <section
            role="tabpanel"
            aria-label="Konten pengaturan profil"
            className="lg:col-span-8"
          >
            <div className="rounded-2xl border border-[#DCE3EC] bg-white p-6 shadow-2xs sm:p-7">
              {activeTab === 'personal' && (
                <div className="space-y-6">
                  <div className="border-b border-[#EEF2F6] pb-4">
                    <h2 className="m-0 font-display text-[19px] font-extrabold text-[#112B44]">
                      Data Pribadi
                    </h2>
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
                          {getInitials(user.name)}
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
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Camera className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Unggah Foto</span>
                      </Button>
                      {avatarUrl && (
                        <Button size="sm" variant="dangerOutline" onClick={handleRemoveAvatar}>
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
                    <h2 className="m-0 font-display text-[19px] font-extrabold text-[#112B44]">
                      Keamanan &amp; Kata Sandi
                    </h2>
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

              {activeTab === 'notifications' && (
                <div className="space-y-6">
                  <div className="border-b border-[#EEF2F6] pb-4">
                    <h2 className="m-0 font-display text-[19px] font-extrabold text-[#112B44]">
                      Preferensi Notifikasi
                    </h2>
                    <p className="mt-1 mb-0 text-[14px] text-[#425466]">
                      Pilih jenis pemberitahuan yang ingin Anda terima selama menggunakan PASTARA.
                    </p>
                  </div>

                  <div className="divide-y divide-[#EEF2F6] rounded-xl border border-[#E2E8F0]">
                    {prefItems.map((item) => {
                      const enabled = prefs[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-4 p-4"
                        >
                          <div className="min-w-0">
                            <div className="text-[14.5px] font-bold text-[#112B44]">
                              {item.title}
                            </div>
                            <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">{item.desc}</p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={item.title}
                            onClick={() =>
                              setPrefs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                            }
                            className="inline-flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center border-0 bg-transparent p-0"
                          >
                            <span
                              className={cn(
                                'relative inline-flex h-7 w-12 items-center rounded-full transition-colors',
                                enabled ? 'bg-[#077A57]' : 'bg-[#CBD5E1]',
                              )}
                            >
                              <span
                                className={cn(
                                  'inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform',
                                  enabled ? 'translate-x-6' : 'translate-x-1',
                                )}
                              />
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button type="button" variant="emerald" onClick={handleSavePrefs}>
                      Simpan Preferensi
                    </Button>
                  </div>
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-6">
                  <div className="border-b border-[#EEF2F6] pb-4">
                    <h2 className="m-0 font-display text-[19px] font-extrabold text-[#112B44]">
                      Privasi &amp; Hak Akses Akun
                    </h2>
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
                    <h3 className="m-0 text-[15px] font-bold text-[#112B44]">
                      Kewenangan Peran: {roleMeta.label}
                    </h3>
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
        </div>
      </div>
    </div>
  );
}
