import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { getUserInitials } from '@/lib/userInitials';
import ProfilePage from '@/pages/ProfilePage';
import { mockPastaraService, resetSimulationData } from '@/services/mockPastaraService';
import { PastaraApiError } from '@/types/pastara';

describe('UserAvatar, mock validation & ProfilePage avatar flow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('computes clean two-letter initials for names', () => {
    expect(getUserInitials('Warga Pelapor Uji')).toBe('WU');
    expect(getUserInitials('Budi')).toBe('BU');
    expect(getUserInitials('')).toBe('PS');
  });

  it('renders initials when avatarUrl is null and renders image when avatarUrl is provided', () => {
    const { rerender } = render(<UserAvatar name="Budi Santoso" avatarUrl={null} />);

    expect(screen.getByText('BS')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();

    rerender(
      <UserAvatar
        name="Budi Santoso"
        avatarUrl="http://127.0.0.1:8000/storage/avatars/1/demo.webp"
      />,
    );

    const img = screen.getByRole('img', { name: /Foto profil Budi Santoso/i });
    expect(img.getAttribute('src')).toBe('http://127.0.0.1:8000/storage/avatars/1/demo.webp');

    // Falls back gracefully to initials when image fails to load
    fireEvent.error(img);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('BS')).toBeTruthy();
  });

  it('rejects invalid MIME types and oversized files in mockPastaraService.uploadProfileAvatar', async () => {
    resetSimulationData();
    await mockPastaraService.login('warga@cilacap.demo', 'Pastara2027');

    const badMime = new File(['not-an-image'], 'payload.txt', { type: 'text/plain' });
    await expect(mockPastaraService.uploadProfileAvatar(badMime)).rejects.toBeInstanceOf(
      PastaraApiError,
    );

    const tooLarge = new File([new Uint8Array(2 * 1024 * 1024 + 10)], 'huge.jpg', {
      type: 'image/jpeg',
    });
    await expect(mockPastaraService.uploadProfileAvatar(tooLarge)).rejects.toBeInstanceOf(
      PastaraApiError,
    );
  });

  it('renders single banner avatar controls without duplication, preserves unsaved name on upload, and supports removal', async () => {
    resetSimulationData();
    await mockPastaraService.login('warga@cilacap.demo', 'Pastara2027');

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/profil']}>
          <ToastProvider>
            <AuthProvider>
              <ProfilePage />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const nameInput = (await screen.findByLabelText(/Nama Lengkap/i)) as HTMLInputElement;

    // Duplicate avatar block inside Data Pribadi and corner camera icon button must not exist
    expect(screen.queryByText('Foto Profil')).toBeNull();
    expect(screen.queryByRole('button', { name: /Ubah foto profil/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Unggah Foto/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Hapus$/i })).toBeNull();

    fireEvent.change(nameInput, { target: { value: 'Budi Santoso Diedit' } });
    expect(nameInput.value).toBe('Budi Santoso Diedit');

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = new File(['fake-jpg-bytes'], 'avatar.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      // Exactly 2 avatar images: WorkspaceShell topbar + Profile Identity Banner (no duplicate in form card)
      const imgs = screen.getAllByRole('img', { name: /Foto profil/i });
      expect(imgs.length).toBe(2);
      expect(screen.getByRole('button', { name: /Ganti Foto/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /^Hapus$/i })).toBeTruthy();
    });

    // Unsaved edits in Nama Lengkap must NOT be wiped by avatar update
    expect(nameInput.value).toBe('Budi Santoso Diedit');

    // Removing avatar restores initials and switches button label back to Unggah Foto
    fireEvent.click(screen.getByRole('button', { name: /^Hapus$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('img', { name: /Foto profil/i })).toBeNull();
      expect(screen.getByRole('button', { name: /Unggah Foto/i })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /^Hapus$/i })).toBeNull();
    });
  });
});
