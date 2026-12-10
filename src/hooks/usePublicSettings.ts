'use client';
import { useEffect, useState } from 'react';

type PublicSettings = { hasProgress?: boolean; theme?: { primaryColor?: string; secondaryColor?: string; typography?: string } | null; featureOrder?: string[]; states: Record<string, string>; features: Record<string, boolean>; units: Record<string, { tourUrl: string | null; bedrooms: number | null; bathrooms: number | null; dimensions: number | null }> };
export function usePublicSettings() {
  const [settings, setSettings] = useState<PublicSettings>({ states: {}, features: {}, units: {} });
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public-settings', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data) setSettings(data); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return settings;
}
export function publicUnitStatus(state?: string): 'sold' | 'reserved' | 'available' | undefined {
  return state === 'SOLD' ? 'sold' : state === 'RESERVED' ? 'reserved' : state === 'AVAILABLE' ? 'available' : undefined;
}

import { hasUpdatedTypology } from '@/data/typology-assets';
import { occupiedUnitAreas, type Unit } from '@/data/floors';
import { isPublishableTourTarget } from '@/data/unit-tours';
export function mergePublicUnit(unit: Unit, settings: PublicSettings): Unit {
  const detail = settings.units[unit.id];
  const tourUrl = [detail?.tourUrl, unit.tourUrl].find(isPublishableTourTarget);
  return { ...unit, tourUrl, status: publicUnitStatus(settings.states[unit.id]) ?? unit.status,
    ...(detail ? { bedrooms: hasUpdatedTypology(unit.assetId) ? unit.bedrooms : detail.bedrooms ?? unit.bedrooms, bathrooms: hasUpdatedTypology(unit.assetId) ? unit.bathrooms : detail.bathrooms ?? unit.bathrooms, dimensions: occupiedUnitAreas[unit.id] ?? detail.dimensions ?? unit.dimensions } : {}) };
}
