import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { ReportCardImage } from '@/components/tickets/ReportCardImage';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { TicketLifecycleBar } from '@/components/tickets/TicketLifecycleBar';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { createInitialSeed } from '@/data/cilacapSeed';
import AdminUnitPage from '@/pages/AdminUnitPage';
import HomePage from '@/pages/HomePage';
import TrackTicketPage from '@/pages/TrackTicketPage';
import WargaDashboardPage from '@/pages/WargaDashboardPage';
import { resetSimulationData } from '@/services/mockPastaraService';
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

describe('HomePage Focused Citizen-First Beranda', () => {
  it('renders focused 2-column hero, 3-step mechanism, average OPD score summary, and 3 clean report cards', async () => {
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
    expect(screen.getByRole('button', { name: /Buat Laporan/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: /Masukkan kode tiket/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('slider', { name: /membandingkan foto sebelum dan sesudah/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Lokasi foto sesuai titik laporan/i)).not.toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Laporkan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ditangani' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Konfirmasi Warga' })).toBeInTheDocument();

    expect(
      await screen.findByRole('img', { name: /Skor Rata-Rata Kinerja Dinas:/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat Rapor Lengkap per Dinas/i })).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /Laporan Terbaru di Cilacap/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat semua di Peta/i })).toBeInTheDocument();

    // Verify all 3 recent report cards lock 16:10 frames, align titles, and gracefully handle broken images
    const recentHeading = screen.getByRole('heading', { name: /Laporan Terbaru di Cilacap/i });
    const recentSection = recentHeading.closest('section');
    expect(recentSection).toBeTruthy();

    const cardLinks = within(recentSection!).getAllByRole('link').filter((a) =>
      a.getAttribute('href')?.startsWith('/tiket/'),
    );
    expect(cardLinks.length).toBe(3);

    for (const card of cardLinks) {
      expect(card.className).toContain('min-w-0');
      expect(card.className).toContain('h-full');
      const img = within(card).getByRole('img');
      expect(img.className).toContain('absolute');
      expect(img.className).toContain('inset-0');
      expect(img.className).toContain('object-cover');
      expect(img.parentElement?.className).toContain('aspect-[16/10]');
      expect(img.parentElement?.className).toContain('shrink-0');
      const title = within(card).getByRole('heading', { level: 3 });
      expect(title.className).toContain('line-clamp-2');
      expect(title.className).toContain('min-h-[2.75rem]');
    }

    // Triggering image error on first card falls back to neutral placeholder without static road photo
    const firstImg = within(cardLinks[0]).getByRole('img');
    fireEvent.error(firstImg);
    expect(within(cardLinks[0]).getByText('Foto belum tersedia')).toBeInTheDocument();
  });

  it('ReportCardImage renders neutral placeholder when src is empty or errors and recovers on new valid src', () => {
    const { rerender } = render(
      <ReportCardImage src={null} alt="Lampu PJU Padam" className="aspect-[16/10] w-full" />,
    );

    expect(screen.getByText('Foto belum tersedia')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Lampu PJU Padam' })).not.toBeInTheDocument();

    rerender(
      <ReportCardImage
        src="/storage/reports/pju-portrait.webp"
        alt="Lampu PJU Padam"
        className="aspect-[16/10] w-full"
      />,
    );

    const img = screen.getByRole('img', { name: 'Lampu PJU Padam' });
    expect(img).toHaveAttribute('src', '/storage/reports/pju-portrait.webp');
    expect(img.className).toContain('object-cover');
    expect(img.className).toContain('object-center');

    fireEvent.error(img);
    expect(screen.getByText('Foto belum tersedia')).toBeInTheDocument();

    rerender(
      <ReportCardImage
        src="/storage/reports/pju-fixed.webp"
        alt="Lampu PJU Padam"
        className="aspect-[16/10] w-full"
      />,
    );
    expect(screen.getByRole('img', { name: 'Lampu PJU Padam' })).toHaveAttribute(
      'src',
      '/storage/reports/pju-fixed.webp',
    );
  });

  it('never renders top civic utility ribbon and pre-fills TrackTicketPage from ?code=', () => {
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

    const codeInput = screen.getByLabelText(/^Kode Tiket$/i) as HTMLInputElement;
    expect(codeInput.value).toBe('PST-SEC99');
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

  it('renders continuous row numbers, paginates rows, and resets to page 1 when search filter changes', () => {
    const seed = createInitialSeed();
    render(
      <MemoryRouter>
        <ReportsTable
          reports={seed.reports}
          categories={seed.categories}
          districts={seed.districts}
          villages={seed.villages}
          units={seed.units}
          defaultPageSize={2}
        />
      </MemoryRouter>,
    );

    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'No.' })).toBeInTheDocument();
    expect(within(table).getByText('1')).toBeInTheDocument();
    expect(within(table).getByText('2')).toBeInTheDocument();

    const thumbnails = table.querySelectorAll('img');
    expect(thumbnails.length).toBeGreaterThan(0);
    expect(thumbnails[0].className).toContain('sm:block');
    expect(thumbnails[0].className).not.toContain('xl:block');

    const nextBtn = screen.getByRole('button', { name: /Halaman berikutnya/i });
    expect(nextBtn).not.toBeDisabled();
    fireEvent.click(nextBtn);
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');
    expect(within(screen.getByRole('table')).getByText('3')).toBeInTheDocument();

    const sortSelect = screen.getByRole('combobox', { name: /Urutkan laporan/i });
    fireEvent.change(sortSelect, { target: { value: 'oldest' } });
    expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page');

    const searchInput = screen.getByRole('searchbox', { name: /Cari laporan/i });
    fireEvent.change(searchInput, { target: { value: 'PST-PJU20491' } });
    expect(within(screen.getByRole('table')).getByText('PST-PJU20491')).toBeInTheDocument();
  });
});

describe('WargaDashboardPage Redesigned Workspace Shell', () => {
  it('renders breadcrumb, collapsible sidebar toggle, KPI drill-down, recent reports panel, and paginated table', async () => {
    localStorage.removeItem('pastara_sidebar_collapsed');
    await pastaraService.login('warga@cilacap.demo', 'Pastara2027');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/warga']}>
              <WargaDashboardPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: /Dashboard Warga/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Breadcrumb/i })).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: /Navigasi samping/i });
    expect(within(sidebar).getByText('Ringkasan')).toBeInTheDocument();
    expect(within(sidebar).queryByText('WARGA PELAPOR')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Budi Santoso|Warga/i })).toHaveAttribute('href', '/profil');
    expect(
      await screen.findByRole('heading', { name: /Aktivitas & Laporan Terbaru/i }),
    ).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: /Ciutkan sidebar/i });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole('button', { name: /Lebarkan sidebar/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lebarkan sidebar/i }));

    // Interactive KPI card drill-down into filtered table
    const doneKpiBtn = screen.getByRole('button', { name: /Lihat daftar laporan: Sudah Selesai/i });
    fireEvent.click(doneKpiBtn);
    expect(await screen.findByRole('heading', { name: /Semua Tiket Saya/i })).toBeInTheDocument();
    const statusSelect = screen.getByRole('combobox', {
      name: /Filter berdasarkan status laporan/i,
    }) as HTMLSelectElement;
    expect(statusSelect.value).toBe('DONE');
    expect(screen.getByRole('button', { name: /Unduh Excel/i })).toBeInTheDocument();
  });

  it('renders Konfirmasi Warga notice as a collapsible accordion collapsed by default and persisted in localStorage', async () => {
    localStorage.removeItem('pastara_sidebar_collapsed');
    localStorage.removeItem('pastara_escrow_notice_expanded');
    await pastaraService.login('warga@cilacap.demo', 'Pastara2027');

    const renderWargaWorkspace = () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return render(
        <QueryClientProvider client={qc}>
          <AuthProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={['/warga']}>
                <WargaDashboardPage />
              </MemoryRouter>
            </ToastProvider>
          </AuthProvider>
        </QueryClientProvider>,
      );
    };

    const firstRender = renderWargaWorkspace();
    await screen.findByRole('heading', { name: /Dashboard Warga/i });

    const sidebar = screen.getByRole('complementary', { name: /Navigasi samping/i });
    const noticeToggle = within(sidebar).getByRole('button', { name: /Konfirmasi Warga/i });
    expect(noticeToggle).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(sidebar).queryByText(/Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan/i),
    ).not.toBeInTheDocument();

    // Expand accordion and verify persistence
    fireEvent.click(noticeToggle);
    expect(noticeToggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(sidebar).getByText(/Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan/i),
    ).toBeInTheDocument();
    expect(localStorage.getItem('pastara_escrow_notice_expanded')).toBe('1');

    // Remount while localStorage is '1' -> stays expanded
    firstRender.unmount();
    const secondRender = renderWargaWorkspace();
    await screen.findByRole('heading', { name: /Dashboard Warga/i });

    const remountedSidebar = screen.getByRole('complementary', { name: /Navigasi samping/i });
    const remountedToggle = within(remountedSidebar).getByRole('button', {
      name: /Konfirmasi Warga/i,
    });
    expect(remountedToggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(remountedSidebar).getByText(/Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan/i),
    ).toBeInTheDocument();

    // Collapse accordion and verify removal + persistence
    fireEvent.click(remountedToggle);
    expect(remountedToggle).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem('pastara_escrow_notice_expanded')).toBe('0');
    await waitFor(() => {
      expect(
        within(remountedSidebar).queryByText(
          /Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan/i,
        ),
      ).not.toBeInTheDocument();
    });

    secondRender.unmount();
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

  it('closes the Kelola Laporan modal automatically after successfully changing field officer', async () => {
    resetSimulationData();
    await pastaraService.login('admin.dpupr@cilacap.demo', 'Pastara2027');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { container } = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/dinas?tab=progress']}>
              <AdminUnitPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );

    const manageButtons = await screen.findAllByRole('button', { name: /Kelola/i });
    fireEvent.click(manageButtons[0]);

    const officerSelect = (await screen.findByLabelText(/Pilih petugas pengganti/i)) as HTMLSelectElement;
    const replacementOption = Array.from(officerSelect.options).find((opt) => opt.value !== '');
    expect(replacementOption).toBeTruthy();

    fireEvent.change(officerSelect, { target: { value: replacementOption!.value } });
    fireEvent.change(screen.getByPlaceholderText(/Alasan penggantian petugas/i), {
      target: { value: 'Petugas sebelumnya sedang bertugas di lokasi darurat lain.' },
    });

    const saveBtn = screen.getByRole('button', { name: /Simpan Penggantian Petugas/i });
    expect(saveBtn).not.toBeDisabled();
    fireEvent.click(saveBtn);

    await screen.findByText(/Petugas lapangan berhasil diganti\./i);

    await waitFor(() => {
      const openDialogs = container.querySelectorAll('dialog[open]');
      expect(openDialogs.length).toBe(0);
    });
  });
});

describe('ToastProvider & ModalDialog Top Layer integration', () => {
  it('promotes toast popover above open modals and re-promotes when a new modal opens', async () => {
    const showPopoverSpy = vi.fn();
    const hidePopoverSpy = vi.fn();
    const origShow = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
    const origHide = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidePopover');
    const origPopover = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'popover');

    Object.defineProperty(HTMLElement.prototype, 'popover', {
      configurable: true,
      writable: true,
      value: 'manual',
    });
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      writable: true,
      value: showPopoverSpy,
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      configurable: true,
      writable: true,
      value: hidePopoverSpy,
    });

    function Harness() {
      const { notify } = useToast();
      const [modalOpen, setModalOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => notify('Notifikasi penting', 'success')}>
            Kirim Toast
          </button>
          <button type="button" onClick={() => setModalOpen(true)}>
            Buka Modal
          </button>
          <ModalDialog open={modalOpen} onClose={() => setModalOpen(false)} title="Dialog Uji">
            <p>Isi modal</p>
          </ModalDialog>
        </div>
      );
    }

    try {
      render(
        <ToastProvider>
          <Harness />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Kirim Toast' }));
      await screen.findByText('Notifikasi penting');
      expect(showPopoverSpy).toHaveBeenCalledTimes(1);

      // Opening a modal while toast is active must re-promote toast to top of Top Layer
      fireEvent.click(screen.getByRole('button', { name: 'Buka Modal' }));
      await waitFor(() => {
        expect(showPopoverSpy).toHaveBeenCalledTimes(2);
      });
    } finally {
      if (origShow) Object.defineProperty(HTMLElement.prototype, 'showPopover', origShow);
      else delete (HTMLElement.prototype as { showPopover?: unknown }).showPopover;
      if (origHide) Object.defineProperty(HTMLElement.prototype, 'hidePopover', origHide);
      else delete (HTMLElement.prototype as { hidePopover?: unknown }).hidePopover;
      if (origPopover) Object.defineProperty(HTMLElement.prototype, 'popover', origPopover);
      else delete (HTMLElement.prototype as { popover?: unknown }).popover;
    }
  });
});
