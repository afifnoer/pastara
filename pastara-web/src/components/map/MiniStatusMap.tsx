import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import { CILACAP_BOUNDS } from '@/config/regions';
import { STATUS_CONFIG } from '@/config/statuses';
import type { Report } from '@/types/pastara';

const CILACAP_CENTER = { lat: CILACAP_BOUNDS.center[0], lng: CILACAP_BOUNDS.center[1] };

interface MiniStatusMapProps {
  reports: Report[];
  title?: string;
  subtitle?: string;
  mapHeightClass?: string;
  onSelectReport?: (report: Report) => void;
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
  title = 'Di mana sebaran laporan saat ini?',
  subtitle = 'Warna titik membedakan status penanganan. Klik titik untuk membuka detail laporan.',
  mapHeightClass = 'h-[260px]',
  onSelectReport,
}: MiniStatusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();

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

    reports.forEach((report) => {
      const cfg = STATUS_CONFIG[report.status];
      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: 7,
        fillColor: cfg.pinColor,
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.94,
      });

      marker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;line-height:1.35;">
          <strong>${report.ticketCode}</strong> (${cfg.shortLabel})<br/>
          <span>${report.title}</span>
        </div>`,
        { direction: 'top', offset: [0, -6] },
      );

      marker.on('click', () => {
        if (onSelectReport) {
          onSelectReport(report);
        } else {
          navigate(`/tiket/${report.ticketCode}`);
        }
      });

      marker.addTo(layer);
      coords.push([report.latitude, report.longitude]);
    });

    if (coords.length === 1) {
      map.setView(coords[0], 13);
    } else if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [26, 26], maxZoom: 13 });
    } else {
      map.setView([CILACAP_CENTER.lat, CILACAP_CENTER.lng], 11);
    }
  }, [reports, navigate, onSelectReport]);

  return (
    <section className="flex h-full flex-col rounded-xl border border-[#DCE3EC] bg-white p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-[18px] font-bold tracking-tight text-[#112B44]">{title}</h3>
        <p className="mt-1 text-[14px] text-[#425466]">{subtitle}</p>
      </div>

      <div
        ref={containerRef}
        className={`mini-map-touch-safe ${mapHeightClass} w-full overflow-hidden rounded-lg border border-[#DCE3EC] bg-[#F4F7FA]`}
        aria-label="Peta mini sebaran laporan Kabupaten Cilacap"
      />

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#DCE3EC] pt-3">
        {MINI_MAP_LEGEND.map((item) => (
          <span
            key={item.label}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#112B44]"
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full border border-white shadow-2xs"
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
