import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Copy,
  FileClock,
  Inbox,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type OpdUnit, type User } from '@/types/pastara';

type AdminTab = 'dashboard' | 'tickets' | 'users' | 'units' | 'categories' | 'audit';

const ROLE_LABELS: Record<User['role'], string> = {
  WARGA: 'Warga',
  ADMIN_UNIT: 'Admin Dinas',
  PETUGAS: 'Petugas Lapangan',
  INSPEKTORAT: 'Inspektorat',
  SUPER_ADMIN: 'Super Admin',
};

export default function SuperAdminPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [tempCreds, setTempCreds] = useState<{ email: string; tempPassword: string; label: string } | null>(
    null,
  );
  const [auditFilter, setAuditFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | User['role']>('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [unitSearch, setUnitSearch] = useState('');
  const [unitLevelFilter, setUnitLevelFilter] = useState<'ALL' | OpdUnit['level']>('ALL');
  const [unitStatusFilter, setUnitStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [categorySearch, setCategorySearch] = useState('');
  const [categorySlaFilter, setCategorySlaFilter] = useState<'ALL' | '24' | '48' | '72'>('ALL');

  // Create User Modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT'>('PETUGAS');
  const [unitId, setUnitId] = useState('unit-dpupr');

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState<'WARGA' | 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT'>('PETUGAS');
  const [editUserUnitId, setEditUserUnitId] = useState('unit-dpupr');

  // Create / Edit Unit Modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<OpdUnit | null>(null);
  const [unitNameInput, setUnitNameInput] = useState('');
  const [unitCodeInput, setUnitCodeInput] = useState('');
  const [unitLevelInput, setUnitLevelInput] = useState<OpdUnit['level']>('OPD');

  // Create Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catShortName, setCatShortName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catDefaultUnit, setCatDefaultUnit] = useState('unit-dpupr');
  const [catSlaHours, setCatSlaHours] = useState<24 | 48 | 72>(48);
  const [catIssueType, setCatIssueType] = useState<'POINT' | 'LINEAR'>('POINT');

  const query = useQuery({
    queryKey: ['super-admin-data'],
    queryFn: () => pastaraService.getSuperAdminData(),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['super-admin-data'] });
    void queryClient.invalidateQueries({ queryKey: ['master-data'] });
  };

  const createUserMut = useMutation({
    mutationFn: () =>
      pastaraService.superAdminCreateUser({
        name,
        email,
        role,
        opdUnitId: role === 'INSPEKTORAT' ? null : unitId,
      }),
    onSuccess: (res) => {
      setCreateUserOpen(false);
      setTempCreds({
        email: res.user.email,
        tempPassword: res.tempPassword,
        label: 'Akun baru dibuat (kata sandi sementara)',
      });
      setName('');
      setEmail('');
      notify('Akun baru berhasil ditambahkan.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal membuat akun.', 'error'),
  });

  const updateUserMut = useMutation({
    mutationFn: () =>
      pastaraService.superAdminUpdateUser({
        userId: editingUser!.id,
        name: editUserName,
        role: editUserRole,
        opdUnitId:
          editUserRole === 'ADMIN_UNIT' || editUserRole === 'PETUGAS' ? editUserUnitId : null,
      }),
    onSuccess: () => {
      setEditingUser(null);
      notify('Data akun berhasil diperbarui.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui akun.', 'error'),
  });

  const resetPwMut = useMutation({
    mutationFn: (id: string) => pastaraService.superAdminResetPassword(id),
    onSuccess: (res) => {
      setTempCreds({
        email: res.user.email,
        tempPassword: res.tempPassword,
        label: `Kata sandi ${res.user.name} telah direset`,
      });
      notify('Kata sandi baru berhasil dibuat.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mereset sandi.', 'error'),
  });

  const toggleUserMut = useMutation({
    mutationFn: (id: string) => pastaraService.superAdminToggleUserActive(id),
    onSuccess: (u) => {
      notify(`Akun ${u.name} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mengubah status akun.', 'error'),
  });

  const saveUnitMut = useMutation({
    mutationFn: () =>
      editingUnit
        ? pastaraService.superAdminUpdateUnit({
            id: editingUnit.id,
            name: unitNameInput,
            code: unitCodeInput,
            level: unitLevelInput,
          })
        : pastaraService.superAdminCreateUnit({
            name: unitNameInput,
            code: unitCodeInput,
            level: unitLevelInput,
          }),
    onSuccess: () => {
      setUnitModalOpen(false);
      setEditingUnit(null);
      notify(editingUnit ? 'Data dinas/unit diperbarui.' : 'Dinas/unit baru ditambahkan.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menyimpan unit kerja.', 'error'),
  });

  const toggleUnitMut = useMutation({
    mutationFn: (id: string) => pastaraService.superAdminToggleUnitActive(id),
    onSuccess: (u) => {
      notify(`Unit ${u.name} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mengubah status unit.', 'error'),
  });

  const createCatMut = useMutation({
    mutationFn: () =>
      pastaraService.superAdminCreateCategory({
        name: catName,
        shortName: catShortName,
        description: catDesc,
        defaultUnitId: catDefaultUnit,
        slaHours: catSlaHours,
        issueType: catIssueType,
        duplicateRadiusMeters: catIssueType === 'LINEAR' ? 200 : 100,
        geotagToleranceMeters: catIssueType === 'LINEAR' ? 300 : 150,
        recommendSecret: false,
      }),
    onSuccess: () => {
      setCatModalOpen(false);
      setCatName('');
      setCatShortName('');
      setCatDesc('');
      notify('Kategori laporan baru berhasil ditambahkan.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menambah kategori.', 'error'),
  });

  const updateCatMut = useMutation({
    mutationFn: (input: Parameters<typeof pastaraService.superAdminUpdateCategory>[0]) =>
      pastaraService.superAdminUpdateCategory(input),
    onSuccess: (c) => {
      notify(`Pengaturan kategori "${c.shortName}" diperbarui.`, 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui kategori.', 'error'),
  });

  const data = query.data;
  const units = data?.units ?? [];
  const categories = data?.categories ?? [];
  const reports = data?.reports ?? [];
  const unitName = (id: string | null) =>
    id ? (units.find((u) => u.id === id)?.name ?? 'Tanpa unit') : 'Tanpa unit';

  const filteredUsers = (data?.users ?? []).filter((u) => {
    if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
    if (userStatusFilter === 'ACTIVE' && !u.isActive) return false;
    if (userStatusFilter === 'INACTIVE' && u.isActive) return false;
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone?.toLowerCase().includes(q) ?? false) ||
      ROLE_LABELS[u.role].toLowerCase().includes(q) ||
      unitName(u.opdUnitId).toLowerCase().includes(q)
    );
  });

  const filteredUnits = units.filter((u) => {
    if (unitLevelFilter !== 'ALL' && u.level !== unitLevelFilter) return false;
    if (unitStatusFilter === 'ACTIVE' && !u.isActive) return false;
    if (unitStatusFilter === 'INACTIVE' && u.isActive) return false;
    if (!unitSearch.trim()) return true;
    const q = unitSearch.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.code.toLowerCase().includes(q) ||
      u.level.toLowerCase().includes(q)
    );
  });

  const filteredCategories = categories.filter((cat) => {
    if (categorySlaFilter !== 'ALL' && String(cat.slaHours) !== categorySlaFilter) return false;
    if (!categorySearch.trim()) return true;
    const q = categorySearch.trim().toLowerCase();
    return (
      cat.name.toLowerCase().includes(q) ||
      cat.shortName.toLowerCase().includes(q) ||
      cat.code.toLowerCase().includes(q) ||
      unitName(cat.defaultUnitId).toLowerCase().includes(q)
    );
  });

  const hasUserFilter =
    userSearch.trim() !== '' || userRoleFilter !== 'ALL' || userStatusFilter !== 'ALL';
  const hasUnitFilter =
    unitSearch.trim() !== '' || unitLevelFilter !== 'ALL' || unitStatusFilter !== 'ALL';
  const hasCategoryFilter = categorySearch.trim() !== '' || categorySlaFilter !== 'ALL';

  const filteredLogs = (data?.auditLogs ?? []).filter((l) => {
    if (!auditFilter.trim()) return true;
    const q = auditFilter.trim().toLowerCase();
    return (
      (l.ticketCode?.toLowerCase().includes(q) ?? false) ||
      l.actorLabel.toLowerCase().includes(q) ||
      l.note.toLowerCase().includes(q)
    );
  });

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserRole(u.role === 'SUPER_ADMIN' ? 'ADMIN_UNIT' : u.role);
    setEditUserUnitId(u.opdUnitId ?? units[0]?.id ?? 'unit-dpupr');
  };

  const openCreateUnit = () => {
    setEditingUnit(null);
    setUnitNameInput('');
    setUnitCodeInput('');
    setUnitLevelInput('OPD');
    setUnitModalOpen(true);
  };

  const openEditUnit = (u: OpdUnit) => {
    setEditingUnit(u);
    setUnitNameInput(u.name);
    setUnitCodeInput(u.code);
    setUnitLevelInput(u.level);
    setUnitModalOpen(true);
  };

  return (
    <WorkspaceShell
      roleBadge="SUPER ADMIN"
      unitLabel="Pengelola Sistem PASTARA"
      workspaceTitle={
        tab === 'dashboard'
          ? 'Dashboard Super Admin'
          : tab === 'tickets'
            ? 'Semua Tiket Laporan'
            : tab === 'users'
              ? 'Kelola Pengguna & Peran'
              : tab === 'units'
                ? 'Kelola Dinas & Unit Kerja'
                : tab === 'categories'
                  ? 'Kelola Kategori Laporan'
                  : 'Catatan Aktivitas Sistem'
      }
      workspaceSubtitle="Kelola akun pengguna, ubah peran dan dinas, reset kata sandi, serta atur data master dinas dan kategori laporan."
      escrowNotice="Super Admin mengelola akun dan data master, tetapi tidak dapat mengubah atau menutup status laporan warga."
      activeNav={tab}
      onSelectNav={setTab}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'tickets',
          group: 'Pemantauan',
          label: 'Semua Tiket',
          count: reports.length,
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'users',
          group: 'Pengelolaan',
          label: 'Pengguna',
          count: data?.users.length,
          icon: <Users className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'units',
          group: 'Pengelolaan',
          label: 'Dinas / Unit',
          count: units.length,
          icon: <Building2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'categories',
          group: 'Pengelolaan',
          label: 'Kategori',
          count: categories.length,
          icon: <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'audit',
          group: 'Pemantauan',
          label: 'Aktivitas Sistem',
          count: data?.auditLogs.length,
          icon: <FileClock className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
      headerAction={
        tab === 'users' ? (
          <Button variant="primary" onClick={() => setCreateUserOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Akun</span>
          </Button>
        ) : tab === 'units' ? (
          <Button variant="primary" onClick={openCreateUnit}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Dinas / Unit</span>
          </Button>
        ) : tab === 'categories' ? (
          <Button variant="primary" onClick={() => setCatModalOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Kategori</span>
          </Button>
        ) : undefined
      }
    >
      {query.isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : tab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={reports}
          categories={categories}
          heading="Ringkasan Sistem Kabupaten Cilacap"
          subheading="Grafik jumlah laporan per kategori dan peta warna status di seluruh wilayah."
          actionSlot={
            <Button variant="outline" onClick={() => setTab('tickets')}>
              Lihat Semua Tiket ({reports.length})
            </Button>
          }
        />
      ) : tab === 'tickets' ? (
        <ReportsTable
          reports={reports}
          categories={categories}
          districts={data.districts}
          villages={data.villages}
          units={units}
          showUnitColumn
          emptyMessage="Belum ada laporan tercatat di sistem."
        />
      ) : tab === 'users' ? (
        <div className="space-y-4">
          {tempCreds && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0D986E] bg-[#E6F7F1] px-5 py-4 text-[15px]">
              <div>
                <span className="font-bold text-[#065F46]">{tempCreds.label}: </span>
                <code className="font-mono font-bold text-[#112B44]">{tempCreds.email}</code> /{' '}
                <code className="font-mono font-bold text-[#112B44]">{tempCreds.tempPassword}</code>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(
                    `${tempCreds.email} | ${tempCreds.tempPassword}`,
                  );
                  notify('Akun dan sandi sementara disalin.', 'success');
                }}
              >
                <Copy className="h-4 w-4" />
                Salin
              </Button>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
            <div className="space-y-2.5 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
              <div
                role="search"
                aria-label="Cari dan saring akun pengguna"
                className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="relative flex-1 lg:max-w-md">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari nama, email, peran, atau dinas..."
                    className="pl-10"
                    aria-label="Cari akun pengguna"
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="w-full sm:w-48">
                    <Select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | User['role'])}
                      aria-label="Filter peran pengguna"
                    >
                      <option value="ALL">Semua Peran</option>
                      <option value="WARGA">Warga</option>
                      <option value="ADMIN_UNIT">Admin Dinas</option>
                      <option value="PETUGAS">Petugas Lapangan</option>
                      <option value="INSPEKTORAT">Inspektorat</option>
                      <option value="SUPER_ADMIN">Super Admin</option>
                    </Select>
                  </div>

                  <div className="w-full sm:w-44">
                    <Select
                      value={userStatusFilter}
                      onChange={(e) =>
                        setUserStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
                      }
                      aria-label="Filter status akun"
                    >
                      <option value="ALL">Semua Status</option>
                      <option value="ACTIVE">Aktif</option>
                      <option value="INACTIVE">Nonaktif</option>
                    </Select>
                  </div>

                  {hasUserFilter && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setUserSearch('');
                        setUserRoleFilter('ALL');
                        setUserStatusFilter('ALL');
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>

              <div className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
                Menampilkan <strong className="text-[#112B44]">{filteredUsers.length}</strong> dari{' '}
                {data.users.length} akun pengguna
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <EmptyState
                icon={<Inbox className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                title="Akun pengguna tidak ditemukan"
                description="Coba ubah kata kunci pencarian atau filter peran dan status akun."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setUserSearch('');
                      setUserRoleFilter('ALL');
                      setUserStatusFilter('ALL');
                    }}
                  >
                    Tampilkan Semua Pengguna
                  </Button>
                }
              />
            ) : (
              <>
            <table className="hidden w-full table-fixed border-collapse text-[14px] md:table">
              <thead>
                <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                  <th scope="col" className="w-[29%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                    Nama &amp; Email
                  </th>
                  <th scope="col" className="w-[23%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                    Peran &amp; Dinas
                  </th>
                  <th scope="col" className="w-[11%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                    Status
                  </th>
                  <th scope="col" className="w-[37%] border-b border-[#DCE3EC] px-4 py-3.5 text-center font-bold">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC]">
                    <th scope="row" className="px-4 py-3.5 text-left align-top">
                      <div className="font-semibold text-[#112B44]">{u.name}</div>
                      <div className="mt-0.5 break-all font-mono text-[12px] font-normal text-[#5B687A]">
                        {u.email}
                      </div>
                    </th>
                    <td className="px-3.5 py-3.5 align-top">
                      <div className="font-semibold text-[#112B44]">{ROLE_LABELS[u.role]}</div>
                      <div className="mt-0.5 text-[12px] text-[#5B687A]">{unitName(u.opdUnitId)}</div>
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <span className={u.isActive ? 'font-semibold text-[#077A57]' : 'text-[#5B687A]'}>
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right align-middle">
                      {u.role !== 'SUPER_ADMIN' && (
                        <div className="inline-flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                          <TableActionButton
                            intent="slate"
                            icon={
                              <Pencil
                                className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-transform duration-150 group-hover:-rotate-12 group-hover:text-[#34D399]"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            }
                            onClick={() => openEditUser(u)}
                          >
                            Edit
                          </TableActionButton>
                          <TableActionButton
                            intent="amber"
                            icon={
                              <KeyRound
                                className="h-3.5 w-3.5 shrink-0 text-[#B45309] transition-transform duration-150 group-hover:rotate-12 group-hover:text-white"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            }
                            onClick={() => resetPwMut.mutate(u.id)}
                          >
                            Reset Sandi
                          </TableActionButton>
                          <TableActionButton
                            intent={u.isActive ? 'dangerSoft' : 'emerald'}
                            icon={
                              u.isActive ? (
                                <PowerOff
                                  className="h-3.5 w-3.5 shrink-0 text-[#B91C1C] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                              ) : (
                                <Power
                                  className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                                  strokeWidth={2.2}
                                  aria-hidden="true"
                                />
                              )
                            }
                            onClick={() => toggleUserMut.mutate(u.id)}
                          >
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </TableActionButton>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="divide-y divide-[#DCE3EC] md:hidden">
              {filteredUsers.map((u) => (
                <div key={u.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#112B44]">{u.name}</div>
                      <div className="break-all font-mono text-[12px] text-[#5B687A]">{u.email}</div>
                    </div>
                    <span className={u.isActive ? 'text-[13px] font-semibold text-[#077A57]' : 'text-[13px] text-[#5B687A]'}>
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="text-[13px] text-[#425466]">
                    {ROLE_LABELS[u.role]} · {unitName(u.opdUnitId)}
                  </div>
                  {u.role !== 'SUPER_ADMIN' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <TableActionButton
                        intent="slate"
                        icon={
                          <Pencil
                            className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-colors group-hover:text-[#34D399]"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        }
                        onClick={() => openEditUser(u)}
                      >
                        Edit
                      </TableActionButton>
                      <TableActionButton
                        intent="amber"
                        icon={
                          <KeyRound
                            className="h-3.5 w-3.5 shrink-0 text-[#B45309] transition-colors group-hover:text-white"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        }
                        onClick={() => resetPwMut.mutate(u.id)}
                      >
                        Reset Sandi
                      </TableActionButton>
                      <TableActionButton
                        intent={u.isActive ? 'dangerSoft' : 'emerald'}
                        icon={
                          u.isActive ? (
                            <PowerOff
                              className="h-3.5 w-3.5 shrink-0 text-[#B91C1C] transition-colors group-hover:text-white"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <Power
                              className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-colors group-hover:text-white"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          )
                        }
                        onClick={() => toggleUserMut.mutate(u.id)}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </TableActionButton>
                    </div>
                  )}
                </div>
              ))}
            </div>
              </>
            )}
          </div>
        </div>
      ) : tab === 'units' ? (
        <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
          <div className="space-y-2.5 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
            <div
              role="search"
              aria-label="Cari dan saring dinas atau unit kerja"
              className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="relative flex-1 lg:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="Cari nama dinas, kode unit, atau tingkat..."
                  className="pl-10"
                  aria-label="Cari dinas atau unit kerja"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="w-full sm:w-48">
                  <Select
                    value={unitLevelFilter}
                    onChange={(e) => setUnitLevelFilter(e.target.value as 'ALL' | OpdUnit['level'])}
                    aria-label="Filter tingkat dinas"
                  >
                    <option value="ALL">Semua Tingkat</option>
                    <option value="OPD">OPD Kabupaten</option>
                    <option value="DESA">Pemerintah Desa</option>
                    <option value="KELURAHAN">Kelurahan</option>
                    <option value="INSPEKTORAT">Inspektorat</option>
                  </Select>
                </div>

                <div className="w-full sm:w-44">
                  <Select
                    value={unitStatusFilter}
                    onChange={(e) =>
                      setUnitStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
                    }
                    aria-label="Filter status unit kerja"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="ACTIVE">Aktif</option>
                    <option value="INACTIVE">Nonaktif</option>
                  </Select>
                </div>

                {hasUnitFilter && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setUnitSearch('');
                      setUnitLevelFilter('ALL');
                      setUnitStatusFilter('ALL');
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>

            <div className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
              Menampilkan <strong className="text-[#112B44]">{filteredUnits.length}</strong> dari{' '}
              {units.length} dinas / unit kerja
            </div>
          </div>

          {filteredUnits.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
              title="Dinas atau unit kerja tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau filter tingkat dan status unit."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setUnitSearch('');
                    setUnitLevelFilter('ALL');
                    setUnitStatusFilter('ALL');
                  }}
                >
                  Tampilkan Semua Dinas
                </Button>
              }
            />
          ) : (
            <>
          <table className="hidden w-full table-fixed border-collapse text-[14px] md:table">
            <thead>
              <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                <th scope="col" className="w-[34%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                  Nama Dinas / Unit Kerja
                </th>
                <th scope="col" className="w-[14%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                  Kode
                </th>
                <th scope="col" className="w-[14%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                  Tingkat
                </th>
                <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                  Status
                </th>
                <th scope="col" className="w-[26%] border-b border-[#DCE3EC] px-4 py-3.5 text-center font-bold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EC]">
              {filteredUnits.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAFC]">
                  <th scope="row" className="px-4 py-3.5 text-left font-semibold text-[#112B44]">
                    {u.name}
                  </th>
                  <td className="px-3.5 py-3.5 font-mono text-[13px] text-[#425466]">{u.code}</td>
                  <td className="px-3.5 py-3.5 text-[#425466]">{u.level}</td>
                  <td className="px-3.5 py-3.5">
                    <span className={u.isActive ? 'font-semibold text-[#077A57]' : 'text-[#5B687A]'}>
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right align-middle">
                    <div className="inline-flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                      <TableActionButton
                        intent="slate"
                        icon={
                          <Pencil
                            className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-transform duration-150 group-hover:-rotate-12 group-hover:text-[#34D399]"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        }
                        onClick={() => openEditUnit(u)}
                      >
                        Edit
                      </TableActionButton>
                      <TableActionButton
                        intent={u.isActive ? 'dangerSoft' : 'emerald'}
                        icon={
                          u.isActive ? (
                            <PowerOff
                              className="h-3.5 w-3.5 shrink-0 text-[#B91C1C] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <Power
                              className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          )
                        }
                        onClick={() => toggleUnitMut.mutate(u.id)}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </TableActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="divide-y divide-[#DCE3EC] md:hidden">
            {filteredUnits.map((u) => (
              <div key={u.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#112B44]">{u.name}</div>
                    <div className="font-mono text-[12px] text-[#5B687A]">
                      {u.code} · {u.level}
                    </div>
                  </div>
                  <span className={u.isActive ? 'text-[13px] font-semibold text-[#077A57]' : 'text-[13px] text-[#5B687A]'}>
                    {u.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <TableActionButton
                    intent="slate"
                    icon={
                      <Pencil
                        className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-colors group-hover:text-[#34D399]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    }
                    onClick={() => openEditUnit(u)}
                  >
                    Edit
                  </TableActionButton>
                  <TableActionButton
                    intent={u.isActive ? 'dangerSoft' : 'emerald'}
                    icon={
                      u.isActive ? (
                        <PowerOff
                          className="h-3.5 w-3.5 shrink-0 text-[#B91C1C] transition-colors group-hover:text-white"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      ) : (
                        <Power
                          className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-colors group-hover:text-white"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      )
                    }
                    onClick={() => toggleUnitMut.mutate(u.id)}
                  >
                    {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </TableActionButton>
                </div>
              </div>
            ))}
          </div>
            </>
          )}
        </div>
      ) : tab === 'categories' ? (
        <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
          <div className="space-y-2.5 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
            <div
              role="search"
              aria-label="Cari dan saring kategori laporan"
              className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="relative flex-1 lg:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Cari nama kategori atau dinas penanggung jawab..."
                  className="pl-10"
                  aria-label="Cari kategori laporan"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="w-full sm:w-52">
                  <Select
                    value={categorySlaFilter}
                    onChange={(e) =>
                      setCategorySlaFilter(e.target.value as 'ALL' | '24' | '48' | '72')
                    }
                    aria-label="Filter target waktu SLA"
                  >
                    <option value="ALL">Semua Target SLA</option>
                    <option value="24">SLA 24 jam</option>
                    <option value="48">SLA 48 jam</option>
                    <option value="72">SLA 72 jam</option>
                  </Select>
                </div>

                {hasCategoryFilter && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCategorySearch('');
                      setCategorySlaFilter('ALL');
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>

            <div className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
              Menampilkan <strong className="text-[#112B44]">{filteredCategories.length}</strong>{' '}
              dari {categories.length} kategori laporan
            </div>
          </div>

          {filteredCategories.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
              title="Kategori laporan tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau pilihan target waktu SLA."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCategorySearch('');
                    setCategorySlaFilter('ALL');
                  }}
                >
                  Tampilkan Semua Kategori
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[#E8EDF3]">
              {filteredCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex flex-col gap-3 p-5 text-[15px] transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-[#112B44]">{cat.name}</div>
                    <div className="text-[14px] text-[#5B687A]">
                      Dinas penanggung jawab:{' '}
                      <strong className="text-[#112B44]">{unitName(cat.defaultUnitId)}</strong> ·
                      Radius cek laporan mirip {cat.duplicateRadiusMeters} m
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <label className="text-[14px] font-medium text-[#5B687A]" htmlFor={`sla-${cat.id}`}>
                      Target waktu:
                    </label>
                    <Select
                      id={`sla-${cat.id}`}
                      value={cat.slaHours}
                      onChange={(e) =>
                        updateCatMut.mutate({
                          id: cat.id,
                          defaultUnitId: cat.defaultUnitId,
                          slaHours: Number(e.target.value) as 24 | 48 | 72,
                          duplicateRadiusMeters: cat.duplicateRadiusMeters,
                          geotagToleranceMeters: cat.geotagToleranceMeters,
                          recommendSecret: cat.recommendSecret,
                        })
                      }
                      className="w-32 font-mono"
                    >
                      <option value={24}>24 jam</option>
                      <option value={48}>48 jam</option>
                      <option value={72}>72 jam</option>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Input
            type="search"
            value={auditFilter}
            onChange={(e) => setAuditFilter(e.target.value)}
            placeholder="Cari kode tiket, nama pengguna, atau catatan aktivitas..."
          />
          <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
            <table className="hidden w-full table-fixed border-collapse text-[14px] md:table">
              <thead>
                <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                  <th scope="col" className="w-[18%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                    Waktu
                  </th>
                  <th scope="col" className="w-[22%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                    Pelaku
                  </th>
                  <th scope="col" className="w-[16%] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                    Kode Tiket
                  </th>
                  <th scope="col" className="w-[44%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                    Keterangan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {filteredLogs.slice(0, 60).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top font-mono text-[12px] text-[#5B687A]">
                      {formatWib(log.createdAt)}
                    </td>
                    <td className="px-3.5 py-3.5 align-top font-semibold text-[#112B44]">
                      {log.actorLabel}
                    </td>
                    <td className="px-3.5 py-3.5 align-top font-mono text-[12px] text-[#425466]">
                      {log.ticketCode ?? 'Sistem'}
                    </td>
                    <td className="px-4 py-3.5 align-top break-words text-[#425466]">{log.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="divide-y divide-[#DCE3EC] md:hidden">
              {filteredLogs.slice(0, 60).map((log) => (
                <div key={log.id} className="space-y-1 p-4 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#112B44]">{log.actorLabel}</span>
                    <span className="font-mono text-[12px] text-[#5B687A]">
                      {log.ticketCode ?? 'Sistem'}
                    </span>
                  </div>
                  <p className="m-0 text-[#425466]">{log.note}</p>
                  <div className="font-mono text-[11px] text-[#5B687A]">
                    {formatWib(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Akun */}
      <ModalDialog
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Tambah Akun Baru"
      >
        <div className="space-y-4 text-[15px]">
          <div>
            <label htmlFor="cu-name" className="mb-1.5 block font-semibold text-[#112B44]">
              Nama Lengkap
            </label>
            <Input
              id="cu-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Tim Lapangan Dishub 2"
            />
          </div>
          <div>
            <label htmlFor="cu-email" className="mb-1.5 block font-semibold text-[#112B44]">
              Alamat Email
            </label>
            <Input
              id="cu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="petugas@pastara.cilacap.go.id"
            />
          </div>
          <div>
            <label htmlFor="cu-role" className="mb-1.5 block font-semibold text-[#112B44]">
              Peran
            </label>
            <Select
              id="cu-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT')}
            >
              <option value="PETUGAS">Petugas Lapangan</option>
              <option value="ADMIN_UNIT">Admin Dinas / Unit</option>
              <option value="INSPEKTORAT">Auditor Inspektorat</option>
            </Select>
          </div>
          {role !== 'INSPEKTORAT' && (
            <div>
              <label htmlFor="cu-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                Dinas / Unit Kerja
              </label>
              <Select id="cu-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setCreateUserOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!name.trim() || !email.trim()}
              isLoading={createUserMut.isPending}
              onClick={() => createUserMut.mutate()}
            >
              Buat Akun
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Edit Akun */}
      <ModalDialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit Data Pengguna"
      >
        <div className="space-y-4 text-[15px]">
          <div>
            <label htmlFor="eu-name" className="mb-1.5 block font-semibold text-[#112B44]">
              Nama Lengkap
            </label>
            <Input
              id="eu-name"
              value={editUserName}
              onChange={(e) => setEditUserName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="eu-role" className="mb-1.5 block font-semibold text-[#112B44]">
              Peran
            </label>
            <Select
              id="eu-role"
              value={editUserRole}
              onChange={(e) =>
                setEditUserRole(
                  e.target.value as 'WARGA' | 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT',
                )
              }
            >
              <option value="WARGA">Warga</option>
              <option value="PETUGAS">Petugas Lapangan</option>
              <option value="ADMIN_UNIT">Admin Dinas / Unit</option>
              <option value="INSPEKTORAT">Auditor Inspektorat</option>
            </Select>
          </div>
          {(editUserRole === 'ADMIN_UNIT' || editUserRole === 'PETUGAS') && (
            <div>
              <label htmlFor="eu-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                Dinas / Unit Kerja
              </label>
              <Select
                id="eu-unit"
                value={editUserUnitId}
                onChange={(e) => setEditUserUnitId(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!editUserName.trim()}
              isLoading={updateUserMut.isPending}
              onClick={() => updateUserMut.mutate()}
            >
              Simpan Perubahan
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Tambah / Edit Dinas */}
      <ModalDialog
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title={editingUnit ? 'Edit Dinas / Unit Kerja' : 'Tambah Dinas / Unit Kerja'}
      >
        <div className="space-y-4 text-[15px]">
          <div>
            <label htmlFor="un-name" className="mb-1.5 block font-semibold text-[#112B44]">
              Nama Dinas / Unit
            </label>
            <Input
              id="un-name"
              value={unitNameInput}
              onChange={(e) => setUnitNameInput(e.target.value)}
              placeholder="Contoh: Dinas Kesehatan Kab. Cilacap"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="un-code" className="mb-1.5 block font-semibold text-[#112B44]">
                Kode Singkat
              </label>
              <Input
                id="un-code"
                value={unitCodeInput}
                onChange={(e) => setUnitCodeInput(e.target.value.toUpperCase())}
                placeholder="DINKES"
              />
            </div>
            <div>
              <label htmlFor="un-level" className="mb-1.5 block font-semibold text-[#112B44]">
                Tingkat
              </label>
              <Select
                id="un-level"
                value={unitLevelInput}
                onChange={(e) => setUnitLevelInput(e.target.value as OpdUnit['level'])}
              >
                <option value="OPD">Dinas (OPD)</option>
                <option value="KELURAHAN">Kelurahan</option>
                <option value="DESA">Pemerintah Desa</option>
                <option value="INSPEKTORAT">Inspektorat</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setUnitModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!unitNameInput.trim() || !unitCodeInput.trim()}
              isLoading={saveUnitMut.isPending}
              onClick={() => saveUnitMut.mutate()}
            >
              Simpan
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Tambah Kategori */}
      <ModalDialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Tambah Kategori Laporan"
      >
        <div className="space-y-4 text-[15px]">
          <div>
            <label htmlFor="cat-name" className="mb-1.5 block font-semibold text-[#112B44]">
              Nama Kategori
            </label>
            <Input
              id="cat-name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Contoh: Fasilitas Kesehatan & Puskesmas"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-short" className="mb-1.5 block font-semibold text-[#112B44]">
                Nama Pendek
              </label>
              <Input
                id="cat-short"
                value={catShortName}
                onChange={(e) => setCatShortName(e.target.value)}
                placeholder="Kesehatan"
              />
            </div>
            <div>
              <label htmlFor="cat-sla" className="mb-1.5 block font-semibold text-[#112B44]">
                Target Penanganan
              </label>
              <Select
                id="cat-sla"
                value={catSlaHours}
                onChange={(e) => setCatSlaHours(Number(e.target.value) as 24 | 48 | 72)}
              >
                <option value={24}>24 jam</option>
                <option value={48}>48 jam</option>
                <option value={72}>72 jam</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                Dinas Tujuan Utama
              </label>
              <Select
                id="cat-unit"
                value={catDefaultUnit}
                onChange={(e) => setCatDefaultUnit(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="cat-type" className="mb-1.5 block font-semibold text-[#112B44]">
                Tipe Lokasi
              </label>
              <Select
                id="cat-type"
                value={catIssueType}
                onChange={(e) => setCatIssueType(e.target.value as 'POINT' | 'LINEAR')}
              >
                <option value="POINT">Titik Tunggal</option>
                <option value="LINEAR">Ruas Jalan / Area</option>
              </Select>
            </div>
          </div>
          <div>
            <label htmlFor="cat-desc" className="mb-1.5 block font-semibold text-[#112B44]">
              Deskripsi Singkat
            </label>
            <Input
              id="cat-desc"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Keluhan layanan atau fasilitas kesehatan umum."
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setCatModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!catName.trim()}
              isLoading={createCatMut.isPending}
              onClick={() => createCatMut.mutate()}
            >
              Simpan Kategori
            </Button>
          </div>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
