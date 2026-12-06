import type { Timestamp } from 'firebase/firestore';
import type { AreaUnit, GrowingPurpose, SpaceType } from '../types';

export function formatDate(value?: Timestamp): string {
  if (!value) return '—';
  return value.toDate().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: Timestamp): string {
  if (!value) return '—';
  return value.toDate().toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysFromNow(value?: Timestamp): number | null {
  if (!value) return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = value.toDate();
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function formatLkr(value?: number): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—';
  return `Rs. ${value.toLocaleString('en-LK')}`;
}

export function formatArea(value: number, unit: AreaUnit): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString('en-LK')} ${unit}`;
}

export function formatDistance(meters?: number): string {
  if (meters === undefined || meters === null) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function initials(name?: string, fallback = 'SE'): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
  open_ground: 'Open ground',
  raised_bed: 'Raised bed',
  grow_bags_pots: 'Grow bags / pots',
  net_house: 'Net house',
  container: 'Container',
};

export const PURPOSE_LABELS: Record<GrowingPurpose, string> = {
  household_consumption: 'Household consumption',
  commercial_sale: 'Commercial sale',
};

export const AREA_UNITS: Array<{ value: AreaUnit; label: string }> = [
  { value: 'perches', label: 'Perches' },
  { value: 'roods', label: 'Roods' },
  { value: 'acres', label: 'Acres' },
  { value: 'hectares', label: 'Hectares' },
  { value: 'sqft', label: 'Square feet' },
];

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const radius = 6_371_000;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
