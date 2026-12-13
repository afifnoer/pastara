import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import { CILACAP_BOUNDS } from '@/config/regions';
import { STATUS_CONFIG } from '@/config/statuses';
import { buildTicketLinkState } from '@/lib/navigation';
import type { DashboardOverviewData, Report } from '@/types/pastara';

const CILACAP_CENTER = { lat: CILACAP_BOUNDS.center[0], lng: CILACAP_BOUNDS.center[1] };

interface MiniStatusMapProps {
  reports: Report[];
  mapPoints?: DashboardOverviewData['mapPoints'];
  title?: string;
  subtitle?: string;
  mapHeightClass?: string;
  onSelectReport?: (report: Report) => void;
  onSelectTicketCode?: (ticketCode: string) => void;
}

const MINI_MAP_LEGEND = [
  { label: 'Belum Dikerjakan', color: '#64748B' },
  { label: 'Sedang Dikerjakan', color: '#EA580C' },
  { label: 'Menunggu Konfirmasi', color: '#D97706' },
  { label: 'Masuk Anggaran', color: '#2563EB' },
  { label: 'Perlu Diperiksa', color: '#DC2626' },
  { label: 'Sudah Selesai', color: '#077A57' },
];

export function MiniStatusMap({
  reports,
  mapPoints,
  title = 'Sebaran Lokasi Laporan',
  subtitle = 'Klik titik pada peta untuk membuka rincian laporan.',
  mapHeightClass = 'h-[260px]',
  onSelectReport,
  onSelectTicketCode,
}: MiniStatusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const isTouch =
      L.Browser.mobile ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches);

    const map = L.map(el, {
      center: [CILACAP_CENTER.lat, CILACAP_CENTER.lng],
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: false,
      dragging: !isTouch,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (mapRef.current && el.clientWidth > 0 && el.clientHeight > 0) {
          mapRef.current.invalidateSize({ animate: false });
        }
      });
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const coords: [number, number][] = [];

    const items = mapPoints
      ? mapPoints.map((pt) => ({
          id: pt.id,
          ticketCode: pt.ticketCode,
          title: pt.title,
          status: pt.status,
          latitude: pt.latitude,
          longitude: pt.longitude,
          report: reports.find((r) => r.id === pt.id || r.ticketCode === pt.ticketCode) ?? null,
        }))
      : reports.map((r) => ({
          id: r.id,
          ticketCode: r.ticketCode,
          title: r.title,
          status: r.status,
          latitude: r.latitude,
          longitude: r.longitude,
          report: r,
        }));

    items.forEach((item) => {
      const cfg = STATUS_CONFIG[item.status];
      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius: 7,
        fillColor: cfg.pinColor,
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.94,
      });

      marker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;line-height:1.35;">
          <strong>${item.ticketCode}</strong> (${cfg.shortLabel})<br/>
          <span>${item.title}</span>
        </div>`,
        { direction: 'top', offset: [0, -6] },
      );

      marker.on('click', () => {
        if (onSelectTicketCode) {
          onSelectTicketCode(item.ticketCode);
        } else if (onSelectReport && item.report) {
          onSelectReport(item.report);
        } else {
          navigate(`/tiket/${item.ticketCode}`, { state: buildTicketLinkState(location) });
        }
      });

      marker.addTo(layer);
      coords.push([item.latitude, item.longitude]);
    });

    if (coords.length === 1) {
      map.setView(coords[0], 13);
    } else if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [26, 26], maxZoom: 13 });
    } else {
      map.setView([CILACAP_CENTER.lat, CILACAP_CENTER.lng], 11);
    }
  }, [reports, mapPoints, navigate, location, onSelectReport, onSelectTicketCode]);

  return (
    <section className="admin-card flex h-full flex-col rounded-xl p-5">
      <div className="mb-4">
        <h3 className="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#112B44]">{title}</h3>
        <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">{subtitle}</p>
      </div>

      <div
        ref={containerRef}
        className={`mini-map-touch-safe ${mapHeightClass} w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F4F7FA]`}
        aria-label="Peta mini sebaran laporan Kabupaten Cilacap"
      />

      <div className="mt-3.5 flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-[#EEF2F6] pt-3">
        {MINI_MAP_LEGEND.map((item) => (
          <span
            key={item.label}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#425466]"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white shadow-2xs"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            {item.label}
          </span>
        ))}
      </div>
    </section>
  );
}
