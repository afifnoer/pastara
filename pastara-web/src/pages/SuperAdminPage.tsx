import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileClock,
  Inbox,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import {
  TemporaryCredentialContent,
  TemporaryCredentialModal,
  type TemporaryCredentialPayload,
} from '@/components/admin/TemporaryCredentialModal';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable, type ReportsTableSortOption } from '@/components/tickets/ReportsTable';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { buildStatusGroupCounts, type StatusGroupKey } from '@/config/statuses';
import { useTabSearchParam } from '@/lib/navigation';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import {
  PastaraApiError,
  type AdminLocationDistrict,
  type AdminLocationVillage,
  type District,
  type OpdUnit,
  type User,
  type Village,
} from '@/types/pastara';

const SUPER_ADMIN_TABS = [
  'dashboard',
  'tickets',
  'users',
  'units',
  'categories',
  'locations',
  'audit',
] as const;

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

  const [tab, setTab] = useTabSearchParam(SUPER_ADMIN_TABS, 'dashboard');
  const [tempCreds, setTempCreds] = useState<TemporaryCredentialPayload | null>(null);

  // Tickets server-mode state
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketPerPage, setTicketPerPage] = useState(10);
  const [ticketSearch, setTicketSearch] = useState('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState('');
  const [ticketStatusGroup, setTicketStatusGroup] = useState<StatusGroupKey>('ALL');
  const [ticketSort, setTicketSort] = useState<ReportsTableSortOption>('newest');

  // Users server-mode state
  const [userSearch, setUserSearch] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | User['role']>('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [userPage, setUserPage] = useState(1);

  // Units & Categories client filter state
  const [unitSearch, setUnitSearch] = useState('');
  const [unitLevelFilter, setUnitLevelFilter] = useState<'ALL' | OpdUnit['level']>('ALL');
  const [unitStatusFilter, setUnitStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [categorySearch, setCategorySearch] = useState('');
  const [categorySlaFilter, setCategorySlaFilter] = useState<'ALL' | '24' | '48' | '72'>('ALL');

  // Locations filter state
  const [locationSearch, setLocationSearch] = useState('');
  const [locationDistrictFilter, setLocationDistrictFilter] = useState<string>('ALL');

  // Audit logs server-mode state
  const [auditFilter, setAuditFilter] = useState('');
  const [debouncedAuditFilter, setDebouncedAuditFilter] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState<
    'ALL' | User['role'] | 'SYSTEM'
  >('ALL');
  const [auditPage, setAuditPage] = useState(1);

  // Create User Modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT'>('PETUGAS');
  const [unitId, setUnitId] = useState('');

  // Edit User Modal (role is immutable on backend)
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [confirmResetUser, setConfirmResetUser] = useState<User | null>(null);
  const [cachedUsersTotal, setCachedUsersTotal] = useState<number | undefined>(undefined);
  const [cachedAuditTotal, setCachedAuditTotal] = useState<number | undefined>(undefined);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState<
    'WARGA' | 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT'
  >('PETUGAS');
  const [editUserUnitId, setEditUserUnitId] = useState('');

  // Create / Edit Unit Modal (code & level are immutable on backend when editing)
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<OpdUnit | null>(null);
  const [unitNameInput, setUnitNameInput] = useState('');
  const [unitCodeInput, setUnitCodeInput] = useState('');
  const [unitLevelInput, setUnitLevelInput] = useState<OpdUnit['level']>('OPD');

  // Detail & Delete Modals (Pengguna & Dinas/Unit)
  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [detailUnitId, setDetailUnitId] = useState<string | null>(null);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState<OpdUnit | null>(null);

  // Create Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catShortName, setCatShortName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catDefaultUnit, setCatDefaultUnit] = useState('');
  const [catSlaHours, setCatSlaHours] = useState<24 | 48 | 72>(48);
  const [catIssueType, setCatIssueType] = useState<'POINT' | 'LINEAR'>('POINT');

  // Create / Edit District Modal (Tab Wilayah)
  const [districtModalOpen, setDistrictModalOpen] = useState(false);
  const [editingDistrict, setEditingDistrict] = useState<AdminLocationDistrict | null>(null);
  const [districtNameInput, setDistrictNameInput] = useState('');
  const [districtCodeInput, setDistrictCodeInput] = useState('');
  const [districtOpdUnitId, setDistrictOpdUnitId] = useState('');
  const [districtLatInput, setDistrictLatInput] = useState('');
  const [districtLngInput, setDistrictLngInput] = useState('');

  // Create / Edit Village Modal (Tab Wilayah)
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [editingVillage, setEditingVillage] = useState<AdminLocationVillage | null>(null);
  const [villageDistrictId, setVillageDistrictId] = useState('');
  const [villageNameInput, setVillageNameInput] = useState('');
  const [villageKindInput, setVillageKindInput] = useState<'DESA' | 'KELURAHAN'>('DESA');

  // Debouncers
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedTicketSearch(ticketSearch.trim());
      setTicketPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [ticketSearch]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedUserSearch(userSearch.trim());
      setUserPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [userSearch]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedAuditFilter(auditFilter.trim());
      setAuditPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [auditFilter]);

  // Core queries
  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', 'super-admin'],
    queryFn: () => pastaraService.getDashboardOverview(10),
  });

  const unitsQuery = useQuery({
    queryKey: ['super-admin-units'],
    queryFn: () => pastaraService.superAdminListUnits(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['super-admin-categories'],
    queryFn: () => pastaraService.superAdminListCategories(),
  });

  const locationsQuery = useQuery({
    queryKey: ['super-admin-locations'],
    queryFn: () => pastaraService.superAdminListLocations(),
  });

  const serverTicketSort: 'newest' | 'oldest' | 'sla' =
    ticketSort === 'oldest' ? 'oldest' : ticketSort === 'status' ? 'sla' : 'newest';

  const reportsQuery = useQuery({
    queryKey: [
      'super-admin-reports',
      ticketPage,
      ticketPerPage,
      debouncedTicketSearch,
      ticketStatusGroup,
      serverTicketSort,
    ],
    queryFn: () =>
      pastaraService.listAdminReports({
        q: debouncedTicketSearch || undefined,
        statusGroup: ticketStatusGroup === 'ALL' ? undefined : ticketStatusGroup,
        sort: serverTicketSort,
        page: ticketPage,
        perPage: ticketPerPage,
      }),
    enabled: tab === 'tickets',
    placeholderData: (prev) => prev,
  });

  const usersQuery = useQuery({
    queryKey: [
      'super-admin-users',
      debouncedUserSearch,
      userRoleFilter,
      userStatusFilter,
      userPage,
    ],
    queryFn: () =>
      pastaraService.listAdminUsers({
        q: debouncedUserSearch || undefined,
        role: userRoleFilter === 'ALL' ? undefined : userRoleFilter,
        isActive:
          userStatusFilter === 'ALL'
            ? undefined
            : userStatusFilter === 'ACTIVE',
        page: userPage,
        perPage: 20,
      }),
    placeholderData: (prev) => prev,
  });

  const auditLogsQuery = useQuery({
    queryKey: [
      'super-admin-audit-logs',
      debouncedAuditFilter,
      auditRoleFilter,
      auditPage,
    ],
    queryFn: () =>
      pastaraService.listAdminAuditLogs({
        q: debouncedAuditFilter || undefined,
        actorRole: auditRoleFilter === 'ALL' ? undefined : auditRoleFilter,
        page: auditPage,
        perPage: 20,
      }),
    enabled: tab === 'audit',
    placeholderData: (prev) => prev,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['super-admin-users'] });
    void queryClient.invalidateQueries({ queryKey: ['super-admin-units'] });
    void queryClient.invalidateQueries({ queryKey: ['super-admin-categories'] });
    void queryClient.invalidateQueries({ queryKey: ['super-admin-locations'] });
    void queryClient.invalidateQueries({ queryKey: ['super-admin-audit-logs'] });
    void queryClient.invalidateQueries({ queryKey: ['master-data'] });
  };

  // Mutations
  const createUserMut = useMutation({
    mutationFn: () =>
      pastaraService.superAdminCreateUser({
        name,
        email,
        phone: phone.trim() || null,
        role,
        opdUnitId: role === 'INSPEKTORAT' ? null : unitId,
      }),
    onSuccess: (res) => {
      const resolvedUnitName = res.user.opdUnitId
        ? ((unitsQuery.data ?? []).find((u) => u.id === res.user.opdUnitId)?.name ?? null)
        : null;
      setCreateUserOpen(false);
      setTempCreds({
        mode: 'create',
        userName: res.user.name,
        userEmail: res.user.email,
        roleLabel: ROLE_LABELS[res.user.role],
        unitName: resolvedUnitName,
        tempPassword: res.tempPassword,
      });
      setName('');
      setEmail('');
      setPhone('');
      notify('Akun baru berhasil ditambahkan.', 'success');
      invalidateAll();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal membuat akun.', 'error'),
  });

  const updateUserMut = useMutation({
    mutationFn: () =>
      pastaraService.superAdminUpdateUser({
        userId: editingUser!.id,
        name: editUserName,
        phone: editUserPhone.trim() || null,
        role: editUserRole,
        opdUnitId:
          editUserRole === 'ADMIN_UNIT' || editUserRole === 'PETUGAS' ? editUserUnitId : null,
      }),
    onSuccess: () => {
      setEditingUser(null);
      notify('Data akun berhasil diperbarui.', 'success');
      invalidateAll();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui akun.', 'error'),
  });

  const resetPwMut = useMutation({
    mutationFn: (id: string) => pastaraService.superAdminResetPassword(id),
    onSuccess: (res) => {
      const resolvedUnitName = res.user.opdUnitId
        ? ((unitsQuery.data ?? []).find((u) => u.id === res.user.opdUnitId)?.name ?? null)
        : null;
      setConfirmResetUser(null);
      setTempCreds({
        mode: 'reset',
        userName: res.user.name,
        userEmail: res.user.email,
        roleLabel: ROLE_LABELS[res.user.role],
        unitName: resolvedUnitName,
        tempPassword: res.tempPassword,
      });
      notify('Kata sandi baru berhasil dibuat.', 'success');
      invalidateAll();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mereset sandi.', 'error'),
  });

  const toggleUserMut = useMutation({
    mutationFn: (user: User) =>
      pastaraService.superAdminToggleUserActive(user.id, !user.isActive),
    onSuccess: (u) => {
      notify(`Akun ${u.name} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal mengubah status akun.',
        'error',
      ),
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
      notify(
        editingUnit ? 'Data dinas/unit diperbarui.' : 'Dinas/unit baru ditambahkan.',
        'success',
      );
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menyimpan unit kerja.',
        'error',
      ),
  });

  const toggleUnitMut = useMutation({
    mutationFn: (unit: OpdUnit) =>
      pastaraService.superAdminToggleUnitActive(unit.id, !unit.isActive),
    onSuccess: (u) => {
      notify(`Unit ${u.name} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal mengubah status unit.',
        'error',
      ),
  });

  const deleteUnitMut = useMutation({
    mutationFn: (unit: OpdUnit) => pastaraService.superAdminDeleteUnit(unit.id),
    onSuccess: (_res, unit) => {
      setConfirmDeleteUnit(null);
      setDetailUnitId(null);
      notify(`Dinas/unit ${unit.name} berhasil dihapus.`, 'success');
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menghapus dinas/unit kerja.',
        'error',
      ),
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
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menambah kategori.',
        'error',
      ),
  });

  const updateCatMut = useMutation({
    mutationFn: (input: Parameters<typeof pastaraService.superAdminUpdateCategory>[0]) =>
      pastaraService.superAdminUpdateCategory(input),
    onSuccess: (c) => {
      notify(`Pengaturan kategori "${c.shortName}" diperbarui.`, 'success');
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal memperbarui kategori.',
        'error',
      ),
  });

  const saveDistrictMut = useMutation({
    mutationFn: () => {
      const lat = districtLatInput.trim() !== '' ? Number(districtLatInput) : null;
      const lng = districtLngInput.trim() !== '' ? Number(districtLngInput) : null;
      if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) {
        throw new PastaraApiError(
          422,
          'VALIDATION_ERROR',
          'Koordinat latitude/longitude harus berupa angka yang valid.',
        );
      }
      if ((lat !== null && lng === null) || (lat === null && lng !== null)) {
        throw new PastaraApiError(
          422,
          'VALIDATION_ERROR',
          'Latitude dan longitude harus diisi bersamaan atau dikosongkan keduanya.',
        );
      }
      return editingDistrict
        ? pastaraService.superAdminUpdateDistrict({
            id: editingDistrict.id,
            name: districtNameInput,
            code: districtCodeInput,
            opdUnitId: districtOpdUnitId || null,
            lat,
            lng,
          })
        : pastaraService.superAdminCreateDistrict({
            name: districtNameInput,
            code: districtCodeInput,
            opdUnitId: districtOpdUnitId || null,
            lat,
            lng,
          });
    },
    onSuccess: () => {
      setDistrictModalOpen(false);
      setEditingDistrict(null);
      notify(
        editingDistrict ? 'Data kecamatan berhasil diperbarui.' : 'Kecamatan baru ditambahkan.',
        'success',
      );
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menyimpan data kecamatan.',
        'error',
      ),
  });

  const saveVillageMut = useMutation({
    mutationFn: () =>
      editingVillage
        ? pastaraService.superAdminUpdateVillage({
            id: editingVillage.id,
            districtId: villageDistrictId,
            name: villageNameInput,
            kind: villageKindInput,
          })
        : pastaraService.superAdminCreateVillage({
            districtId: villageDistrictId,
            name: villageNameInput,
            kind: villageKindInput,
          }),
    onSuccess: () => {
      setVillageModalOpen(false);
      setEditingVillage(null);
      notify(
        editingVillage
          ? 'Data desa/kelurahan berhasil diperbarui.'
          : 'Desa/kelurahan baru ditambahkan.',
        'success',
      );
      invalidateAll();
    },
    onError: (err) =>
      notify(
        err instanceof PastaraApiError ? err.message : 'Gagal menyimpan data desa/kelurahan.',
        'error',
      ),
  });

  // Derived data
  const units = useMemo(() => unitsQuery.data ?? [], [unitsQuery.data]);
  const activeUnits = useMemo(() => units.filter((u) => u.isActive), [units]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data?.locations]);

  const districts: District[] = useMemo(
    () =>
      locations.map((loc) => ({
        id: loc.id,
        code: loc.code,
        name: loc.name,
        opdUnitId: loc.opdUnitId,
        lat: loc.lat ?? -7.7188,
        lng: loc.lng ?? 109.0154,
      })),
    [locations],
  );

  const villages: Village[] = useMemo(
    () =>
      locations.flatMap((loc) =>
        loc.villages.map((v) => ({
          id: v.id,
          districtId: v.districtId,
          name: v.name,
          kind: v.kind,
        })),
      ),
    [locations],
  );

  const unitName = (id: string | null) =>
    id ? (units.find((u) => u.id === id)?.name ?? 'Tanpa unit') : 'Tanpa unit';

  const users = usersQuery.data?.users ?? [];
  const usersMeta = usersQuery.data?.meta;
  const reports = reportsQuery.data?.reports ?? [];
  const auditLogs = auditLogsQuery.data?.auditLogs ?? [];
  const auditMeta = auditLogsQuery.data?.meta;

  const detailUser = detailUserId ? (users.find((u) => u.id === detailUserId) ?? null) : null;
  const detailUnit = detailUnitId ? (units.find((u) => u.id === detailUnitId) ?? null) : null;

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

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    return locations
      .filter((loc) => locationDistrictFilter === 'ALL' || loc.id === locationDistrictFilter)
      .map((loc) => {
        if (!q) return loc;
        const districtMatch =
          loc.name.toLowerCase().includes(q) ||
          loc.code.toLowerCase().includes(q) ||
          (loc.opdUnitName?.toLowerCase().includes(q) ?? false);
        const matchingVillages = loc.villages.filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.kind.toLowerCase().includes(q),
        );
        if (districtMatch) return loc;
        if (matchingVillages.length > 0) {
          return { ...loc, villages: matchingVillages };
        }
        return null;
      })
      .filter((loc): loc is AdminLocationDistrict => loc !== null);
  }, [locations, locationDistrictFilter, locationSearch]);

  const hasUserFilter =
    userSearch.trim() !== '' || userRoleFilter !== 'ALL' || userStatusFilter !== 'ALL';
  const hasUnitFilter =
    unitSearch.trim() !== '' || unitLevelFilter !== 'ALL' || unitStatusFilter !== 'ALL';
  const hasCategoryFilter = categorySearch.trim() !== '' || categorySlaFilter !== 'ALL';

  const openCreateUser = () => {
    setName('');
    setEmail('');
    setPhone('');
    setRole('PETUGAS');
    setUnitId(activeUnits[0]?.id ?? units[0]?.id ?? '');
    setCreateUserOpen(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserPhone(u.phone ?? '');
    setEditUserRole(u.role === 'SUPER_ADMIN' ? 'ADMIN_UNIT' : u.role);
    setEditUserUnitId(u.opdUnitId ?? activeUnits[0]?.id ?? units[0]?.id ?? '');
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

  const openCreateCategory = () => {
    setCatName('');
    setCatShortName('');
    setCatDesc('');
    setCatDefaultUnit(activeUnits[0]?.id ?? units[0]?.id ?? '');
    setCatSlaHours(48);
    setCatIssueType('POINT');
    setCatModalOpen(true);
  };

  const openCreateDistrict = () => {
    setEditingDistrict(null);
    setDistrictNameInput('');
    setDistrictCodeInput('');
    setDistrictOpdUnitId('');
    setDistrictLatInput('');
    setDistrictLngInput('');
    setDistrictModalOpen(true);
  };

  const openEditDistrict = (loc: AdminLocationDistrict) => {
    setEditingDistrict(loc);
    setDistrictNameInput(loc.name);
    setDistrictCodeInput(loc.code);
    setDistrictOpdUnitId(loc.opdUnitId ?? '');
    setDistrictLatInput(loc.lat !== null ? String(loc.lat) : '');
    setDistrictLngInput(loc.lng !== null ? String(loc.lng) : '');
    setDistrictModalOpen(true);
  };

  const openCreateVillage = (defaultDistrictId?: string) => {
    setEditingVillage(null);
    setVillageDistrictId(defaultDistrictId ?? locations[0]?.id ?? '');
    setVillageNameInput('');
    setVillageKindInput('DESA');
    setVillageModalOpen(true);
  };

  const openEditVillage = (v: AdminLocationVillage) => {
    setEditingVillage(v);
    setVillageDistrictId(v.districtId);
    setVillageNameInput(v.name);
    setVillageKindInput(v.kind);
    setVillageModalOpen(true);
  };

  const usersTotalUnfiltered = !debouncedUserSearch && userRoleFilter === 'ALL' && userStatusFilter === 'ALL';
  const auditTotalUnfiltered = !debouncedAuditFilter && auditRoleFilter === 'ALL';

  useEffect(() => {
    if (usersTotalUnfiltered && usersMeta?.total !== undefined) {
      setCachedUsersTotal(usersMeta.total);
    }
  }, [usersTotalUnfiltered, usersMeta?.total]);

  useEffect(() => {
    if (auditTotalUnfiltered && auditMeta?.total !== undefined) {
      setCachedAuditTotal(auditMeta.total);
    }
  }, [auditTotalUnfiltered, auditMeta?.total]);

  const totalReportsCount = overviewQuery.data?.totalReports ?? reportsQuery.data?.meta.total ?? 0;
  const initialBootLoading =
    tab === 'dashboard' && overviewQuery.isLoading && !overviewQuery.data;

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
                  : tab === 'locations'
                    ? 'Kelola Wilayah (Kecamatan & Desa/Kelurahan)'
                    : 'Catatan Aktivitas Sistem'
      }
      workspaceSubtitle="Kelola akun pengguna, unit kerja OPD, kategori SLA, data wilayah Cilacap, serta pantau catatan aktivitas sistem."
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
          count: totalReportsCount,
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'users',
          group: 'Pengelolaan',
          label: 'Pengguna',
          count: cachedUsersTotal ?? (usersTotalUnfiltered ? (usersMeta?.total ?? users.length) : undefined),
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
          id: 'locations',
          group: 'Pengelolaan',
          label: 'Wilayah',
          count: locations.length,
          icon: <MapPin className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'audit',
          group: 'Pemantauan',
          label: 'Aktivitas Sistem',
          count: cachedAuditTotal ?? (auditTotalUnfiltered ? auditMeta?.total : undefined),
          icon: <FileClock className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
      headerAction={
        tab === 'users' ? (
          <Button variant="primary" onClick={openCreateUser}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Akun</span>
          </Button>
        ) : tab === 'units' ? (
          <Button variant="primary" onClick={openCreateUnit}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Dinas / Unit</span>
          </Button>
        ) : tab === 'categories' ? (
          <Button variant="primary" onClick={openCreateCategory}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Kategori</span>
          </Button>
        ) : tab === 'locations' ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => openCreateVillage()}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Tambah Desa / Kelurahan</span>
            </Button>
            <Button variant="primary" onClick={openCreateDistrict}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Tambah Kecamatan</span>
            </Button>
          </div>
        ) : undefined
      }
    >
      {initialBootLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : tab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={reports}
          overview={overviewQuery.data}
          categories={categories}
          heading="Ringkasan Sistem Kabupaten Cilacap"
          subheading="Grafik jumlah laporan per kategori dan peta warna status di seluruh wilayah."
          actionSlot={
            <Button variant="outline" onClick={() => setTab('tickets')}>
              Lihat Semua Tiket ({totalReportsCount})
            </Button>
          }
        />
      ) : tab === 'tickets' ? (
        <ReportsTable
          reports={reports}
          categories={categories}
          districts={districts}
          villages={villages}
          units={units}
          showUnitColumn
          emptyMessage="Belum ada laporan tercatat di sistem."
          serverMode={{
            meta: reportsQuery.data?.meta ?? {
              currentPage: ticketPage,
              lastPage: 1,
              perPage: ticketPerPage,
              total: reports.length,
            },
            pageSize: ticketPerPage,
            search: ticketSearch,
            statusGroup: ticketStatusGroup,
            sortBy: ticketSort,
            isLoading: reportsQuery.isFetching,
            statusCounts: buildStatusGroupCounts(
              overviewQuery.data?.countsByStatus,
              overviewQuery.data?.totalReports,
            ),
            onPageChange: setTicketPage,
            onPageSizeChange: (nextSize) => {
              setTicketPerPage(nextSize);
              setTicketPage(1);
            },
            onSearchChange: setTicketSearch,
            onStatusGroupChange: (nextGroup) => {
              setTicketStatusGroup(nextGroup);
              setTicketPage(1);
            },
            onSortChange: (nextSort) => {
              setTicketSort(nextSort);
              setTicketPage(1);
            },
          }}
        />
      ) : tab === 'users' ? (
        <div className="space-y-4">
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
                    placeholder="Cari nama, email, atau nomor HP..."
                    className="pl-10"
                    aria-label="Cari akun pengguna"
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="w-full sm:w-48">
                    <Select
                      value={userRoleFilter}
                      onChange={(e) => {
                        setUserRoleFilter(e.target.value as 'ALL' | User['role']);
                        setUserPage(1);
                      }}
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
                      onChange={(e) => {
                        setUserStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                        setUserPage(1);
                      }}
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
                        setUserPage(1);
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>

              <div className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
                Menampilkan <strong className="text-[#112B44]">{users.length}</strong> dari{' '}
                {usersMeta?.total ?? users.length} akun pengguna
                {usersMeta && usersMeta.lastPage > 1
                  ? ` (Halaman ${usersMeta.currentPage} dari ${usersMeta.lastPage})`
                  : ''}
              </div>
            </div>

            {usersQuery.isLoading && users.length === 0 ? (
              <div className="p-4">
                <Skeleton className="h-40 w-full rounded-xl" />
              </div>
            ) : users.length === 0 ? (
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
                      setUserPage(1);
                    }}
                  >
                    Tampilkan Semua Pengguna
                  </Button>
                }
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[820px] border-collapse text-[14px]">
                    <thead>
                      <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                        <th scope="col" className="min-w-[230px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                          Nama &amp; Email
                        </th>
                        <th scope="col" className="min-w-[180px] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                          Peran &amp; Dinas
                        </th>
                        <th scope="col" className="w-[96px] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold whitespace-nowrap">
                          Status
                        </th>
                        <th scope="col" className="w-[130px] border-b border-[#DCE3EC] px-4 py-3.5 text-center font-bold whitespace-nowrap">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                  <tbody className="divide-y divide-[#DCE3EC]">
                    {users.map((u) => (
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
                          <div className="inline-flex flex-nowrap items-center justify-end whitespace-nowrap">
                            <TableActionButton
                              intent="slate"
                              icon={
                                <Eye
                                  className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-transform duration-150 group-hover:scale-110 group-hover:text-[#34D399]"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                              }
                              onClick={() => setDetailUserId(u.id)}
                            >
                              Detail
                            </TableActionButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                <div className="divide-y divide-[#DCE3EC] md:hidden">
                  {users.map((u) => (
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
                      <div className="flex justify-end pt-1">
                        <TableActionButton
                          intent="slate"
                          icon={
                            <Eye
                              className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-colors group-hover:text-[#34D399]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          }
                          onClick={() => setDetailUserId(u.id)}
                        >
                          Detail
                        </TableActionButton>
                      </div>
                    </div>
                  ))}
                </div>

                {usersMeta && usersMeta.lastPage > 1 && (
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3 text-[13px] text-[#425466]">
                    <span>
                      Halaman <strong>{usersMeta.currentPage}</strong> dari {usersMeta.lastPage}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersMeta.currentPage <= 1}
                        onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Sebelumnya
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersMeta.currentPage >= usersMeta.lastPage}
                        onClick={() => setUserPage((p) => p + 1)}
                      >
                        Berikutnya
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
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
                    <option value="KECAMATAN">Pemerintah Kecamatan</option>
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
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[820px] border-collapse text-[14px]">
                  <thead>
                    <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                      <th scope="col" className="min-w-[260px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                        Nama Dinas / Unit Kerja
                      </th>
                      <th scope="col" className="w-[165px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold whitespace-nowrap">
                        Kode
                      </th>
                      <th scope="col" className="w-[125px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold whitespace-nowrap">
                        Tingkat
                      </th>
                      <th scope="col" className="w-[96px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold whitespace-nowrap">
                        Status
                      </th>
                      <th scope="col" className="w-[130px] border-b border-[#DCE3EC] px-4 py-3.5 text-center font-bold whitespace-nowrap">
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
                        <td className="px-4 py-3.5 font-mono text-[13px] whitespace-nowrap text-[#425466]">{u.code}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[#425466]">{u.level}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={u.isActive ? 'font-semibold text-[#077A57]' : 'text-[#5B687A]'}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle">
                        <div className="inline-flex flex-nowrap items-center justify-end whitespace-nowrap">
                          <TableActionButton
                            intent="slate"
                            icon={
                              <Eye
                                className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-transform duration-150 group-hover:scale-110 group-hover:text-[#34D399]"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            }
                            onClick={() => setDetailUnitId(u.id)}
                          >
                            Detail
                          </TableActionButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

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
                    <div className="flex justify-end pt-1">
                      <TableActionButton
                        intent="slate"
                        icon={
                          <Eye
                            className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-colors group-hover:text-[#34D399]"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        }
                        onClick={() => setDetailUnitId(u.id)}
                      >
                        Detail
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
                      <strong className="text-[#112B44]">
                        {cat.routeByDistrict ? 'Rute Otomatis Pemerintah Kecamatan' : unitName(cat.defaultUnitId)}
                      </strong>{' '}
                      · Radius cek laporan mirip{' '}
                      <span className="whitespace-nowrap font-mono font-semibold text-[#112B44]">
                        {cat.duplicateRadiusMeters} m
                      </span>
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
      ) : tab === 'locations' ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
            <div className="space-y-2.5 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
              <div
                role="search"
                aria-label="Cari kecamatan, desa, atau kelurahan"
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
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    placeholder="Cari nama kecamatan, kode, desa/kelurahan, atau unit..."
                    className="pl-10"
                    aria-label="Cari wilayah"
                  />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="w-full sm:w-56">
                    <Select
                      value={locationDistrictFilter}
                      onChange={(e) => setLocationDistrictFilter(e.target.value)}
                      aria-label="Filter kecamatan"
                    >
                      <option value="ALL">Semua Kecamatan ({locations.length})</option>
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {(locationSearch.trim() !== '' || locationDistrictFilter !== 'ALL') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setLocationSearch('');
                        setLocationDistrictFilter('ALL');
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>
              <div className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
                Menampilkan <strong className="text-[#112B44]">{filteredLocations.length}</strong>{' '}
                kecamatan dan{' '}
                <strong className="text-[#112B44]">
                  {filteredLocations.reduce((acc, loc) => acc + loc.villages.length, 0)}
                </strong>{' '}
                desa/kelurahan
              </div>
            </div>

            {locationsQuery.isLoading && locations.length === 0 ? (
              <div className="p-4">
                <Skeleton className="h-48 w-full rounded-xl" />
              </div>
            ) : filteredLocations.length === 0 ? (
              <EmptyState
                icon={<MapPin className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                title="Wilayah tidak ditemukan"
                description="Coba ubah kata kunci pencarian atau pilih kecamatan lain."
              />
            ) : (
              <div className="divide-y divide-[#DCE3EC]">
                {filteredLocations.map((loc) => (
                  <div key={loc.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-bold text-[#112B44]">
                            Kec. {loc.name}
                          </h3>
                          <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[12px] font-semibold text-[#475569]">
                            {loc.code || 'NO-CODE'}
                          </span>
                          {(loc.opdUnitName || loc.opdUnitId) && (
                            <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[12px] font-semibold text-[#065F46]">
                              {loc.opdUnitName ?? unitName(loc.opdUnitId)}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] text-[#64748B]">
                          Koordinat:{' '}
                          {loc.lat !== null && loc.lng !== null
                            ? `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`
                            : 'Belum diatur'}{' '}
                          · {loc.villages.length} desa/kelurahan
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openCreateVillage(loc.id)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Desa/Kelurahan
                        </Button>
                        <TableActionButton
                          intent="slate"
                          icon={
                            <Pencil
                              className="h-3.5 w-3.5 shrink-0 text-[#077A57]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          }
                          onClick={() => openEditDistrict(loc)}
                        >
                          Edit Kecamatan
                        </TableActionButton>
                      </div>
                    </div>

                    {loc.villages.length > 0 && (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {loc.villages.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2 text-[13px]"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[#112B44]">
                                {v.name}
                              </div>
                              <div className="truncate text-[12px] text-[#5B687A]">
                                {v.kind === 'KELURAHAN' ? 'Kelurahan' : 'Desa'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditVillage(v)}
                              className="shrink-0 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-[12px] font-semibold text-[#112B44] hover:border-[#112B44]"
                            >
                              Edit
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <Input
                type="search"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Cari kode tiket, nama pengguna, unit, atau catatan aktivitas..."
                className="pl-10"
              />
            </div>
            <div className="w-full sm:w-52">
              <Select
                value={auditRoleFilter}
                onChange={(e) => {
                  setAuditRoleFilter(e.target.value as 'ALL' | User['role'] | 'SYSTEM');
                  setAuditPage(1);
                }}
                aria-label="Filter peran pelaku log"
              >
                <option value="ALL">Semua Pelaku</option>
                <option value="WARGA">Warga</option>
                <option value="ADMIN_UNIT">Admin Dinas</option>
                <option value="PETUGAS">Petugas</option>
                <option value="INSPEKTORAT">Inspektorat</option>
                <option value="SUPER_ADMIN">Super Admin</option>
                <option value="SYSTEM">Sistem Otomatis</option>
              </Select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
            {auditLogsQuery.isLoading && auditLogs.length === 0 ? (
              <div className="p-4">
                <Skeleton className="h-48 w-full rounded-xl" />
              </div>
            ) : auditLogs.length === 0 ? (
              <EmptyState
                icon={<FileClock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                title="Catatan aktivitas tidak ditemukan"
                description="Coba ubah kata kunci pencarian atau filter pelaku."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] border-collapse text-[14px]">
                    <thead>
                      <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                        <th scope="col" className="w-[165px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold whitespace-nowrap">
                          Waktu
                        </th>
                        <th scope="col" className="w-[200px] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold">
                          Pelaku
                        </th>
                        <th scope="col" className="w-[148px] border-b border-[#DCE3EC] px-3.5 py-3.5 text-left font-bold whitespace-nowrap">
                          Kode Tiket
                        </th>
                        <th scope="col" className="min-w-[240px] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                  <tbody className="divide-y divide-[#DCE3EC]">
                    {auditLogs.map((log) => (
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
                        <td className="break-words px-4 py-3.5 align-top text-[#425466]">
                          {log.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                <div className="divide-y divide-[#DCE3EC] md:hidden">
                  {auditLogs.map((log) => (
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

                {auditMeta && auditMeta.lastPage > 1 && (
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3 text-[13px] text-[#425466]">
                    <span>
                      Menampilkan halaman <strong>{auditMeta.currentPage}</strong> dari{' '}
                      {auditMeta.lastPage} ({auditMeta.total} catatan)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={auditMeta.currentPage <= 1}
                        onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Sebelumnya
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={auditMeta.currentPage >= auditMeta.lastPage}
                        onClick={() => setAuditPage((p) => p + 1)}
                      >
                        Berikutnya
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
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
            <label htmlFor="cu-phone" className="mb-1.5 block font-semibold text-[#112B44]">
              Nomor HP (opsional)
            </label>
            <Input
              id="cu-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081234567890"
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
                {activeUnits.map((u) => (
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
              disabled={!name.trim() || !email.trim() || (role !== 'INSPEKTORAT' && !unitId)}
              isLoading={createUserMut.isPending}
              onClick={() => createUserMut.mutate()}
            >
              Buat Akun
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Edit Akun (role read-only sesuai kontrak backend) */}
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
            <label htmlFor="eu-phone" className="mb-1.5 block font-semibold text-[#112B44]">
              Nomor HP (opsional)
            </label>
            <Input
              id="eu-phone"
              value={editUserPhone}
              onChange={(e) => setEditUserPhone(e.target.value)}
              placeholder="081234567890"
            />
          </div>
          <div>
            <label htmlFor="eu-role" className="mb-1.5 block font-semibold text-[#112B44]">
              Peran (permanen)
            </label>
            <Select id="eu-role" value={editUserRole} disabled>
              <option value="WARGA">Warga</option>
              <option value="PETUGAS">Petugas Lapangan</option>
              <option value="ADMIN_UNIT">Admin Dinas / Unit</option>
              <option value="INSPEKTORAT">Auditor Inspektorat</option>
            </Select>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Peran akun bersifat permanen demi menjaga integritas jejak audit.
            </p>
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
                {activeUnits.map((u) => (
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

      {/* Modal Tambah / Edit Dinas (code & level read-only saat edit) */}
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
                Kode Singkat {editingUnit ? '(permanen)' : ''}
              </label>
              <Input
                id="un-code"
                value={unitCodeInput}
                disabled={Boolean(editingUnit)}
                onChange={(e) => setUnitCodeInput(e.target.value.toUpperCase())}
                placeholder="DINKES"
              />
            </div>
            <div>
              <label htmlFor="un-level" className="mb-1.5 block font-semibold text-[#112B44]">
                Tingkat {editingUnit ? '(permanen)' : ''}
              </label>
              <Select
                id="un-level"
                value={unitLevelInput}
                disabled={Boolean(editingUnit)}
                onChange={(e) => setUnitLevelInput(e.target.value as OpdUnit['level'])}
              >
                <option value="OPD">Dinas (OPD)</option>
                <option value="KECAMATAN">Pemerintah Kecamatan</option>
                <option value="INSPEKTORAT">Inspektorat</option>
              </Select>
            </div>
          </div>
          {editingUnit && (
            <p className="m-0 text-[12px] text-[#64748B]">
              Kode unit dan tingkat kelembagaan bersifat permanen setelah unit dibuat.
            </p>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setUnitModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!unitNameInput.trim() || (!editingUnit && !unitCodeInput.trim())}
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
                {activeUnits.map((u) => (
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
              disabled={!catName.trim() || !catDefaultUnit}
              isLoading={createCatMut.isPending}
              onClick={() => createCatMut.mutate()}
            >
              Simpan Kategori
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Tambah / Edit Kecamatan */}
      <ModalDialog
        open={districtModalOpen}
        onClose={() => setDistrictModalOpen(false)}
        title={editingDistrict ? 'Edit Kecamatan' : 'Tambah Kecamatan'}
      >
        <div className="space-y-4 text-[15px]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dist-name" className="mb-1.5 block font-semibold text-[#112B44]">
                Nama Kecamatan
              </label>
              <Input
                id="dist-name"
                value={districtNameInput}
                onChange={(e) => setDistrictNameInput(e.target.value)}
                placeholder="Contoh: Cilacap Tengah"
              />
            </div>
            <div>
              <label htmlFor="dist-code" className="mb-1.5 block font-semibold text-[#112B44]">
                Kode Kecamatan
              </label>
              <Input
                id="dist-code"
                value={districtCodeInput}
                onChange={(e) => setDistrictCodeInput(e.target.value.toUpperCase())}
                placeholder="330122"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dist-lat" className="mb-1.5 block font-semibold text-[#112B44]">
                Latitude Pusat (opsional)
              </label>
              <Input
                id="dist-lat"
                type="number"
                step="0.0001"
                value={districtLatInput}
                onChange={(e) => setDistrictLatInput(e.target.value)}
                placeholder="-7.7188"
              />
            </div>
            <div>
              <label htmlFor="dist-lng" className="mb-1.5 block font-semibold text-[#112B44]">
                Longitude Pusat (opsional)
              </label>
              <Input
                id="dist-lng"
                type="number"
                step="0.0001"
                value={districtLngInput}
                onChange={(e) => setDistrictLngInput(e.target.value)}
                placeholder="109.0154"
              />
            </div>
          </div>
          <div>
            <label htmlFor="dist-unit" className="mb-1.5 block font-semibold text-[#112B44]">
              Unit Kerja Kecamatan (untuk laporan CAT-05)
            </label>
            <Select
              id="dist-unit"
              value={districtOpdUnitId}
              onChange={(e) => setDistrictOpdUnitId(e.target.value)}
            >
              <option value="">— Belum terhubung ke unit —</option>
              {activeUnits
                .filter((u) => u.level === 'KECAMATAN' || u.id === districtOpdUnitId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.code})
                  </option>
                ))}
            </Select>
          </div>
          <p className="m-0 text-[12px] text-[#64748B]">
            Koordinat harus berada di rentang wilayah Kabupaten Cilacap (Lat -7.85 s.d. -7.15, Lng 108.50 s.d. 109.45).
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setDistrictModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!districtNameInput.trim() || !districtCodeInput.trim()}
              isLoading={saveDistrictMut.isPending}
              onClick={() => saveDistrictMut.mutate()}
            >
              Simpan Kecamatan
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Tambah / Edit Desa / Kelurahan */}
      <ModalDialog
        open={villageModalOpen}
        onClose={() => setVillageModalOpen(false)}
        title={editingVillage ? 'Edit Desa / Kelurahan' : 'Tambah Desa / Kelurahan'}
      >
        <div className="space-y-4 text-[15px]">
          <div>
            <label htmlFor="vil-dist" className="mb-1.5 block font-semibold text-[#112B44]">
              Kecamatan Induk
            </label>
            <Select
              id="vil-dist"
              value={villageDistrictId}
              onChange={(e) => setVillageDistrictId(e.target.value)}
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  Kec. {loc.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vil-name" className="mb-1.5 block font-semibold text-[#112B44]">
                Nama Desa / Kelurahan
              </label>
              <Input
                id="vil-name"
                value={villageNameInput}
                onChange={(e) => setVillageNameInput(e.target.value)}
                placeholder="Contoh: Sidanegara"
              />
            </div>
            <div>
              <label htmlFor="vil-kind" className="mb-1.5 block font-semibold text-[#112B44]">
                Jenis Wilayah
              </label>
              <Select
                id="vil-kind"
                value={villageKindInput}
                onChange={(e) => setVillageKindInput(e.target.value as 'DESA' | 'KELURAHAN')}
              >
                <option value="DESA">Desa</option>
                <option value="KELURAHAN">Kelurahan</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setVillageModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!villageDistrictId || !villageNameInput.trim()}
              isLoading={saveVillageMut.isPending}
              onClick={() => saveVillageMut.mutate()}
            >
              Simpan Wilayah
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Detail Pengguna */}
      <ModalDialog
        open={Boolean(detailUser)}
        onClose={() => setDetailUserId(null)}
        title="Detail Akun Pengguna"
        description={detailUser ? `${detailUser.name} · ${ROLE_LABELS[detailUser.role]}` : undefined}
        className="w-[min(520px,calc(100vw-32px))]"
      >
        {detailUser && (
          <div className="space-y-5 text-[14px]">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3">
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#112B44]">{detailUser.name}</div>
                <div className="break-all font-mono text-[12.5px] text-[#5B687A]">
                  {detailUser.email}
                </div>
              </div>
              <span
                className={
                  detailUser.isActive
                    ? 'inline-flex items-center rounded-full border border-[#0D986E]/30 bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#077A57]'
                    : 'inline-flex items-center rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#475569]'
                }
              >
                {detailUser.isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#EEF2F6] bg-white px-3.5 py-2.5">
                <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Peran
                </dt>
                <dd className="mt-0.5 font-semibold text-[#112B44]">
                  {ROLE_LABELS[detailUser.role]}
                </dd>
              </div>
              <div className="rounded-lg border border-[#EEF2F6] bg-white px-3.5 py-2.5">
                <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Dinas / Unit Kerja
                </dt>
                <dd className="mt-0.5 font-semibold text-[#112B44]">
                  {unitName(detailUser.opdUnitId)}
                </dd>
              </div>
              <div className="rounded-lg border border-[#EEF2F6] bg-white px-3.5 py-2.5">
                <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Nomor HP
                </dt>
                <dd className="mt-0.5 font-mono text-[13px] font-semibold text-[#112B44]">
                  {detailUser.phone || 'Belum diisi'}
                </dd>
              </div>
              <div className="rounded-lg border border-[#EEF2F6] bg-white px-3.5 py-2.5">
                <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Terdaftar
                </dt>
                <dd className="mt-0.5 text-[13px] font-medium text-[#425466]">
                  {detailUser.createdAt ? formatWib(detailUser.createdAt) : '-'}
                </dd>
              </div>
            </dl>

            {detailUser.role === 'SUPER_ADMIN' ? (
              <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] px-4 py-3 text-[13px] text-[#425466]">
                Akun Super Admin dilindungi dan tidak dapat dinonaktifkan atau direset sandi dari daftar pengguna.
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const target = detailUser;
                    setDetailUserId(null);
                    openEditUser(target);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const target = detailUser;
                    setDetailUserId(null);
                    setConfirmResetUser(target);
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                  <span>Reset Sandi</span>
                </Button>
                <Button
                  size="sm"
                  variant={detailUser.isActive ? 'dangerOutline' : 'emerald'}
                  isLoading={toggleUserMut.isPending}
                  onClick={() => toggleUserMut.mutate(detailUser)}
                >
                  {detailUser.isActive ? (
                    <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{detailUser.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                </Button>
              </div>
            )}
          </div>
        )}
      </ModalDialog>

      {/* Modal Detail Dinas / Unit Kerja */}
      <ModalDialog
        open={Boolean(detailUnit)}
        onClose={() => setDetailUnitId(null)}
        title="Detail Dinas / Unit Kerja"
        description={detailUnit ? `${detailUnit.code} · ${detailUnit.level}` : undefined}
        className="w-[min(540px,calc(100vw-32px))]"
      >
        {detailUnit && (() => {
          const activeReportsCount = detailUnit.activeReportsCount ?? 0;
          const completedReportsCount =
            detailUnit.completedReportsCount ??
            Math.max(0, (detailUnit.reportsCount ?? 0) - activeReportsCount);
          const canDeleteUnit = activeReportsCount === 0;

          return (
            <div className="space-y-5 text-[14px]">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
                <div className="min-w-0 space-y-1">
                  <div className="text-[15.5px] font-bold text-[#112B44]">{detailUnit.name}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5B687A]">
                    <span className="rounded bg-[#EBF1F6] px-2 py-0.5 font-mono font-bold text-[#112B44]">
                      {detailUnit.code}
                    </span>
                    <span>Tingkat: {detailUnit.level}</span>
                  </div>
                </div>
                <span
                  className={
                    detailUnit.isActive
                      ? 'inline-flex items-center rounded-full border border-[#0D986E]/30 bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#077A57]'
                      : 'inline-flex items-center rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#475569]'
                  }
                >
                  {detailUnit.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              {detailUnit.description && (
                <p className="m-0 text-[13.5px] leading-relaxed text-[#425466]">
                  {detailUnit.description}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-3 text-center">
                  <div className="font-display text-xl font-extrabold text-[#112B44]">
                    {detailUnit.usersCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                    Akun Terhubung
                  </div>
                </div>
                <div
                  className={
                    activeReportsCount > 0
                      ? 'rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-3 text-center'
                      : 'rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-3 text-center'
                  }
                >
                  <div
                    className={
                      activeReportsCount > 0
                        ? 'font-display text-xl font-extrabold text-[#B45309]'
                        : 'font-display text-xl font-extrabold text-[#077A57]'
                    }
                  >
                    {activeReportsCount}
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                    Belum Selesai
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-3 text-center">
                  <div className="font-display text-xl font-extrabold text-[#077A57]">
                    {completedReportsCount}
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                    Sudah Selesai
                  </div>
                </div>
              </div>

              {canDeleteUnit ? (
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-[13px] text-[#065F46]">
                  Seluruh laporan pada dinas ini sudah terselesaikan. Dinas memenuhi syarat untuk dihapus jika sudah tidak beroperasi.
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span>
                    Dinas ini belum dapat dihapus karena masih memiliki{' '}
                    <strong className="text-[#112B44]">{activeReportsCount} laporan yang belum selesai</strong>.
                    Selesaikan atau alihkan semua laporan aktif terlebih dahulu.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
                <Button
                  size="sm"
                  variant="danger"
                  disabled={!canDeleteUnit}
                  title={
                    canDeleteUnit
                      ? 'Hapus dinas ini dari pengelolaan aktif'
                      : `Tidak dapat dihapus karena masih ada ${activeReportsCount} laporan belum selesai`
                  }
                  onClick={() => setConfirmDeleteUnit(detailUnit)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus Dinas</span>
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const target = detailUnit;
                      setDetailUnitId(null);
                      openEditUnit(target);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={detailUnit.isActive ? 'dangerOutline' : 'emerald'}
                    isLoading={toggleUnitMut.isPending}
                    onClick={() => toggleUnitMut.mutate(detailUnit)}
                  >
                    {detailUnit.isActive ? (
                      <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{detailUnit.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
      </ModalDialog>

      {/* Confirm Delete Unit Modal */}
      <ModalDialog
        open={Boolean(confirmDeleteUnit)}
        onClose={() => setConfirmDeleteUnit(null)}
        title="Konfirmasi Hapus Dinas / Unit"
        description={
          confirmDeleteUnit
            ? `Hapus ${confirmDeleteUnit.name} (${confirmDeleteUnit.code}) dari daftar dinas aktif.`
            : undefined
        }
      >
        {confirmDeleteUnit && (
          <div className="space-y-4 text-[14px] text-[#425466]">
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[13.5px] text-[#991B1B]">
              Dinas <strong className="text-[#112B44]">{confirmDeleteUnit.name}</strong> akan
              dihapus secara lembut (arsip) dari daftar pengelolaan aktif dan tidak lagi menerima
              laporan baru. Riwayat laporan yang sudah selesai dan catatan audit tetap tersimpan aman.
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <Button variant="outline" onClick={() => setConfirmDeleteUnit(null)}>
                Batal
              </Button>
              <Button
                variant="danger"
                isLoading={deleteUnitMut.isPending}
                onClick={() => deleteUnitMut.mutate(confirmDeleteUnit)}
              >
                Ya, Hapus Dinas
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Confirm & Result Reset Password Modal (transisi in-place tanpa flicker) */}
      <ModalDialog
        open={Boolean(confirmResetUser || tempCreds?.mode === 'reset')}
        onClose={() => {
          setConfirmResetUser(null);
          if (tempCreds?.mode === 'reset') {
            setTempCreds(null);
          }
        }}
        title={
          tempCreds?.mode === 'reset'
            ? 'Kata Sandi Sementara Siap Digunakan'
            : 'Konfirmasi Reset Kata Sandi'
        }
        description={
          tempCreds?.mode === 'reset'
            ? 'Kata sandi lama telah diganti. Segera salin dan serahkan kata sandi baru ini kepada pemilik akun.'
            : confirmResetUser
              ? `Buat kata sandi sementara baru untuk ${confirmResetUser.name} (${confirmResetUser.email}).`
              : undefined
        }
        allowLightDismiss={tempCreds?.mode !== 'reset'}
        className="w-[min(92vw,520px)]"
      >
        {tempCreds?.mode === 'reset' ? (
          <TemporaryCredentialContent
            credential={tempCreds}
            onClose={() => setTempCreds(null)}
            onCopied={(field) =>
              notify(
                field === 'password'
                  ? 'Kata sandi sementara berhasil disalin.'
                  : 'Email akun berhasil disalin.',
                'success',
              )
            }
            onCopyError={() =>
              notify('Gagal menyalin ke clipboard. Silakan salin secara manual.', 'error')
            }
          />
        ) : confirmResetUser ? (
          <div className="space-y-4 text-[14px] text-[#425466]">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[13.5px] text-[#92400E]">
              Kata sandi lama akun <strong className="text-[#112B44]">{confirmResetUser.email}</strong> akan
              langsung diganti dengan kata sandi sementara acak dan seluruh sesi aktifnya akan dicabut.
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <Button variant="outline" onClick={() => setConfirmResetUser(null)}>
                Batal
              </Button>
              <Button
                variant="primary"
                isLoading={resetPwMut.isPending}
                onClick={() => resetPwMut.mutate(confirmResetUser.id)}
              >
                Ya, Reset Sandi
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Create Account Temporary Credential Result Modal */}
      <TemporaryCredentialModal
        credential={tempCreds?.mode === 'create' ? tempCreds : null}
        onClose={() => setTempCreds(null)}
        onCopied={(field) =>
          notify(
            field === 'password'
              ? 'Kata sandi sementara berhasil disalin.'
              : 'Email akun berhasil disalin.',
            'success',
          )
        }
        onCopyError={() =>
          notify('Gagal menyalin ke clipboard. Silakan salin secara manual.', 'error')
        }
      />
    </WorkspaceShell>
  );
}
