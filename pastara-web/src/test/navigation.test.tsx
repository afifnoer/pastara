import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TableDetailLink } from '@/components/tickets/TableActionButtons';
import {
  buildTicketLinkState,
  resolveTicketBackNavigation,
  useTabSearchParam,
} from '@/lib/navigation';

const ADMIN_TABS = ['dashboard', 'all', 'verify'] as const;

function MockAdminWorkspace() {
  const [tab, setTab] = useTabSearchParam(ADMIN_TABS, 'dashboard');
  return (
    <div>
      <button type="button" onClick={() => setTab('dashboard')}>
        Dashboard
      </button>
      <button type="button" onClick={() => setTab('all')}>
        Semua Tiket
      </button>
      <div data-testid="active-tab">{tab}</div>
      {tab === 'all' && <TableDetailLink to="/tiket/PST-DEMO001" />}
    </div>
  );
}

function MockTicketDetail() {
  const location = useLocation();
  const navigate = useNavigate();
  const backNav = resolveTicketBackNavigation(location.state);

  return (
    <div>
      <h1>Detail Tiket</h1>
      <Link to={backNav.to}>{backNav.label}</Link>
      <button type="button" onClick={() => navigate(-1)}>
        Browser Back
      </button>
    </div>
  );
}

describe('navigation helpers & admin back navigation', () => {
  it('resolves safe context-aware back targets and rejects unsafe external origins', () => {
    expect(resolveTicketBackNavigation({ from: '/admin-unit?tab=all' })).toEqual({
      to: '/admin-unit?tab=all',
      label: 'Kembali ke Daftar Laporan',
    });
    expect(resolveTicketBackNavigation({ from: '/super-admin?tab=tickets' })).toEqual({
      to: '/super-admin?tab=tickets',
      label: 'Kembali ke Daftar Laporan',
    });
    expect(resolveTicketBackNavigation({ from: '/inspektorat?tab=overdue' })).toEqual({
      to: '/inspektorat?tab=overdue',
      label: 'Kembali ke Daftar Laporan',
    });
    expect(resolveTicketBackNavigation({ from: '/petugas?tab=all' })).toEqual({
      to: '/petugas?tab=all',
      label: 'Kembali ke Daftar Tugas',
    });
    expect(resolveTicketBackNavigation({ from: '/warga?tab=own' })).toEqual({
      to: '/warga?tab=own',
      label: 'Kembali ke Daftar Laporan',
    });
    expect(resolveTicketBackNavigation({ from: '/peta?district=5' })).toEqual({
      to: '/peta?district=5',
      label: 'Kembali ke Peta Cilacap',
    });
    expect(resolveTicketBackNavigation({ from: '/lacak' })).toEqual({
      to: '/lacak',
      label: 'Kembali ke Lacak Laporan',
    });

    // Fallbacks for missing or unsafe values
    expect(resolveTicketBackNavigation(null)).toEqual({
      to: '/peta',
      label: 'Kembali ke Peta Cilacap',
    });
    expect(resolveTicketBackNavigation({ from: 'https://evil.example/admin-unit' })).toEqual({
      to: '/peta',
      label: 'Kembali ke Peta Cilacap',
    });
    expect(resolveTicketBackNavigation({ from: '//evil.example/admin-unit' })).toEqual({
      to: '/peta',
      label: 'Kembali ke Peta Cilacap',
    });
    expect(buildTicketLinkState({ pathname: '/admin-unit', search: '?tab=all' })).toEqual({
      from: '/admin-unit?tab=all',
    });
  });

  it('returns to the report list tab both via the in-page back link and browser back', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin-unit']}>
        <Routes>
          <Route path="/admin-unit" element={<MockAdminWorkspace />} />
          <Route path="/tiket/:code" element={<MockTicketDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('active-tab')).toHaveTextContent('dashboard');

    // Open Daftar Laporan (Semua Tiket) -> click Detail
    await user.click(screen.getByRole('button', { name: 'Semua Tiket' }));
    expect(screen.getByTestId('active-tab')).toHaveTextContent('all');

    await user.click(screen.getByRole('link', { name: /Detail/i }));
    expect(screen.getByRole('heading', { name: 'Detail Tiket' })).toBeInTheDocument();

    // Verify in-page back link returns to Daftar Laporan
    const backLink = screen.getByRole('link', { name: 'Kembali ke Daftar Laporan' });
    expect(backLink).toHaveAttribute('href', '/admin-unit?tab=all');
    await user.click(backLink);
    expect(screen.getByTestId('active-tab')).toHaveTextContent('all');

    // Open Detail again and test Browser Back (-1)
    await user.click(screen.getByRole('link', { name: /Detail/i }));
    expect(screen.getByRole('heading', { name: 'Detail Tiket' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Browser Back' }));
    expect(screen.getByTestId('active-tab')).toHaveTextContent('all');
  });
});
