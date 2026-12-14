import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Building,
  Camera,
  Check,
  Copy,
  Crosshair,
  Droplets,
  GraduationCap,
  Lamp,
  Loader2,
  Lock,
  Route,
  ShieldAlert,
  Trash2,
  Trees,
} from 'lucide-react';
import { CilacapMap } from '@/components/map/CilacapMap';
import { ReportCardImage } from '@/components/tickets/ReportCardImage';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useToast } from '@/components/ui/Toast';
import { isWithinCilacapBounds } from '@/config/regions';
import { validatePhotoFiles } from '@/lib/fileUpload';
import {
  formatAccuracyMeters,
  resolveRegionFromCoordinates,
} from '@/lib/locationResolver';
import { sanitizePublicText } from '@/lib/piiSanitizer';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type NearbyMatch, type PhotoUploadItem } from '@/types/pastara';
import { cn } from '@/lib/cn';

const STEPS = ['Pilih Kategori', 'Lokasi Peta', 'Foto & Rincian', 'Ringkasan'] as const;

function getCategoryIcon(code: string) {
  switch (code) {
    case 'CAT-01':
      return <Route className="h-5 w-5" strokeWidth={1.75} />;
    case 'CAT-02':
      return <Lamp className="h-5 w-5" strokeWidth={1.75} />;
    case 'CAT-03':
      return <Trees className="h-5 w-5" strokeWidth={1.75} />;
    case 'CAT-04':
      return <Droplets className="h-5 w-5" strokeWidth={1.75} />;
    case 'CAT-05':
      return <Building className="h-5 w-5" strokeWidth={1.75} />;
    case 'CAT-06':
      return <GraduationCap className="h-5 w-5" strokeWidth={1.75} />;
    default:
      return <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />;
  }
}

export default function CreateReportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const { data: master } = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const [step, setStep] = useState(0);
  const [categoryId, setCategoryId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [villageId, setVillageId] = useState('');
  const [coords, setCoords] = useState({ lat: -7.7165, lng: 109.0154 });
  const [addressHint, setAddressHint] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSecret, setIsSecret] = useState(false);
  const [photos, setPhotos] = useState<PhotoUploadItem[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [checkingNearby, setCheckingNearby] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isResolvingRegion, setIsResolvingRegion] = useState(false);
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);
  const [pickZoom, setPickZoom] = useState<number>(13);
  const [detectedLocationNote, setDetectedLocationNote] = useState<string | null>(null);
  const [locationStatusTone, setLocationStatusTone] = useState<'info' | 'warning'>('info');
  const [isOutOfCoverage, setIsOutOfCoverage] = useState(false);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const pickDebounceRef = useRef<number | null>(null);

  const [nearbyMatches, setNearbyMatches] = useState<NearbyMatch[]>([]);
  const [softModalOpen, setSoftModalOpen] = useState(false);

  const [receipt, setReceipt] = useState<{
    ticketCode: string;
    secretToken?: string;
    routedUnitName?: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const liveMode = isLiveApiMode();
  const categories = master?.categories ?? [];
  const districts = useMemo(() => master?.districts ?? [], [master?.districts]);
  const villages = useMemo(() => master?.villages ?? [], [master?.villages]);
  const units = useMemo(() => master?.units ?? [], [master?.units]);

  useEffect(() => {
    if (districts.length === 0) return;
    const validDistrict = districts.find((d) => d.id === districtId);
    if (!validDistrict) {
      const preferredDistrict =
        districts.find((d) => d.name.toLowerCase() === 'cilacap tengah') ?? districts[0];
      setDistrictId(preferredDistrict.id);
      setCoords({ lat: preferredDistrict.lat, lng: preferredDistrict.lng });
      const matchingVillages = villages.filter((v) => v.districtId === preferredDistrict.id);
      const preferredVillage =
        matchingVillages.find((v) => v.name.toLowerCase() === 'sidanegara') ?? matchingVillages[0];
      if (preferredVillage) setVillageId(preferredVillage.id);
    } else if (!villages.some((v) => v.id === villageId && v.districtId === validDistrict.id)) {
      const firstVillage = villages.find((v) => v.districtId === validDistrict.id);
      if (firstVillage) setVillageId(firstVillage.id);
    }
  }, [districts, villages, districtId, villageId]);

  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;
  const filteredVillages = useMemo(
    () => villages.filter((v) => v.districtId === districtId),
    [villages, districtId],
  );
  const selectedVillage = villages.find((v) => v.id === villageId);
  const selectedDistrict = districts.find((d) => d.id === districtId);

  const autoRoutedUnitName = useMemo(() => {
    if (!selectedCategory) return 'Belum dipilih';
    if (selectedCategory.routeByDistrict || selectedCategory.code === 'CAT-05') {
      const districtUnit = units.find((u) => u.id === selectedDistrict?.opdUnitId);
      return districtUnit?.name ?? (selectedDistrict ? `Pemerintah Kecamatan ${selectedDistrict.name}` : 'Pemerintah Kecamatan');
    }
    return units.find((u) => u.id === selectedCategory.defaultUnitId)?.name ?? 'Unit Kerja';
  }, [selectedCategory, selectedDistrict, units]);

  const autoTitlePreview = useMemo(() => {
    if (!selectedCategory) return 'Laporan Warga Cilacap';
    const place =
      addressHint.trim() ||
      `${selectedVillage?.name ?? 'Cilacap'}${selectedDistrict ? `, Kec. ${selectedDistrict.name}` : ''}`;
    return `${selectedCategory.shortName} di ${place}`.slice(0, 120);
  }, [selectedCategory, addressHint, selectedVillage, selectedDistrict]);

  const effectiveTitle = title.trim() || autoTitlePreview;

  const sanitizedPreview = useMemo(() => sanitizePublicText(description), [description]);
  const hasCensoredPii = sanitizedPreview !== description;

  const upvoteMut = useMutation({
    mutationFn: (reportId: string) => pastaraService.upvoteReport(reportId),
    onSuccess: (updated) => {
      setSoftModalOpen(false);
      notify(
        `Dukungan +1 dicatat pada ${updated.ticketCode}. Anda otomatis memantau progresnya.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['public-map-markers'] });
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      navigate(`/tiket/${updated.ticketCode}`);
    },
    onError: (err) => {
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memberi dukungan.', 'error');
    },
  });

  const submitMut = useMutation({
    mutationFn: () =>
      pastaraService.createReport({
        categoryId,
        districtId,
        villageId,
        latitude: coords.lat,
        longitude: coords.lng,
        addressHint,
        title,
        description,
        isSecret,
        photoDataUrls: photos.map((p) => p.previewUrl),
        photoFiles: photos.map((p) => p.file).filter((f): f is File => Boolean(f)),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['public-map-markers'] });
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      const resolvedUnitName =
        units.find((u) => u.id === res.report.opdUnitId)?.name ?? autoRoutedUnitName;
      setReceipt({
        ticketCode: res.report.ticketCode,
        secretToken: res.secretToken,
        routedUnitName: resolvedUnitName,
      });
    },
    onError: (err) => {
      if (err instanceof PastaraApiError) {
        const firstField = err.fields ? Object.values(err.fields)[0] : undefined;
        setFormError(firstField || err.message);
      } else {
        setFormError('Gagal mengirim laporan.');
      }
    },
  });

  useEffect(() => {
    return () => {
      geocodeAbortRef.current?.abort();
      if (pickDebounceRef.current !== null) {
        window.clearTimeout(pickDebounceRef.current);
      }
    };
  }, []);

  const syncRegionFromCoords = useCallback(
    async (
      lat: number,
      lng: number,
      options?: { accuracy?: number | null; fromGps?: boolean },
    ) => {
      if (districts.length === 0) return;

      geocodeAbortRef.current?.abort();
      const controller = new AbortController();
      geocodeAbortRef.current = controller;
      setIsResolvingRegion(true);

      try {
        const resolved = await resolveRegionFromCoordinates(
          lat,
          lng,
          districts,
          villages,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        const accuracy = options?.accuracy ?? null;

        if (resolved.isOutsideCilacap) {
          const placeParts = [resolved.detectedAreaLabel, resolved.detectedRegency].filter(Boolean);
          const placeText = placeParts.length > 0 ? ` di ${placeParts.join(', ')}` : '';
          const accSuffix = accuracy !== null ? `, ${formatAccuracyMeters(accuracy)}` : '';

          if (options?.fromGps) {
            setLocationAccuracy(null);
            setIsOutOfCoverage(false);
          } else {
            setIsOutOfCoverage(true);
          }

          setLocationStatusTone('warning');
          setDetectedLocationNote(
            `Lokasi terdeteksi${placeText} (${lat}, ${lng}${accSuffix}) berada di luar wilayah Kabupaten Cilacap. Layanan PASTARA hanya mencakup Kabupaten Cilacap — silakan pilih kecamatan atau klik/geser pin di dalam garis batas peta.`,
          );

          if (options?.fromGps) {
            notify('Lokasi tidak sesuai — di luar jangkauan Kabupaten Cilacap.', 'error');
          }
          return;
        }

        // Valid location inside Kabupaten Cilacap
        setIsOutOfCoverage(false);
        if (options?.fromGps) {
          setCoords({ lat, lng });
          setLocationAccuracy(accuracy);
          setPickZoom(15);
        }

        if (resolved.district) {
          setDistrictId(resolved.district.id);
          if (resolved.village) {
            setVillageId(resolved.village.id);
          }
        }

        const notes: string[] = [];
        const hasLowAccuracy = Boolean(options?.fromGps && accuracy !== null && accuracy > 500);

        if (options?.fromGps && accuracy !== null) {
          if (accuracy > 500) {
            notes.push(
              `Akurasi perangkat rendah (${formatAccuracyMeters(accuracy)}, kemungkinan berbasis jaringan/Wi-Fi) — geser pin di peta bila posisi belum tepat.`,
            );
          } else {
            notes.push(`Akurasi lokasi perangkat: ${formatAccuracyMeters(accuracy)}.`);
          }
        }

        if (resolved.district) {
          if (resolved.villageMatchedBy === 'fallback_first' && resolved.detectedAreaLabel) {
            notes.push(
              `Area terdeteksi di Kec. ${resolved.district.name}: ${resolved.detectedAreaLabel} (belum ada di daftar desa; silakan pilih desa terdekat).`,
            );
          } else if (resolved.village) {
            notes.push(
              `Wilayah disesuaikan ke ${resolved.village.name}, Kec. ${resolved.district.name}.`,
            );
          }
        }

        setLocationStatusTone(hasLowAccuracy ? 'warning' : 'info');
        setDetectedLocationNote(notes.length > 0 ? notes.join(' ') : null);

        if (options?.fromGps) {
          if (resolved.district && resolved.village) {
            notify(
              `Lokasi diperbarui ke ${resolved.village.name}, Kec. ${resolved.district.name}.`,
              'success',
            );
          } else {
            notify('Titik peta diperbarui sesuai lokasi perangkat Anda.', 'success');
          }
        }
      } finally {
        if (geocodeAbortRef.current === controller) {
          setIsResolvingRegion(false);
        }
      }
    },
    [districts, villages, notify],
  );

  const handleDistrictChange = (newDistrictId: string) => {
    geocodeAbortRef.current?.abort();
    if (pickDebounceRef.current !== null) {
      window.clearTimeout(pickDebounceRef.current);
      pickDebounceRef.current = null;
    }
    setIsResolvingRegion(false);
    setLocationAccuracy(null);
    setDetectedLocationNote(null);
    setLocationStatusTone('info');
    setIsOutOfCoverage(false);
    setFormError(null);
    setPickZoom(13);
    setDistrictId(newDistrictId);
    const d = districts.find((x) => x.id === newDistrictId);
    if (d) setCoords({ lat: d.lat, lng: d.lng });
    const firstVillage = villages.find((v) => v.districtId === newDistrictId);
    if (firstVillage) setVillageId(firstVillage.id);
  };

  const handleMapPickLocation = useCallback(
    (nextCoords: { lat: number; lng: number }) => {
      geocodeAbortRef.current?.abort();
      if (pickDebounceRef.current !== null) {
        window.clearTimeout(pickDebounceRef.current);
        pickDebounceRef.current = null;
      }

      setCoords(nextCoords);
      setLocationAccuracy(null);
      setPickZoom(13);
      setFormError(null);

      if (!isWithinCilacapBounds(nextCoords.lat, nextCoords.lng)) {
        setIsResolvingRegion(false);
        setIsOutOfCoverage(true);
        setLocationStatusTone('warning');
        setDetectedLocationNote(
          `Titik yang dipilih (${nextCoords.lat}, ${nextCoords.lng}) berada di luar batas wilayah Kabupaten Cilacap. Geser pin ke dalam area berbatas hijau atau pilih kecamatan di atas.`,
        );
        return;
      }

      setIsOutOfCoverage(false);
      pickDebounceRef.current = window.setTimeout(() => {
        void syncRegionFromCoords(nextCoords.lat, nextCoords.lng, { fromGps: false });
      }, 350);
    },
    [syncRegionFromCoords],
  );

  const handleLocateMe = async () => {
    if (!navigator.geolocation) {
      notify('Peramban tidak mendukung deteksi lokasi. Pilih titik langsung pada peta.', 'info');
      return;
    }

    const requestPosition = (opts: PositionOptions) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, opts);
      });

    setIsLocating(true);
    setFormError(null);
    try {
      let pos: GeolocationPosition;
      try {
        pos = await requestPosition({
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000,
        });
      } catch (err) {
        const geoErr = err as GeolocationPositionError | undefined;
        // Retry once with standard accuracy when high-accuracy GPS times out indoors
        if (geoErr?.code === 3) {
          pos = await requestPosition({
            enableHighAccuracy: false,
            maximumAge: 30000,
            timeout: 8000,
          });
        } else {
          throw err;
        }
      }

      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const accuracy = Number.isFinite(pos.coords.accuracy)
        ? Math.round(pos.coords.accuracy)
        : null;

      if (isWithinCilacapBounds(lat, lng)) {
        await syncRegionFromCoords(lat, lng, { accuracy, fromGps: true });
      } else {
        setLocationAccuracy(null);
        setLocationStatusTone('warning');
        const accuracyHint =
          accuracy !== null && accuracy > 2000
            ? ` (akurasi ${formatAccuracyMeters(accuracy)}, kemungkinan berbasis jaringan/Wi-Fi)`
            : accuracy !== null
              ? ` (${formatAccuracyMeters(accuracy)})`
              : '';
        setDetectedLocationNote(
          `Lokasi perangkat Anda (${lat}, ${lng})${accuracyHint} berada di luar wilayah Kabupaten Cilacap. Layanan PASTARA hanya mencakup Kabupaten Cilacap — silakan pilih kecamatan atau klik/geser pin di dalam garis batas peta.`,
        );
        notify('Lokasi tidak sesuai — di luar jangkauan Kabupaten Cilacap.', 'error');
      }
    } catch (err) {
      const geoErr = err as GeolocationPositionError | undefined;
      if (geoErr?.code === 1) {
        notify(
          'Izin lokasi ditolak di peramban. Aktifkan izin lokasi atau klik/geser pin langsung di peta.',
          'info',
        );
      } else if (geoErr?.code === 2) {
        notify(
          'Lokasi perangkat tidak tersedia saat ini. Klik atau geser pin langsung di peta.',
          'info',
        );
      } else if (geoErr?.code === 3) {
        notify(
          'Waktu pencarian lokasi habis. Coba lagi atau klik/geser pin langsung di peta.',
          'info',
        );
      } else {
        notify('Gagal mendeteksi lokasi perangkat. Klik atau geser pin langsung di peta.', 'info');
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleStepNext = async () => {
    setFormError(null);
    if (step === 0) {
      if (!categoryId) {
        setFormError('Pilih satu kategori masalah terlebih dahulu.');
        return;
      }
      if (selectedCategory?.recommendSecret) {
        setIsSecret(true);
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      if (!isWithinCilacapBounds(coords.lat, coords.lng) || isOutOfCoverage) {
        setFormError('Lokasi tidak sesuai — berada di luar jangkauan wilayah Kabupaten Cilacap.');
        return;
      }
      if (!districtId || !villageId) {
        setFormError('Pilih kecamatan dan desa/kelurahan terlebih dahulu.');
        return;
      }
      setCheckingNearby(true);
      try {
        const matches = await pastaraService.checkNearbyDuplicates({
          categoryId,
          latitude: coords.lat,
          longitude: coords.lng,
        });
        if (matches.length > 0) {
          setNearbyMatches(matches);
          setSoftModalOpen(true);
          return;
        }
        setStep(2);
      } catch (err) {
        setFormError(
          err instanceof PastaraApiError
            ? err.message
            : 'Gagal memeriksa laporan serupa di sekitar lokasi. Silakan coba lagi.',
        );
      } finally {
        setCheckingNearby(false);
      }
      return;
    }

    if (step === 2) {
      if (photos.length < 1) {
        setFormError('Wajib mengunggah minimal 1 foto kondisi lapangan.');
        return;
      }
      const trimmedTitle = title.trim();
      if (trimmedTitle.length > 0 && trimmedTitle.length < 10) {
        setFormError('Judul laporan minimal 10 karakter (atau kosongkan agar diisi otomatis).');
        return;
      }
      if (trimmedTitle.length > 120) {
        setFormError('Judul laporan maksimal 120 karakter.');
        return;
      }
      if (description.trim().length < 20 || description.trim().length > 2000) {
        setFormError('Uraian masalah harus antara 20 hingga 2.000 karakter.');
        return;
      }
      setStep(3);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setFormError(null);
    const { items, error } = await validatePhotoFiles(e.target.files, photos.length);
    if (error) {
      setFormError(error);
      return;
    }
    setPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-2xl border border-[#DDE5EE] bg-white p-6 sm:p-8 space-y-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#077A57]">
            <Check className="h-6 w-6" strokeWidth={2.2} />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-extrabold text-[#112B44]">
              Laporan Berhasil Dikirim
            </h1>
            <p className="text-sm text-[#475569]">
              Laporan Anda diteruskan otomatis ke{' '}
              <strong className="text-[#112B44]">
                {receipt.routedUnitName ?? autoRoutedUnitName}
              </strong>{' '}
              untuk diverifikasi.
            </p>
          </div>

          <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-3">
            <div>
              <div className="text-xs font-medium text-[#64748B]">Kode Tiket</div>
              <div className="font-mono text-xl font-extrabold text-[#112B44] tabular-nums">
                {receipt.ticketCode}
              </div>
            </div>

            {receipt.secretToken && (
              <div className="border-t border-[#DDE5EE] pt-3 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#92400E]">
                  <Lock className="h-4 w-4" strokeWidth={1.75} />
                  <span>Token Rahasia (hanya ditampilkan satu kali)</span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#DDE5EE] bg-white px-3.5 py-2.5">
                  <code className="font-mono text-base font-bold text-[#112B44]">
                    {receipt.secretToken}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(receipt.secretToken!);
                      setCopiedToken(true);
                      notify('Token rahasia disalin ke papan klip.', 'success');
                    }}
                  >
                    <Copy className="h-4 w-4" />
                    <span>{copiedToken ? 'Tersalin' : 'Salin'}</span>
                  </Button>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Simpan token ini dengan aman untuk melacak status atau mengonfirmasi penyelesaian
                  dari halaman Lacak Tiket tanpa membocorkan identitas.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="primary"
              className="flex-1"
              onClick={() =>
                navigate(
                  `/tiket/${receipt.ticketCode}${receipt.secretToken ? `?token=${encodeURIComponent(receipt.secretToken)}` : ''}`,
                )
              }
            >
              Lihat Detail Tiket
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => navigate('/warga')}>
              Ke Laporan Saya
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-[#DDE5EE] bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-4 border-b border-[#DDE5EE] pb-5">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
              Formulir Pelaporan Geospasial · 4 Langkah
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#112B44] sm:text-3xl">
              Buat Laporan Masalah Publik
            </h1>
          </div>

          <nav aria-label="Tahapan formulir">
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
              {STEPS.map((label, idx) => (
                <li
                  key={label}
                  aria-current={idx === step ? 'step' : undefined}
                  className="space-y-2"
                >
                  <div
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      idx <= step ? 'bg-[#0D986E]' : 'bg-[#DDE5EE]',
                    )}
                  />
                  <div
                    className={cn(
                      'flex items-center gap-1.5 text-xs font-semibold',
                      idx === step
                        ? 'text-[#112B44]'
                        : idx < step
                          ? 'text-[#077A57]'
                          : 'text-[#64748B]',
                    )}
                  >
                    <span className="font-mono">{idx + 1}.</span>
                    <span className="truncate">{label}</span>
                  </div>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
          >
            {formError}
          </div>
        )}

        {/* STEP 1: Kategori */}
        {step === 0 && (
          <div className="space-y-4">
            <p className="text-sm text-[#475569]">
              Pilih jenis masalah yang paling sesuai. Sistem akan menentukan unit penanggung jawab
              dan standar waktu penanganan secara otomatis.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {categories.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer',
                      active
                        ? 'border-2 border-[#112B44] bg-[#ECFDF5]/65'
                        : 'border-[#DDE5EE] bg-white hover:border-[#7B8FA6] hover:bg-[#F4F7FA]',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                          active
                            ? 'bg-[#112B44] text-[#0D986E]'
                            : 'bg-[#EBF1F6] text-[#112B44]',
                        )}
                      >
                        {getCategoryIcon(cat.code)}
                      </div>
                      <div className="space-y-1">
                        <div className="font-display text-[15px] font-bold text-[#112B44]">
                          {cat.name}
                        </div>
                        <p className="text-xs text-[#475569] leading-relaxed">{cat.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#DDE5EE] pt-2.5 text-xs font-semibold text-[#475569] tabular-nums">
                      <span>Target penanganan: {cat.slaHours} jam</span>
                      {cat.recommendSecret && (
                        <span className="inline-flex items-center gap-1 text-[#112B44]">
                          <Lock className="h-3.5 w-3.5 text-[#077A57]" /> Rahasia disarankan
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: Lokasi Peta & Wilayah */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-district" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                  Kecamatan
                </label>
                <Select
                  id="rep-district"
                  value={districtId}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      Kec. {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor="rep-village" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                  Desa / Kelurahan
                </label>
                <Select
                  id="rep-village"
                  value={villageId}
                  onChange={(e) => setVillageId(e.target.value)}
                >
                  {filteredVillages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-[#475569]">
                Klik atau geser pin di peta (koordinat:{' '}
                <span className="font-mono font-bold text-[#112B44] tabular-nums">
                  {coords.lat}, {coords.lng}
                </span>
                {locationAccuracy !== null && (
                  <span className="ml-1 font-mono text-xs font-semibold text-[#077A57]">
                    · {formatAccuracyMeters(locationAccuracy)}
                  </span>
                )}
                )
              </span>
              <Button
                size="sm"
                variant="outline"
                isLoading={isLocating}
                onClick={() => void handleLocateMe()}
              >
                <Crosshair className="h-4 w-4" />
                <span>Gunakan Lokasi Saya</span>
              </Button>
            </div>

            {isResolvingRegion ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-lg border border-[#DCE3EC] bg-[#FAFBFD] px-3.5 py-2.5 text-xs leading-relaxed text-[#425466]"
              >
                <Loader2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#077A57]"
                  aria-hidden="true"
                />
                <span>Menyesuaikan kecamatan dan desa/kelurahan berdasarkan titik lokasi...</span>
              </div>
            ) : detectedLocationNote ? (
              locationStatusTone === 'warning' ? (
                <Alert
                  variant="warning"
                  compact
                  title={
                    isOutOfCoverage || detectedLocationNote.includes('di luar')
                      ? 'Lokasi tidak sesuai — di luar jangkauan'
                      : 'Periksa kembali titik lokasi'
                  }
                >
                  {detectedLocationNote}
                </Alert>
              ) : (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-lg border border-[#DCE3EC] bg-[#FAFBFD] px-3.5 py-2.5 text-xs leading-relaxed text-[#425466]"
                >
                  {detectedLocationNote}
                </div>
              )
            ) : null}

            <div className="h-80 overflow-clip rounded-xl border border-[#DDE5EE]">
              <CilacapMap
                pickLocation={coords}
                onPickLocation={handleMapPickLocation}
                accuracyMeters={locationAccuracy}
                pickZoom={pickZoom}
                showBoundary
                center={[coords.lat, coords.lng]}
                zoom={13}
                className="h-80 min-h-[320px]"
              />
            </div>

            <div>
              <label htmlFor="rep-hint" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Patokan Lokasi (opsional)
              </label>
              <Input
                id="rep-hint"
                value={addressHint}
                onChange={(e) => setAddressHint(e.target.value)}
                placeholder="Contoh: Depan SDN 1 atau pertigaan Pasar Sidareja"
              />
            </div>
          </div>
        )}

        {/* STEP 3: Foto Before, Judul, Deskripsi, Mode Rahasia */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="rep-photos" className="text-sm font-semibold text-[#112B44]">
                  Foto Kondisi Awal (wajib 1–3 foto, maks. 5 MB/file)
                </label>
                <span className="font-mono text-xs font-semibold text-[#64748B] tabular-nums">
                  {photos.length}/3
                </span>
              </div>

              <div className="flex flex-wrap gap-3">
                {photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative h-24 w-36 overflow-clip rounded-xl border border-[#DDE5EE]"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={`Pratinjau foto ${idx + 1}`}
                      className="block h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Hapus foto ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-[#112B44]/85 text-white cursor-pointer border-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {photos.length < 3 && (
                  <label
                    htmlFor="rep-photos"
                    className="flex h-24 w-48 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#7B8FA6] bg-[#F4F7FA] text-sm font-semibold text-[#112B44] hover:bg-[#EBF1F6]"
                  >
                    <Camera className="h-5 w-5 text-[#475569]" strokeWidth={1.75} />
                    <span>Unggah Foto</span>
                    <span className="text-xs font-normal text-[#64748B]">JPG / PNG / WEBP</span>
                    <input
                      id="rep-photos"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      multiple
                      onChange={handlePhotoChange}
                      className="sr-only"
                    />
                  </label>
                )}
                {!liveMode && photos.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setPhotos([{ previewUrl: '/images/road-sadabumi.jpg' }])}
                    className="self-end pb-1 text-xs font-semibold text-[#077A57] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    Gunakan contoh foto lapangan Cilacap
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="rep-title" className="mb-1.5 block text-[15px] font-semibold text-[#112B44]">
                Judul Singkat <span className="font-normal text-[#5B687A]">(opsional)</span>
              </label>
              <Input
                id="rep-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder={autoTitlePreview}
              />
              <p className="mt-1.5 text-[13px] text-[#5B687A]">
                Boleh dikosongkan. Jika kosong, sistem otomatis mengisi:{' '}
                <strong className="text-[#112B44]">{autoTitlePreview}</strong>
              </p>
            </div>

            <div>
              <label htmlFor="rep-desc" className="mb-1.5 block text-sm font-semibold text-[#112B44]">
                Uraian Kondisi Lapangan (20–2.000 karakter)
              </label>
              <Textarea
                id="rep-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Jelaskan kondisi kerusakan, dampaknya bagi warga, dan sejak kapan terjadi..."
              />
              {hasCensoredPii && (
                <p className="mt-1.5 text-xs font-semibold text-[#065F46]">
                  Perlindungan privasi aktif: NIK / nomor HP yang terdeteksi otomatis disensor.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-2.5">
              {selectedCategory?.recommendSecret && (
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#92400E]">
                  <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>
                    Kategori ini sensitif. Mode Rahasia disarankan untuk melindungi identitas Anda.
                  </span>
                </div>
              )}
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={isSecret}
                  onChange={(e) => setIsSecret(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#112B44]"
                />
                <div className="text-sm">
                  <div className="font-bold text-[#112B44]">Aktifkan Laporan Rahasia Ber-Token</div>
                  <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                    Laporan tidak muncul di peta maupun daftar publik, dan nama Anda disembunyikan
                    dari Admin Unit serta Petugas Lapangan.
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* STEP 4: Ringkasan */}
        {step === 3 && (
          <div className="space-y-4 rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-5 text-[15px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE5EE] pb-3.5">
              <span className="font-display text-lg font-bold text-[#112B44]">{effectiveTitle}</span>
              {isSecret && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#112B44]">
                  <Lock className="h-4 w-4 text-[#077A57]" /> Mode Rahasia Aktif
                </span>
              )}
            </div>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-[13px] text-[#5B687A]">Kategori</dt>
                <dd className="font-semibold text-[#112B44]">{selectedCategory?.name}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-[#5B687A]">Dinas Tujuan</dt>
                <dd className="font-semibold text-[#112B44]">{autoRoutedUnitName}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-[#5B687A]">Wilayah &amp; Koordinat</dt>
                <dd className="font-semibold text-[#112B44]">
                  {selectedVillage?.name}, Kec. {selectedDistrict?.name} ({coords.lat}, {coords.lng})
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-[#5B687A]">Target Penanganan</dt>
                <dd className="font-semibold text-[#112B44]">
                  Maksimal {selectedCategory?.slaHours} jam untuk perbaikan rutin
                </dd>
              </div>
            </dl>
            <div className="border-t border-[#DDE5EE] pt-3.5">
              <div className="text-xs text-[#64748B] mb-1">Uraian (tersensor otomatis):</div>
              <p className="text-[#112B44] leading-relaxed">{sanitizedPreview}</p>
            </div>
            <div className="flex gap-2.5">
              {photos.map((photo, idx) => (
                <img
                  key={idx}
                  src={photo.previewUrl}
                  alt={`Bukti ${idx + 1}`}
                  className="h-20 w-28 rounded-lg border border-[#DDE5EE] object-cover"
                />
              ))}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between border-t border-[#DDE5EE] pt-5">
          <Button
            variant="outline"
            disabled={step === 0}
            onClick={() => {
              setFormError(null);
              setStep((s) => Math.max(0, s - 1));
            }}
          >
            Kembali
          </Button>

          {step < 3 ? (
            <Button
              variant="primary"
              isLoading={checkingNearby}
              onClick={() => void handleStepNext()}
            >
              Lanjutkan
            </Button>
          ) : (
            <Button
              variant="emerald"
              isLoading={submitMut.isPending}
              onClick={() => submitMut.mutate()}
            >
              Kirim Laporan Sekarang
            </Button>
          )}
        </div>
      </div>

      {/* Native <dialog> Soft Confirmation Modal (FR-010) */}
      <ModalDialog
        open={softModalOpen}
        onClose={() => setSoftModalOpen(false)}
        title={`Terdapat laporan ${selectedCategory?.shortName ?? ''} serupa di dekat lokasi Anda`}
        description="Mendukung laporan yang sama akan menaikkan prioritas penanganan tanpa membuat tiket ganda. Anda tetap bebas melanjutkan jika lokasi berbeda."
      >
        <div className="space-y-3">
          <div className="stable-scroll max-h-64 divide-y divide-[#DDE5EE] rounded-xl border border-[#DDE5EE]">
            {nearbyMatches.map(({ report, distanceMeters }) => {
              const thumb =
                report.beforePhotoUrl ??
                report.photos.find((p) => p.type === 'BEFORE')?.url ??
                null;
              return (
                <div key={report.id} className="flex gap-3 p-3.5">
                  <ReportCardImage
                    compact
                    src={thumb}
                    alt={report.title}
                    className="h-18 w-22 rounded-lg border border-[#DDE5EE]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status={report.status} compact />
                      <span className="font-mono text-xs font-bold text-[#112B44] tabular-nums">
                        {distanceMeters} m
                      </span>
                    </div>
                    <div className="line-clamp-1 text-sm font-bold text-[#112B44]">
                      {report.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[#64748B] tabular-nums">
                        {report.upvoteCount} dukungan warga
                      </span>
                      <Button
                        size="sm"
                        variant="emerald"
                        isLoading={upvoteMut.isPending}
                        onClick={() => upvoteMut.mutate(report.id)}
                      >
                        Ya, Masalah Sama (+1)
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-end pt-1">
            <Button
              variant="outline"
              onClick={() => {
                setSoftModalOpen(false);
                setStep(2);
              }}
            >
              Bukan, Ini Lokasi Berbeda
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
