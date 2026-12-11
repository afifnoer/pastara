import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { pastaraService } from '@/services/pastaraService';
import { formatWib } from '@/lib/sla';

/**
 * In-App Notification Bell with 30-second TanStack Query polling (FR-043, BR-041).
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: feed } = useQuery({
    queryKey: ['notifications', user?.id ?? 'guest'],
    queryFn: () => pastaraService.getNotificationFeed(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const notifications = feed?.items ?? [];
  const unreadCount = feed?.unreadCount ?? notifications.filter((n) => !n.isRead).length;

  const markReadMut = useMutation({
    mutationFn: (id: string) => pastaraService.markNotificationRead(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMut = useMutation({
    mutationFn: () => pastaraService.markAllNotificationsRead(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#425466] shadow-2xs transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#112B44] cursor-pointer"
      >
        <Bell className="h-4 w-4" strokeWidth={1.75} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_-8px_rgba(17,43,68,0.16)] z-50">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3">
            <span className="text-[13px] font-bold text-[#112B44]">Notifikasi</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMut.mutate()}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#077A57] hover:text-[#065F46] hover:underline cursor-pointer bg-transparent border-0"
              >
                <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                Tandai semua dibaca
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[#EEF2F6] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-[#64748B]">Belum ada notifikasi.</p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!item.isRead) markReadMut.mutate(item.id);
                    setOpen(false);
                    if (item.ticketCode) navigate(`/tiket/${item.ticketCode}`);
                  }}
                  className={`w-full px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] cursor-pointer border-0 ${
                    item.isRead ? 'bg-white' : 'bg-[#F0F7FF]/55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#112B44]">{item.title}</span>
                    {!item.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-[#0D986E]" />}
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#425466] leading-relaxed">{item.message}</p>
                  <div className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
                    {formatWib(item.createdAt)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
