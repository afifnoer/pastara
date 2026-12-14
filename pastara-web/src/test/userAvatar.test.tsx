import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { getUserInitials } from '@/lib/userInitials';

describe('UserAvatar & getUserInitials', () => {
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
});
