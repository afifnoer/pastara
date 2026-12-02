import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { TicketLifecycleBar } from '@/components/tickets/TicketLifecycleBar';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { createInitialSeed } from '@/data/cilacapSeed';
import AdminUnitPage from '@/pages/AdminUnitPage';
import HomePage from '@/pages/HomePage';
import TrackTicketPage from '@/pages/TrackTicketPage';
import { pastaraService } from '@/services/pastaraService';
import type { ReportPhoto } from '@/types/pastara';

describe('BeforeAfterSlider (FR-028, NFR-013)', () => {
  it('updates comparison slider via range input and renders geotag warning when flagged', () => {
    const photos: ReportPhoto[] = [
      {
        id: 'b1',
        reportId: 'r1',
        type: 'BEFORE',
        cycle: 1,
        sequence: 1,
        url: '/images/pju-cilacap.jpg',
        uploadedAt: new Date().toISOString(),
      },
      {
        id: 'a1',
        reportId: 'r1',
        type: 'AFTER',
        cycle: 1,
        sequence: 1,
        url: '/images/pju-after.jpg',
        distanceMeters: 850,
        geotagWarning: true,
        uploadedAt: new Date().toISOString(),
      },
    ];

    render(<BeforeAfterSlider photos={photos} currentCycle={1} geotagToleranceMeters={100} />);

    const slider = screen.getByRole('slider', {
      name: /membandingkan foto sebelum dan sesudah/i,
    }) as HTMLInputElement;
    expect(slider.value).toBe('50');
    fireEvent.change(slider, { target: { value: '75' } });
    expect(slider.value).toBe('75');
    expect(screen.getByText(/Peringatan lokasi: jarak foto 850 m/i)).toBeInTheDocument();
  });
});

describe('ComplianceGauge & TicketLifecycleBar (Visual Brand Components)', () => {
  it('renders accessible radial gauge with exact score and label', () => {
    render(
      <ComplianceGauge
        value={91}
        label="Rata-rata Skor Kabupaten"
        sublabel="Lintas 8 unit OPD"
        tone="emerald"
      />,
    );
    expect(
      screen.getByRole('img', { name: /Rata-rata Skor Kabupaten: 91 dari 100/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('91')).toBeInTheDocument();
  });

  it('renders lifecycle stages accurately for Escrow, APBD, and Disputed reports', () => {
    const seed = createInitialSeed();
    const apbdReport = seed.reports.find((r) => r.status === 'BUDGET_SCHEDULED')!;
    const disputedReport = seed.reports.find((r) => r.status === 'DISPUTED')!;

    const { rerender } = render(<TicketLifecycleBar report={apbdReport} />);
    expect(screen.getByText(/Jalur 2 · Terjadwal APBD/i)).toBeInTheDocument();

    rerender(<TicketLifecycleBar report={disputedReport} />);
    expect(screen.getByText(/Sengketa · Sidang Inspektorat/i)).toBeInTheDocument();
  });
});

describe('HomePage Focused Citizen-First Beranda', () => {
  it('renders focused hero, 3-step mechanism, average OPD score summary, and 3 clean report cards', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <HomePage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    // 1. Focused 2-column Hero: single core message, one primary CTA, quick-track, and clean Before-After slider
    expect(
      await screen.findByRole('heading', { name: /Laporan Warga.*Tidak Pernah.*Ditutup Sepihak/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Buat Laporan/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: /Masukkan kode tiket/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('slider', { name: /membandingkan foto sebelum dan sesudah/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buka Peta Cilacap/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Geotag Haversine/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Lokasi foto tervalidasi/i)).not.toBeInTheDocument();

    // 2. Simplified 3-step mechanism: Laporkan -> Ditangani -> Konfirmasi Warga
    expect(screen.getByRole('heading', { name: 'Laporkan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ditangani' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Konfirmasi Warga' })).toBeInTheDocument();

    // 3. Citizen-friendly average OPD score summary (without technical chart or old simulator)
    expect(
      await screen.findByRole('img', { name: /Skor Rata-Rata Kinerja Dinas:/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat Rapor Lengkap per Dinas/i })).toBeInTheDocument();
    expect(screen.queryByText(/Simulasi Status Tiket/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hotspot Kecamatan Teraktif/i)).not.toBeInTheDocument();

    // 4. Clean recent reports section with link to map
    expect(screen.getByRole('heading', { name: /Laporan Terbaru di Cilacap/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat semua di Peta/i })).toBeInTheDocument();
  });

  it('never renders the top civic utility ribbon across public routes and pre-fills TrackTicketPage from ?code=', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    for (const route of ['/', '/rapor-opd', '/lacak']) {
      const { unmount } = render(
        <QueryClientProvider client={qc}>
          <AuthProvider>
            <MemoryRouter initialEntries={[route]}>
              <AppShell>
                <div>Konten Halaman</div>
              </AppShell>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>,
      );

      expect(screen.queryByText(/24 Kecamatan Terhubung/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Escrow Citizen Sign-Off 72 Jam Aktif/i)).not.toBeInTheDocument();
      unmount();
    }

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/lacak?code=pst-sec99']}>
            <TrackTicketPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    const codeInput = screen.getByLabelText(/Kode Tiket/i) as HTMLInputElement;
    expect(codeInput.value).toBe('PST-SEC99');
  });
});

describe('AdminUnitPage Escrow Guard UI (FR-024, BR-001)', () => {
  it('never renders a direct Close / Selesai button for Admin Unit', async () => {
    await pastaraService.login('admin.dpupr@cilacap.demo', 'Pastara2027');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <AdminUnitPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    await screen.findByText(/Kotak Masuk DPUPR Kab\. Cilacap/i);
    expect(screen.queryByRole('button', { name: /tutup tiket|tandai selesai/i })).not.toBeInTheDocument();
  });
});
