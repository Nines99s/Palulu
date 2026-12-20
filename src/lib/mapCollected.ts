import raw from '../data/map-pois.json';
import legacy from '../data/map-legacy.json';
import type { MapPoiData, MapPoiMarker } from '../types/map';
import { markerKey } from './mapProject';

export function indexMap(rows: MapPoiMarker[]) {
  const markers = rows.map((p) => ({ ...p, id: markerKey(p) }));
  const ids = new Set(markers.map((p) => p.id));
  if (ids.size !== markers.length) throw Error('重复地图点位');
  const aliases = new Map(Object.entries(legacy));
  function resolve(id: string) {
    const key = aliases.get(id) ?? id;
    return ids.has(key) ? key : undefined;
  }
  return { markers, resolve };
}

export const poiData = { ...raw, ...indexMap((raw as MapPoiData).markers) };
