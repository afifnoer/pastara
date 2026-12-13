import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  TemporaryCredentialModal,
  type TemporaryCredentialPayload,
} from '@/components/admin/TemporaryCredentialModal';

const RESET_CREDENTIAL: TemporaryCredentialPayload = {
  mode: 'reset',
  userName: 'Budi Santoso',
  userEmail: 'budi.dpupr@cilacapkab.go.id',
  roleLabel: 'Admin Dinas',
  unitName: 'Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR)',
  tempPassword: 'Pst7k2m9x9',
};

const CREATE_CREDENTIAL: TemporaryCredentialPayload = {
  mode: 'create',
  userName: 'Siti Rahayu',
  userEmail: 'siti.inspektorat@cilacapkab.go.id',
  roleLabel: 'Inspektorat',
  unitName: null,
  tempPassword: 'Psta4b8c29',
};

describe('TemporaryCredentialModal', () => {
  it('renders email, temporary password, target identity, and reset notice without ready-to-send message button', () => {
    render(
      <TemporaryCredentialModal
        credential={RESET_CREDENTIAL}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Kata Sandi Sementara Siap Digunakan')).toBeInTheDocument();
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('Admin Dinas')).toBeInTheDocument();
    expect(
      screen.getByText('Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR)'),
    ).toBeInTheDocument();
    expect(screen.getByText('budi.dpupr@cilacapkab.go.id')).toBeInTheDocument();
    expect(screen.getByTestId('temporary-password-value')).toHaveTextContent('Pst7k2m9x9');
    expect(
      screen.getByText(/seluruh sesi aktif akun ini telah dicabut/i),
    ).toBeInTheDocument();

    // Ensure the removed button is not rendered
    expect(screen.queryByRole('button', { name: /salin pesan/i })).not.toBeInTheDocument();
  });

  it('renders create-account copy and hides unit row when unitName is absent', () => {
    render(
      <TemporaryCredentialModal
        credential={CREATE_CREDENTIAL}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Akun Baru Berhasil Dibuat')).toBeInTheDocument();
    expect(screen.getByText('Siti Rahayu')).toBeInTheDocument();
    expect(screen.getByTestId('temporary-password-value')).toHaveTextContent('Psta4b8c29');
    expect(
      screen.getByText(/anjurkan pengguna mengganti sandi setelah login pertama/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Tanpa unit')).not.toBeInTheDocument();
  });

  it('copies email and password individually and invokes onCopied callback', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onCopied = vi.fn();

    render(
      <TemporaryCredentialModal
        credential={RESET_CREDENTIAL}
        onClose={vi.fn()}
        onCopied={onCopied}
      />,
    );

    await user.click(screen.getByRole('button', { name: /salin kata sandi sementara/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('Pst7k2m9x9');
    });
    expect(onCopied).toHaveBeenCalledWith('password');
    expect(screen.getByRole('button', { name: /salin kata sandi sementara/i })).toHaveTextContent(
      'Tersalin',
    );

    await user.click(screen.getByRole('button', { name: /salin email akun/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('budi.dpupr@cilacapkab.go.id');
    });
    expect(onCopied).toHaveBeenCalledWith('email');
    expect(screen.getByRole('button', { name: /salin email akun/i })).toHaveTextContent('Tersalin');
  });

  it('invokes onClose when clicking Saya Sudah Salin, Tutup', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <TemporaryCredentialModal
        credential={RESET_CREDENTIAL}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /saya sudah salin, tutup/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
