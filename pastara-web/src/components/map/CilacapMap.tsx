import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import { getCategoryColor } from '@/config/categoryColors';
import { CILACAP_POLYGON_LATLNG } from '@/config/cilacapBoundary';
import { CILACAP_BOUNDS } from '@/config/regions';
import { STATUS_CONFIG } from '@/config/statuses';
import type { Category, Report } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface CilacapMapProps {
  reports?: Report[];
  categories?: Category[];
  selectedId?: string | null;
  onSelectReport?: (report: Report) => void;
  /** Pin-picker mode for CreateReportPage (FR-009) */
  pickLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  /** Optional GPS accuracy radius (meters) rendered around pickLocation */
  accuracyMeters?: number | null;
  /** Minimum zoom level applied when pickLocation updates */
  pickZoom?: number;
  /** Draw the Kabupaten Cilacap administrative boundary outline & dimmed exterior mask */
  showBoundary?: boolean;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Direct Leaflet + MarkerCluster integration (zero React 19 peer conflicts, handles 1,000+ markers smoothly per NFR-006).
 * Pins are color-coded by category with subtle status indicators and rich hover tooltips.
 */
export function CilacapMap({
  reports = [],
  categories = [],
  selectedId,
  onSelectReport,
  pickLocation,
  onPickLocation,
  accuracyMeters = null,
  pickZoom = 13,
  showBoundary = false,
  center = CILACAP_BOUNDS.center,
  zoom = CILACAP_BOUNDS.defaultZoom,
  className,
}: CilacapMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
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

    // Official free OpenStreetMap tiles
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    if (showBoundary) {
      const worldOuterRing: [number, number][] = [
        [-90, -180],
        [-90, 180],
        [90, 180],
        [90, -180],
      ];
      L.polygon([worldOuterRing, [...CILACAP_POLYGON_LATLNG]], {
        color: '#077A57',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#112B44',
        fillOpacity: 0.09,
        interactive: false,
      }).addTo(map);
    }

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 18,
      disableClusteringAtZoom: 10,
      iconCreateFunction: (c) => {
        const count = c.getChildCount();
        const size = count >= 15 ? 40 : count >= 6 ? 36 : 32;
        return L.divIcon({
          html: `<div class="pastara-cluster" style="width:${size}px;height:${size}px;">${count}</div>`,
          className: '',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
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
      accuracyCircleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync category-colored report markers
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    const categoryById = new Map<string, Category>();
    categories.forEach((c) => categoryById.set(c.id, c));

    // Spread markers slightly if multiple reports share near-identical coordinates so every point stays visible
    const coordSeen = new Map<string, number>();

    for (const report of reports) {
      if (!Number.isFinite(report.latitude) || !Number.isFinite(report.longitude)) continue;

      const statusCfg = STATUS_CONFIG[report.status];
      const cat = categoryById.get(report.categoryId);
      const catColor = getCategoryColor(cat);
      const isSelected = report.id === selectedId;
      const isActiveWork =
        report.status === 'IN_PROGRESS' ||
        report.status === 'REOPENED_BY_AUDIT' ||
        report.status === 'PENDING_CITIZEN_SIGN_OFF';

      const coordKey = `${Math.round(report.latitude * 80)},${Math.round(report.longitude * 80)}`;
      const dupIdx = coordSeen.get(coordKey) ?? 0;
      coordSeen.set(coordKey, dupIdx + 1);

      let lat = report.latitude;
      let lng = report.longitude;
      if (dupIdx > 0) {
        const angle = dupIdx * 2.39996; // Golden angle spread so co-located points fan out cleanly
        const radius = 0.0085 * Math.sqrt(dupIdx);
        lat += Math.cos(angle) * radius;
        lng += Math.sin(angle) * radius;
      }

      const pinSize = isSelected ? 26 : 18;
      const outerHalo = isSelected
        ? `0 0 0 4px rgba(17,43,68,0.28), 0 6px 14px rgba(17,43,68,0.34)`
        : isActiveWork
          ? `0 0 0 3px ${catColor.hex}33, 0 3px 8px rgba(17,43,68,0.28)`
          : `0 2px 7px rgba(17,43,68,0.28)`;

      const html = `
        <div style="
          position:relative;
          width:${pinSize}px;
          height:${pinSize}px;
          border-radius:9999px;
          background:${catColor.hex};
          border:${isSelected ? '3px solid #112B44' : '2.5px solid #FFFFFF'};
          box-shadow:${outerHalo};
          display:flex;
          align-items:center;
          justify-content:center;
          transition:transform 0.15s ease;
        ">
          ${
            isSelected
              ? '<span style="width:7px;height:7px;border-radius:9999px;background:#FFFFFF;display:block;"></span>'
              : `<span style="width:5px;height:5px;border-radius:9999px;background:#FFFFFF;opacity:0.9;display:block;"></span>`
          }
        </div>
      `;

      const icon = L.divIcon({
        html,
        className: '',
        iconSize: [pinSize, pinSize],
        iconAnchor: [pinSize / 2, pinSize / 2],
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : isActiveWork ? 200 : 0,
      });

      const catLabel = escapeHtml(cat?.shortName || cat?.name || catColor.label);
      const statusLabel = escapeHtml(statusCfg.shortLabel);
      const safeTitle = escapeHtml(report.title);
      const safeCode = escapeHtml(report.ticketCode);

      marker.bindTooltip(
        `
          <div style="min-width:190px;max-width:250px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
              <span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:${catColor.text};background:${catColor.softBg};border:1px solid ${catColor.border};padding:1px 6px;border-radius:9999px;">
                <span style="width:6px;height:6px;border-radius:9999px;background:${catColor.hex};display:inline-block;"></span>
                ${catLabel}
              </span>
              <span style="font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:700;color:#64748B;">${safeCode}</span>
            </div>
            <div style="font-size:12.5px;font-weight:700;line-height:1.35;color:#112B44;margin-bottom:4px;white-space:normal;">${safeTitle}</div>
            <div style="display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:${statusCfg.textColor};">
              <span style="width:6px;height:6px;border-radius:9999px;background:${statusCfg.dotColor};display:inline-block;"></span>
              <span>${statusLabel}</span>
            </div>
          </div>
        `,
        {
          direction: 'top',
          offset: [0, -10],
          opacity: 1,
          className: 'pastara-map-tooltip',
        },
      );

      marker.on('click', () => onSelectReport?.(report));
      cluster.addLayer(marker);
    }
  }, [reports, categories, selectedId, onSelectReport]);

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
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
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
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
      }
      pickMarkerRef.current = m;
    } else {
      pickMarkerRef.current.setLatLng([pickLocation.lat, pickLocation.lng]);
    }

    if (accuracyMeters && Number.isFinite(accuracyMeters) && accuracyMeters > 0) {
      const clampedRadius = Math.min(accuracyMeters, 5000);
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle([pickLocation.lat, pickLocation.lng], {
          radius: clampedRadius,
          color: '#0D986E',
          weight: 1.5,
          fillColor: '#0D986E',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng([pickLocation.lat, pickLocation.lng]);
        accuracyCircleRef.current.setRadius(clampedRadius);
      }
    } else if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }

    map.setView([pickLocation.lat, pickLocation.lng], Math.max(map.getZoom(), pickZoom), {
      animate: true,
    });
  }, [pickLocation, onPickLocation, accuracyMeters, pickZoom]);

  return (
    <div
      ref={containerRef}
      aria-label="Peta interaktif Kabupaten Cilacap"
      className={cn('h-full w-full min-h-[340px] z-0', className)}
    />
  );
}
