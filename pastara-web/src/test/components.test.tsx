import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { TicketLifecycleBar } from '@/components/tickets/TicketLifecycleBar';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { createInitialSeed } from '@/data/cilacapSeed';
import AdminUnitPage from '@/pages/AdminUnitPage';
import HomePage from '@/pages/HomePage';
import { pastaraService } from '@/services/pastaraService';
import type { ReportPhoto } from '@/types/pastara';

describe('BeforeAfterSlider (FR-028, R-40)', () => {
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

    render(<BeforeAfterSlider photos={photos} currentCycle={1} geotagToleranceMeters={100} priority />);

    const slider = screen.getByRole('slider', {
      name: /membandingkan foto sebelum dan sesudah/i,
    }) as HTMLInputElement;
    expect(slider.value).toBe('50');
    fireEvent.change(slider, { target: { value: '75' } });
    expect(slider.value).toBe('75');
    expect(screen.getByText(/Peringatan lokasi: jarak foto 850 m/i)).toBeInTheDocument();
  });
});

describe('ComplianceGauge & TicketLifecycleBar', () => {
  it('renders accessible radial gauge with exact score and label', () => {
    render(
      <ComplianceGauge
        value={91}
        label="Rata-Rata Skor Layanan"
        sublabel="Lintas 8 unit dinas"
        surface="dark"
      />,
    );
    expect(
      screen.getByRole('img', { name: /Rata-Rata Skor Layanan: 91 dari 100/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('91')).toBeInTheDocument();
  });

  it('renders plain Indonesian lifecycle stages for APBD and Disputed reports', () => {
    const seed = createInitialSeed();
    const apbdReport = seed.reports.find((r) => r.status === 'BUDGET_SCHEDULED')!;
    const disputedReport = seed.reports.find((r) => r.status === 'DISPUTED')!;

    const { rerender } = render(<TicketLifecycleBar report={apbdReport} />);
    expect(screen.getByText(/Masuk Anggaran/i)).toBeInTheDocument();

    rerender(<TicketLifecycleBar report={disputedReport} />);
    expect(screen.getByText(/Diperiksa Inspektorat/i)).toBeInTheDocument();
  });
});

describe('HomePage Antislop Editorial Layout', () => {
  it('renders focused hero, case switcher, tracking form, 3-step ledger, field proof, and dark accountability band', async () => {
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

    expect(
      await screen.findByRole('heading', {
        name: /Laporkan masalah di sekitar Anda, pantau sampai tuntas/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Buat Laporan$/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(/Sudah melapor/i)).toBeInTheDocument();
    expect(
      await screen.findByRole('slider', { name: /membandingkan foto sebelum dan sesudah/i }),
    ).toBeInTheDocument();

    const drainBtn = screen.getByRole('button', { name: /^Drainase$/i });
    fireEvent.click(drainBtn);
    expect(drainBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Drainase Pasar Sidareja/i)).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Laporkan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ditangani' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Konfirmasi Warga' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bukti Penanganan Nyata di Cilacap/i })).toBeInTheDocument();
    expect(await screen.findByText(/Rata-Rata Skor Layanan/i)).toBeInTheDocument();
  });
});

describe('ReportsTable Unified Search & Status Filter', () => {
  it('filters tickets by search text and status group cleanly', () => {
    const seed = createInitialSeed();
    render(
      <MemoryRouter>
        <ReportsTable
          reports={seed.reports}
          categories={seed.categories}
          districts={seed.districts}
          villages={seed.villages}
          units={seed.units}
          showUnitColumn
        />
      </MemoryRouter>,
    );

    const statusSelect = screen.getByRole('combobox', {
      name: /Filter berdasarkan status laporan/i,
    });
    fireEvent.change(statusSelect, { target: { value: 'DONE' } });
    const table = screen.getByRole('table');
    expect(within(table).queryByText('Belum Dikerjakan')).not.toBeInTheDocument();

    fireEvent.change(statusSelect, { target: { value: 'ALL' } });
    const searchInput = screen.getByRole('searchbox', { name: /Cari laporan/i });
    fireEvent.change(searchInput, { target: { value: 'PST-PJU20491' } });
    expect(within(screen.getByRole('table')).getByText('PST-PJU20491')).toBeInTheDocument();
  });
});

describe('Optional Report Title Auto-Generation', () => {
  it('auto-generates clean title from category and location when title is omitted', async () => {
    await pastaraService.login('warga@cilacap.demo', 'Pastara2027');
    const res = await pastaraService.createReport({
      categoryId: 'cat-02',
      districtId: 'kec-cilacap-tengah',
      villageId: 'kel-sidanegara',
      latitude: -7.7165,
      longitude: 109.0154,
      addressHint: 'Jl. Gatot Subroto Depan SMPN 1',
      title: '',
      description: 'Lampu penerangan jalan padam sejak dua malam lalu dan membahayakan pengendara.',
      isSecret: false,
      photoDataUrls: ['/images/pju-cilacap.jpg'],
    });
    expect(res.report.title).toContain('Lampu & Lalu Lintas');
    expect(res.report.title).toContain('Jl. Gatot Subroto');
  });
});

describe('AdminUnitPage Escrow Guard UI (FR-024, BR-001)', () => {
  it('never renders a direct Close / Selesai button for Admin Unit and displays Logout button', async () => {
    await pastaraService.login('admin.dpupr@cilacap.demo', 'Pastara2027');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter>
              <AdminUnitPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await screen.findByText(/Kotak Masuk DPUPR Kab\. Cilacap/i);
    expect(screen.queryByRole('button', { name: /tutup tiket|tandai selesai/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Keluar/i }).length).toBeGreaterThanOrEqual(1);
  });
});
