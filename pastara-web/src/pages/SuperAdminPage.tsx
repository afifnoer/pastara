import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Copy,
  FileClock,
  Lock,
  Plus,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { useToast } from '@/components/ui/Toast';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

type AdminTab = 'users' | 'units' | 'categories' | 'audit';

export default function SuperAdminPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>('users');
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT'>('PETUGAS');
  const [unitId, setUnitId] = useState('unit-dpupr');
  const [tempCreds, setTempCreds] = useState<{ email: string; tempPassword: string } | null>(null);
  const [auditFilter, setAuditFilter] = useState('');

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
      setTempCreds({ email: res.user.email, tempPassword: res.tempPassword });
      setName('');
      setEmail('');
      notify('Akun internal berhasil dibuat.', 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal membuat akun.', 'error'),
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

  const toggleUnitMut = useMutation({
    mutationFn: (id: string) => pastaraService.superAdminToggleUnitActive(id),
    onSuccess: (u) => {
      notify(`Unit ${u.name} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mengubah status unit.', 'error'),
  });

  const updateCatMut = useMutation({
    mutationFn: (input: Parameters<typeof pastaraService.superAdminUpdateCategory>[0]) =>
      pastaraService.superAdminUpdateCategory(input),
    onSuccess: (c) => {
      notify(`Parameter "${c.shortName}" diperbarui (berlaku untuk tiket baru).`, 'success');
      invalidate();
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui kategori.', 'error'),
  });

  const data = query.data;
  const units = data?.units ?? [];
  const unitName = (id: string | null) =>
    id ? (units.find((u) => u.id === id)?.name ?? '—') : '—';

  const filteredLogs = (data?.auditLogs ?? []).filter((l) => {
    if (!auditFilter.trim()) return true;
    const q = auditFilter.trim().toLowerCase();
    return (
      (l.ticketCode?.toLowerCase().includes(q) ?? false) ||
      l.actorLabel.toLowerCase().includes(q) ||
      l.note.toLowerCase().includes(q)
    );
  });

  return (
    <WorkspaceShell
      roleBadge="SUPER ADMIN"
      unitLabel="Pengelola Sistem PASTARA"
      workspaceTitle="Administrasi Sistem & Master Data"
      workspaceSubtitle="Kelola akun internal, 8 unit OPD & Pemdes, parameter SLA/radius Haversine, serta pantau jejak audit baca-saja."
      escrowNotice="Super Admin tidak memiliki wewenang mengubah atau menutup status tiket warga."
      activeNav={tab}
      onSelectNav={setTab}
      navItems={[
        {
          id: 'users',
          label: 'Pengguna Internal',
          count: data?.users.length,
          icon: <Users className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'units',
          label: 'Unit Kerja OPD',
          count: data?.units.length,
          icon: <Building2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'categories',
          label: 'Kategori & SLA',
          count: data?.categories.length,
          icon: <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'audit',
          label: 'Audit Log Sistem',
          count: data?.auditLogs.length,
          icon: <FileClock className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
      headerAction={
        tab === 'users' ? (
          <Button variant="primary" onClick={() => setCreateUserOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Tambah Akun Internal</span>
          </Button>
        ) : undefined
      }
    >
      {query.isLoading || !data ? (
        <Skeleton className="h-80 w-full" />
      ) : tab === 'users' ? (
        <div className="space-y-4">
          {tempCreds && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0D986E] bg-[#ECFDF5] px-5 py-3.5 text-sm">
              <div>
                <span className="font-bold text-[#065F46]">Password sementara (tampil sekali): </span>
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
                  notify('Kredensial sementara disalin.', 'success');
                }}
              >
                <Copy className="h-4 w-4" />
                Salin
              </Button>
            </div>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-label="Daftar pengguna"
            className="table-wrapper rounded-2xl border border-[#DDE5EE] bg-white"
          >
            <table className="civic-table text-sm">
              <thead>
                <tr className="text-[#475569]">
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-left font-semibold">Nama</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-left font-semibold">Email</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-left font-semibold">Peran</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-left font-semibold">Unit Kerja</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-left font-semibold">Status</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE5EE]">
                {data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F4F7FA]/80">
                    <th scope="row" className="px-5 py-3.5 font-semibold text-[#112B44]">{u.name}</th>
                    <td data-label="Email" className="px-4 py-3.5 font-mono text-xs text-[#475569]">{u.email}</td>
                    <td data-label="Peran" className="px-4 py-3.5 font-semibold text-[#112B44]">{u.role}</td>
                    <td data-label="Unit" className="px-4 py-3.5 text-[#475569]">{unitName(u.opdUnitId)}</td>
                    <td data-label="Status" className="px-4 py-3.5">
                      <span className={u.isActive ? 'font-semibold text-[#077A57]' : 'text-[#64748B]'}>
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td data-label="Aksi" className="px-5 py-3.5 text-right">
                      {u.role !== 'SUPER_ADMIN' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleUserMut.mutate(u.id)}
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'units' ? (
        <div className="divide-y divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white">
          {data.units.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
              <div>
                <div className="font-display font-bold text-[#112B44]">{u.name}</div>
                <div className="font-mono text-xs text-[#64748B]">
                  {u.code} · Level {u.level}
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <span className={u.isActive ? 'font-semibold text-[#077A57]' : 'text-[#64748B]'}>
                  {u.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
                <Button size="sm" variant="outline" onClick={() => toggleUnitMut.mutate(u.id)}>
                  {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'categories' ? (
        <div className="divide-y divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white">
          {data.categories.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between text-sm"
            >
              <div className="space-y-0.5">
                <div className="font-display font-bold text-[#112B44]">{cat.name}</div>
                <div className="text-xs text-[#475569]">
                  Tipe {cat.issueType === 'LINEAR' ? 'Ruas/Area' : 'Titik'} · Unit:{' '}
                  <strong className="text-[#112B44]">{unitName(cat.defaultUnitId)}</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
                <Select
                  aria-label={`SLA ${cat.name}`}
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
                  className="w-28 font-mono"
                >
                  <option value={24}>24 jam</option>
                  <option value={48}>48 jam</option>
                  <option value={72}>72 jam</option>
                </Select>
                <Input
                  type="number"
                  min={50}
                  max={999}
                  aria-label={`Radius duplikat ${cat.name}`}
                  defaultValue={cat.duplicateRadiusMeters}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (val !== cat.duplicateRadiusMeters && val >= 50 && val <= 999) {
                      updateCatMut.mutate({
                        id: cat.id,
                        defaultUnitId: cat.defaultUnitId,
                        slaHours: cat.slaHours,
                        duplicateRadiusMeters: val,
                        geotagToleranceMeters: cat.geotagToleranceMeters,
                        recommendSecret: cat.recommendSecret,
                      });
                    }
                  }}
                  className="w-24 font-mono"
                />
                <span className="text-xs font-medium text-[#64748B]">m radius</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input
              type="search"
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              placeholder="Saring kode tiket, aktor, atau keterangan aksi..."
              className="max-w-md"
            />
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Lock className="h-3.5 w-3.5 text-[#077A57]" />
              Baca-saja (insert-only, tanpa ubah/hapus)
            </span>
          </div>
          <div className="divide-y divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white">
            {filteredLogs.slice(0, 60).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1.5 px-5 py-3.5 text-sm sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {log.ticketCode && (
                      <span className="font-mono text-xs font-bold text-[#112B44]">
                        {log.ticketCode}
                      </span>
                    )}
                    <span className="text-xs font-bold text-[#077A57]">{log.actionType}</span>
                    <span className="text-xs text-[#64748B]">· {log.actorLabel}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-[#475569]">{log.note}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-[#64748B] tabular-nums">
                  {formatWib(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ModalDialog
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Tambah Akun Internal"
        description="Password sementara akan dibangkitkan otomatis dan ditampilkan satu kali."
      >
        <div className="space-y-4 text-sm">
          <div>
            <label htmlFor="nu-name" className="mb-1.5 block font-semibold text-[#112B44]">
              Nama Lengkap
            </label>
            <Input
              id="nu-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama pejabat / petugas"
            />
          </div>
          <div>
            <label htmlFor="nu-email" className="mb-1.5 block font-semibold text-[#112B44]">
              Email Resmi
            </label>
            <Input
              id="nu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="petugas@cilacap.go.id"
            />
          </div>
          <div>
            <label htmlFor="nu-role" className="mb-1.5 block font-semibold text-[#112B44]">
              Peran
            </label>
            <Select id="nu-role" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
              <option value="ADMIN_UNIT">Admin Unit Kerja</option>
              <option value="PETUGAS">Petugas Teknis Lapangan</option>
              <option value="INSPEKTORAT">Auditor Inspektorat Daerah</option>
            </Select>
          </div>
          {role !== 'INSPEKTORAT' && (
            <div>
              <label htmlFor="nu-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                Unit Kerja
              </label>
              <Select id="nu-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {units
                  .filter((u) => u.isActive)
                  .map((u) => (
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
              Simpan Akun
            </Button>
          </div>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
