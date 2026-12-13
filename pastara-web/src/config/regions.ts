import { isPointInCilacapPolygon } from '@/config/cilacapBoundary';
import type { District, Village } from '@/types/pastara';

/**
 * Kabupaten Cilacap bounding box (PRD_Pastara.pdf BR-036).
 */
export const CILACAP_BOUNDS = {
  minLat: -7.85,
  maxLat: -7.15,
  minLng: 108.5,
  maxLng: 109.45,
  center: [-7.58, 108.97] as [number, number],
  defaultZoom: 10,
};

/**
 * Checks whether a coordinate lies within Kabupaten Cilacap using fast bounding-box
 * rejection followed by deterministic Ray-Casting against the official OSM boundary polygon.
 * Synchronized bit-for-bit with backend `App\Support\CilacapBoundary::contains()`.
 */
export function isWithinCilacapBounds(lat: number, lng: number): boolean {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < CILACAP_BOUNDS.minLat ||
    lat > CILACAP_BOUNDS.maxLat ||
    lng < CILACAP_BOUNDS.minLng ||
    lng > CILACAP_BOUNDS.maxLng
  ) {
    return false;
  }

  return isPointInCilacapPolygon(lat, lng);
}

/**
 * All 24 Kecamatan of Kabupaten Cilacap (PRD_Pastara.pdf Bab 2.2).
 */
export const DEFAULT_DISTRICTS: District[] = [
  { id: 'kec-cilacap-tengah', name: 'Cilacap Tengah', lat: -7.7165, lng: 109.0154 },
  { id: 'kec-cilacap-selatan', name: 'Cilacap Selatan', lat: -7.7376, lng: 109.0078 },
  { id: 'kec-cilacap-utara', name: 'Cilacap Utara', lat: -7.6845, lng: 109.0352 },
  { id: 'kec-majenang', name: 'Majenang', lat: -7.2995, lng: 108.7634 },
  { id: 'kec-patimuan', name: 'Patimuan', lat: -7.5865, lng: 108.7712 },
  { id: 'kec-sidareja', name: 'Sidareja', lat: -7.4842, lng: 108.7924 },
  { id: 'kec-jeruklegi', name: 'Jeruklegi', lat: -7.6145, lng: 109.0195 },
  { id: 'kec-kesugihan', name: 'Kesugihan', lat: -7.6264, lng: 109.1021 },
  { id: 'kec-maos', name: 'Maos', lat: -7.6194, lng: 109.1468 },
  { id: 'kec-kroya', name: 'Kroya', lat: -7.6328, lng: 109.2471 },
  { id: 'kec-adipala', name: 'Adipala', lat: -7.6745, lng: 109.1704 },
  { id: 'kec-binangun', name: 'Binangun', lat: -7.6842, lng: 109.2661 },
  { id: 'kec-nusawungu', name: 'Nusawungu', lat: -7.6851, lng: 109.3422 },
  { id: 'kec-sampang', name: 'Sampang', lat: -7.5681, lng: 109.2054 },
  { id: 'kec-wanareja', name: 'Wanareja', lat: -7.3264, lng: 108.6789 },
  { id: 'kec-cimanggu', name: 'Cimanggu', lat: -7.3502, lng: 108.8415 },
  { id: 'kec-dayeuhluhur', name: 'Dayeuhluhur', lat: -7.2591, lng: 108.6184 },
  { id: 'kec-karangpucung', name: 'Karangpucung', lat: -7.4104, lng: 108.8982 },
  { id: 'kec-gandrungmangu', name: 'Gandrungmangu', lat: -7.5295, lng: 108.8594 },
  { id: 'kec-kawunganten', name: 'Kawunganten', lat: -7.5812, lng: 108.9125 },
  { id: 'kec-bantarsari', name: 'Bantarsari', lat: -7.5418, lng: 108.8902 },
  { id: 'kec-kedungreja', name: 'Kedungreja', lat: -7.5152, lng: 108.7654 },
  { id: 'kec-cipari', name: 'Cipari', lat: -7.4412, lng: 108.7845 },
  { id: 'kec-kampung-laut', name: 'Kampung Laut', lat: -7.6945, lng: 108.8562 },
];

export const DEFAULT_VILLAGES: Village[] = [
  { id: 'des-sadabumi', districtId: 'kec-majenang', name: 'Desa Sadabumi', kind: 'DESA', opdUnitId: 'unit-desa-sadabumi' },
  { id: 'des-pahonjean', districtId: 'kec-majenang', name: 'Desa Pahonjean', kind: 'DESA', opdUnitId: null },
  { id: 'des-sindangsari', districtId: 'kec-majenang', name: 'Desa Sindangsari', kind: 'DESA', opdUnitId: null },
  { id: 'des-purwodadi', districtId: 'kec-patimuan', name: 'Desa Purwodadi', kind: 'DESA', opdUnitId: 'unit-desa-purwodadi' },
  { id: 'des-patimuan', districtId: 'kec-patimuan', name: 'Desa Patimuan', kind: 'DESA', opdUnitId: null },
  { id: 'kel-sidanegara', districtId: 'kec-cilacap-tengah', name: 'Kelurahan Sidanegara', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'kel-donan', districtId: 'kec-cilacap-tengah', name: 'Kelurahan Donan', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'kel-sidakaya', districtId: 'kec-cilacap-selatan', name: 'Kelurahan Sidakaya', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'kel-tambakreja', districtId: 'kec-cilacap-selatan', name: 'Kelurahan Tambakreja', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'kel-gumilir', districtId: 'kec-cilacap-utara', name: 'Kelurahan Gumilir', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'kel-karangtalun', districtId: 'kec-cilacap-utara', name: 'Kelurahan Karangtalun', kind: 'KELURAHAN', opdUnitId: null },
  { id: 'des-sidareja', districtId: 'kec-sidareja', name: 'Desa Sidareja', kind: 'DESA', opdUnitId: null },
  { id: 'des-tinggarjaya', districtId: 'kec-sidareja', name: 'Desa Tinggarjaya', kind: 'DESA', opdUnitId: null },
  { id: 'des-tritih-lor', districtId: 'kec-jeruklegi', name: 'Desa Tritih Lor', kind: 'DESA', opdUnitId: null },
  { id: 'des-jeruklegi-kulon', districtId: 'kec-jeruklegi', name: 'Desa Jeruklegi Kulon', kind: 'DESA', opdUnitId: null },
  { id: 'des-jangrana', districtId: 'kec-kesugihan', name: 'Desa Jangrana', kind: 'DESA', opdUnitId: null },
  { id: 'des-kesugihan', districtId: 'kec-kesugihan', name: 'Desa Kesugihan', kind: 'DESA', opdUnitId: null },
  { id: 'des-klapagada', districtId: 'kec-maos', name: 'Desa Klapagada', kind: 'DESA', opdUnitId: null },
  { id: 'des-kroya', districtId: 'kec-kroya', name: 'Desa Kroya', kind: 'DESA', opdUnitId: null },
  { id: 'des-bajing', districtId: 'kec-kroya', name: 'Desa Bajing', kind: 'DESA', opdUnitId: null },
  { id: 'des-adiraja', districtId: 'kec-adipala', name: 'Desa Adiraja', kind: 'DESA', opdUnitId: null },
  { id: 'des-widarapayung', districtId: 'kec-binangun', name: 'Desa Widarapayung Kulon', kind: 'DESA', opdUnitId: null },
  { id: 'des-nusawungu', districtId: 'kec-nusawungu', name: 'Desa Nusawungu', kind: 'DESA', opdUnitId: null },
  { id: 'des-sampang', districtId: 'kec-sampang', name: 'Desa Sampang', kind: 'DESA', opdUnitId: null },
  { id: 'des-sidamulya', districtId: 'kec-wanareja', name: 'Desa Sidamulya', kind: 'DESA', opdUnitId: null },
  { id: 'des-madura', districtId: 'kec-wanareja', name: 'Desa Madura', kind: 'DESA', opdUnitId: null },
  { id: 'des-cijati', districtId: 'kec-cimanggu', name: 'Desa Cijati', kind: 'DESA', opdUnitId: null },
  { id: 'des-panulisan', districtId: 'kec-dayeuhluhur', name: 'Desa Panulisan', kind: 'DESA', opdUnitId: null },
  { id: 'des-karangpucung', districtId: 'kec-karangpucung', name: 'Desa Karangpucung', kind: 'DESA', opdUnitId: null },
  { id: 'des-gandrungmangu', districtId: 'kec-gandrungmangu', name: 'Desa Gandrungmangu', kind: 'DESA', opdUnitId: null },
  { id: 'des-kawunganten', districtId: 'kec-kawunganten', name: 'Desa Kawunganten', kind: 'DESA', opdUnitId: null },
  { id: 'des-bantarsari', districtId: 'kec-bantarsari', name: 'Desa Bantarsari', kind: 'DESA', opdUnitId: null },
  { id: 'des-kedungreja', districtId: 'kec-kedungreja', name: 'Desa Kedungreja', kind: 'DESA', opdUnitId: null },
  { id: 'des-cipari', districtId: 'kec-cipari', name: 'Desa Cipari', kind: 'DESA', opdUnitId: null },
  { id: 'des-ujungalang', districtId: 'kec-kampung-laut', name: 'Desa Ujungalang', kind: 'DESA', opdUnitId: null },
];
