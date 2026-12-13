import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { clearGeocodeCache } from '@/lib/locationResolver';
import CreateReportPage from '@/pages/CreateReportPage';

vi.mock('@/components/map/CilacapMap', () => ({
  CilacapMap: ({
    pickLocation,
    onPickLocation,
    accuracyMeters,
    showBoundary,
  }: {
    pickLocation?: { lat: number; lng: number } | null;
    onPickLocation?: (coords: { lat: number; lng: number }) => void;
    accuracyMeters?: number | null;
    showBoundary?: boolean;
  }) => (
    <div
      data-testid="mock-cilacap-map"
      data-lat={pickLocation?.lat ?? ''}
      data-lng={pickLocation?.lng ?? ''}
      data-accuracy={accuracyMeters ?? ''}
      data-show-boundary={showBoundary ? 'true' : 'false'}
    >
      <button
        type="button"
        onClick={() => onPickLocation?.({ lat: -7.6845, lng: 109.0352 })}
      >
        Simulasi Klik Cilacap Utara
      </button>
    </div>
  ),
}));

function renderCreateReportPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/lapor']}>
            <CreateReportPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

async function advanceToLocationStep(user: ReturnType<typeof userEvent.setup>) {
  const catBtn = await screen.findByRole('button', { name: /Jalan & Jembatan Rusak/i });
  await user.click(catBtn);
  await user.click(screen.getByRole('button', { name: /Lanjutkan/i }));
  await screen.findByLabelText('Kecamatan');
}

describe('CreateReportPage geolocation & Cilacap region sync (E2E UI)', () => {
  afterEach(() => {
    clearGeocodeCache();
    vi.restoreAllMocks();
  });

  it('succeeds when GPS is inside Cilacap (Majenang / Desa Sadabumi) and auto-syncs Kecamatan & Desa', async () => {
    const user = userEvent.setup();

    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: -7.2995,
          longitude: 108.7634,
          accuracy: 20,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
    });

    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          address: {
            municipality: 'Kecamatan Majenang',
            village: 'Sadabumi',
            county: 'Kabupaten Cilacap',
            state: 'Jawa Tengah',
            country_code: 'id',
          },
        }),
      }),
    );

    renderCreateReportPage();
    await advanceToLocationStep(user);

    const districtSelect = screen.getByLabelText('Kecamatan') as HTMLSelectElement;
    const villageSelect = screen.getByLabelText('Desa / Kelurahan') as HTMLSelectElement;
    expect(districtSelect.value).toBe('kec-cilacap-tengah');
    expect(villageSelect.value).toBe('kel-sidanegara');

    await user.click(screen.getByRole('button', { name: /Gunakan Lokasi Saya/i }));

    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }),
    );

    await waitFor(() => {
      expect(districtSelect.value).toBe('kec-majenang');
      expect(villageSelect.value).toBe('des-sadabumi');
    });

    expect(screen.getByText(/-7\.2995,\s*108\.7634/)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Akurasi lokasi perangkat: ±20 m. Wilayah disesuaikan ke Desa Sadabumi, Kec. Majenang.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId('mock-cilacap-map')).toHaveAttribute('data-show-boundary', 'true');
    expect(screen.getByTestId('mock-cilacap-map')).toHaveAttribute('data-accuracy', '20');
    expect(
      screen.queryByText(/Lokasi tidak sesuai — di luar jangkauan/i),
    ).not.toBeInTheDocument();
  });

  it('allows advancing to Step 3 after locating inside Cilacap (Binangun / Widarapayung)', async () => {
    const user = userEvent.setup();

    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: vi.fn((success: PositionCallback) => {
          success({
            coords: {
              latitude: -7.6842,
              longitude: 109.2661,
              accuracy: 15,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          } as GeolocationPosition);
        }),
      },
      configurable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          address: {
            municipality: 'Binangun',
            village: 'Widara Payung',
            county: 'Cilacap',
            state: 'Jawa Tengah',
            country_code: 'id',
          },
        }),
      }),
    );

    renderCreateReportPage();
    await advanceToLocationStep(user);

    await user.click(screen.getByRole('button', { name: /Gunakan Lokasi Saya/i }));

    await waitFor(() => {
      expect((screen.getByLabelText('Kecamatan') as HTMLSelectElement).value).toBe('kec-binangun');
      expect((screen.getByLabelText('Desa / Kelurahan') as HTMLSelectElement).value).toBe(
        'des-widarapayung',
      );
    });

    await user.click(screen.getByRole('button', { name: /Lanjutkan/i }));

    expect(
      await screen.findByText(/Foto Kondisi Awal \(wajib 1–3 foto/i),
    ).toBeInTheDocument();
  });

  it('shows out-of-range alert and preserves Cilacap dropdown when GPS is in Ajibarang (Banyumas)', async () => {
    const user = userEvent.setup();

    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: vi.fn((success: PositionCallback) => {
          success({
            coords: {
              latitude: -7.4087,
              longitude: 109.0801,
              accuracy: 50000,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          } as GeolocationPosition);
        }),
      },
      configurable: true,
    });

    renderCreateReportPage();
    await advanceToLocationStep(user);

    const districtSelect = screen.getByLabelText('Kecamatan') as HTMLSelectElement;
    const villageSelect = screen.getByLabelText('Desa / Kelurahan') as HTMLSelectElement;

    await user.click(screen.getByRole('button', { name: /Gunakan Lokasi Saya/i }));

    const warningAlert = await screen.findByRole('alert');
    expect(warningAlert).toHaveTextContent('Lokasi tidak sesuai — di luar jangkauan');
    expect(warningAlert).toHaveTextContent('-7.4087, 109.0801');
    expect(districtSelect.value).toBe('kec-cilacap-tengah');
    expect(villageSelect.value).toBe('kel-sidanegara');
  });
});
