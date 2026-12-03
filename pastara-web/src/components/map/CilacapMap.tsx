import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import { CILACAP_BOUNDS } from '@/config/regions';
import { STATUS_CONFIG } from '@/config/statuses';
import type { Report } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface CilacapMapProps {
  reports?: Report[];
  selectedId?: string | null;
  onSelectReport?: (report: Report) => void;
  /** Pin-picker mode for CreateReportPage (FR-009) */
  pickLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

/**
 * Direct Leaflet + MarkerCluster integration (zero React 19 peer conflicts, handles 1,000+ markers smoothly per NFR-006).
 */
export function CilacapMap({
  reports = [],
  selectedId,
  onSelectReport,
  pickLocation,
  onPickLocation,
  center = CILACAP_BOUNDS.center,
  zoom = CILACAP_BOUNDS.defaultZoom,
  className,
}: CilacapMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const selectedCoordsRef = useRef<[number, number] | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
      maxBounds: [
        [CILACAP_BOUNDS.minLat - 0.15, CILACAP_BOUNDS.minLng - 0.15],
        [CILACAP_BOUNDS.maxLat + 0.15, CILACAP_BOUNDS.maxLng + 0.15],
      ],
    });

    // Official free OpenStreetMap tiles (zero API key required; toned subtly in index.css)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      iconCreateFunction: (c) => {
        const count = c.getChildCount();
        return L.divIcon({
          html: `<div class="pastara-cluster" style="width:36px;height:36px;">${count}</div>`,
          className: '',
          iconSize: [36, 36],
        });
      },
    });
    map.addLayer(cluster);

    mapRef.current = map;
    clusterRef.current = cluster;

    let hadZeroSize = el.clientWidth === 0 || el.clientHeight === 0;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (!mapRef.current) return;
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w > 0 && h > 0) {
          mapRef.current.invalidateSize({ animate: false });
          if (hadZeroSize) {
            hadZeroSize = false;
            mapRef.current.setView(selectedCoordsRef.current ?? center, zoom, { animate: false });
          }
        } else {
          hadZeroSize = true;
        }
      });
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      pickMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync report markers
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    for (const report of reports) {
      const cfg = STATUS_CONFIG[report.status];
      const isSelected = report.id === selectedId;
      const html = `
        <div style="
          display:inline-flex;align-items:center;gap:5px;
          padding:3px 8px;border-radius:9999px;
          font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;
          background:${isSelected ? '#112B44' : '#FFFFFF'};
          color:${isSelected ? '#FFFFFF' : '#112B44'};
          border:${isSelected ? '2px solid #0D986E' : '1px solid #CBD5E1'};
          box-shadow:0 3px 10px rgba(17,43,68,0.18);
          white-space:nowrap;
        ">
          <span style="width:7px;height:7px;border-radius:9999px;background:${cfg.pinColor};display:inline-block;"></span>
          <span>${report.upvoteCount}</span>
        </div>
      `;
      const icon = L.divIcon({
        html,
        className: '',
        iconSize: [46, 26],
        iconAnchor: [23, 13],
      });

      const marker = L.marker([report.latitude, report.longitude], { icon });
      marker.on('click', () => onSelectReport?.(report));
      cluster.addLayer(marker);
    }
  }, [reports, selectedId, onSelectReport]);

  // Pan smoothly when selected report changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const found = reports.find((r) => r.id === selectedId);
    if (found) {
      selectedCoordsRef.current = [found.latitude, found.longitude];
      map.panTo([found.latitude, found.longitude], { animate: true });
    }
  }, [selectedId, reports]);

  // Pin picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPickLocation) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onPickLocation({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onPickLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickLocation) return;

    const pinIcon = L.divIcon({
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#112B44;border:3px solid #0D986E;box-shadow:0 4px 12px rgba(17,43,68,0.35);"></div>`,
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    if (!pickMarkerRef.current) {
      const m = L.marker([pickLocation.lat, pickLocation.lng], {
        icon: pinIcon,
        draggable: Boolean(onPickLocation),
      }).addTo(map);
      if (onPickLocation) {
        m.on('dragend', () => {
          const pos = m.getLatLng();
          onPickLocation({
            lat: Number(pos.lat.toFixed(5)),
            lng: Number(pos.lng.toFixed(5)),
          });
        });
      }
      pickMarkerRef.current = m;
    } else {
      pickMarkerRef.current.setLatLng([pickLocation.lat, pickLocation.lng]);
    }
    map.setView([pickLocation.lat, pickLocation.lng], Math.max(map.getZoom(), 13), { animate: true });
  }, [pickLocation, onPickLocation]);

  return (
    <div
      ref={containerRef}
      aria-label="Peta interaktif Kabupaten Cilacap"
      className={cn('h-full w-full min-h-[340px] z-0', className)}
    />
  );
}
