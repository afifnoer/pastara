import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { TicketLifecycleBar } from '@/components/tickets/TicketLifecycleBar';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { createInitialSeed } from '@/data/cilacapSeed';
import AdminUnitPage from '@/pages/AdminUnitPage';
import HomePage from '@/pages/HomePage';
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

describe('HomePage Crisp Civic Daylight + 60-30-10 Beranda', () => {
  it('renders hero proof switcher, 3-step Escrow simulator, district hotspots, and quick tracker', async () => {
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
      await screen.findByRole('heading', { name: /Laporan Warga.*Tidak Pernah.*Ditutup Sepihak/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: /Masukkan kode tiket/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('slider', { name: /membandingkan foto sebelum dan sesudah/i }),
    ).toBeInTheDocument();

    // Interactive Hero Proof Switcher
    const drainSwitchBtn = screen.getByRole('button', { name: /Drainase Pasar Sidareja/i });
    fireEvent.click(drainSwitchBtn);
    expect((await screen.findAllByText('PST-DRN44821')).length).toBeGreaterThanOrEqual(2);

    // Interactive 3-Step Escrow Walkthrough
    const step3Btn = screen.getByRole('button', { name: /Persetujuan atau Hak Veto Warga/i });
    fireEvent.click(step3Btn);
    expect(await screen.findByText(/Kunci Penutupan Ada di Tangan Pelapor/i)).toBeInTheDocument();

    // District Hotspots rendered
    expect(await screen.findByText(/Hotspot Kecamatan Teraktif/i)).toBeInTheDocument();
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
