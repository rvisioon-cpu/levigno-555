import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorsData } from '../../src/data/floors.js';
import { getTours } from '../../src/data/tours.js';
import { isPublishableTourTarget, unitTourUrls } from '../../src/data/unit-tours.js';
import { mergePublicUnit } from '../../src/hooks/usePublicSettings.js';

const invalidTour = 'https://kuula.co/share/collection/7dX0x?logo=-1&card=1';
const unit1602 = floorsData.flatMap(floor => floor.units).find(unit => unit.id === '1602')!;

test('1602 no longer exposes the retired tour and keeps its T15 unit data', () => {
  const settings = { states: {}, features: {}, units: {
    '1602': { tourUrl: invalidTour, bedrooms: 2, bathrooms: 2, dimensions: 76.71 }
  } };
  const unit = mergePublicUnit(unit1602, settings);
  assert.equal(unit.tourUrl, undefined);
  assert.equal(unit.assetId, 'T15');
  assert.equal(unit.dimensions, 44.16);
  assert.equal(unit.bedrooms, 1);
  assert.equal(unit.bathrooms, 1);
  assert.equal(unit.hasGallery, true);
  assert.equal(getTours().some(tour => tour.id === 'unit-1602'), false);
});

test('only the outdated Kuula collection is filtered, including management overrides', () => {
  assert.equal(isPublishableTourTarget(invalidTour), false);
  assert.equal(isPublishableTourTarget('https://www.kuula.co/share/collection/7dX0x/'), false);
  assert.equal(isPublishableTourTarget(unitTourUrls['201']), true);
  assert.equal(isPublishableTourTarget('/tours/internal/index.html'), true);
  assert.ok(getTours().some(tour => tour.id === 'building-main'));
  assert.ok(getTours().some(tour => tour.id === 'unit-201'));
});
