const ICON_BASE = 'https://cdn.paldb.cc/image/Pal/Texture/UI/InGame';

export type WorkType =
  | 'emit_flame'
  | 'watering'
  | 'seeding'
  | 'generate_electricity'
  | 'handcraft'
  | 'collection'
  | 'deforest'
  | 'mining'
  | 'oil_extraction'
  | 'product_medicine'
  | 'cool'
  | 'transport'
  | 'monster_farm';

export type WorkSuitability = Record<WorkType, number>;

export const WORK_TYPE_ORDER: WorkType[] = [
  'emit_flame',
  'watering',
  'seeding',
  'generate_electricity',
  'handcraft',
  'collection',
  'deforest',
  'mining',
  'product_medicine',
  'cool',
  'transport',
  'monster_farm',
];

export const WORK_TYPES: Record<WorkType, { label: string; className: string; iconUrl: string }> = {
  emit_flame: {
    label: '生火',
    className: 'work-fire',
    iconUrl: `${ICON_BASE}/T_icon_palwork_00.webp`,
  },
  watering: {
    label: '浇水',
    className: 'work-water',
    iconUrl: `${ICON_BASE}/T_icon_palwork_01.webp`,
  },
  seeding: {
    label: '播种',
    className: 'work-grass',
    iconUrl: `${ICON_BASE}/T_icon_palwork_02.webp`,
  },
  generate_electricity: {
    label: '发电',
    className: 'work-electric',
    iconUrl: `${ICON_BASE}/T_icon_palwork_03.webp`,
  },
  handcraft: {
    label: '手工',
    className: 'work-handcraft',
    iconUrl: `${ICON_BASE}/T_icon_palwork_04.webp`,
  },
  collection: {
    label: '采集',
    className: 'work-collection',
    iconUrl: `${ICON_BASE}/T_icon_palwork_05.webp`,
  },
  deforest: {
    label: '伐木',
    className: 'work-deforest',
    iconUrl: `${ICON_BASE}/T_icon_palwork_06.webp`,
  },
  mining: {
    label: '采矿',
    className: 'work-mining',
    iconUrl: `${ICON_BASE}/T_icon_palwork_07.webp`,
  },
  oil_extraction: {
    label: '采油',
    className: 'work-oil',
    iconUrl: `${ICON_BASE}/T_icon_palwork_09.webp`,
  },
  product_medicine: {
    label: '制药',
    className: 'work-medicine',
    iconUrl: `${ICON_BASE}/T_icon_palwork_08.webp`,
  },
  cool: {
    label: '冷却',
    className: 'work-cool',
    iconUrl: `${ICON_BASE}/T_icon_palwork_10.webp`,
  },
  transport: {
    label: '搬运',
    className: 'work-transport',
    iconUrl: `${ICON_BASE}/T_icon_palwork_11.webp`,
  },
  monster_farm: {
    label: '牧场',
    className: 'work-farm',
    iconUrl: `${ICON_BASE}/T_icon_palwork_12.webp`,
  },
};

export const EMPTY_WORK_SUITABILITY: WorkSuitability = {
  emit_flame: 0,
  watering: 0,
  seeding: 0,
  generate_electricity: 0,
  handcraft: 0,
  collection: 0,
  deforest: 0,
  mining: 0,
  oil_extraction: 0,
  product_medicine: 0,
  cool: 0,
  transport: 0,
  monster_farm: 0,
};

export interface ActiveWorkEntry {
  type: WorkType;
  level: number;
}

export function getPalWorkSuitability(pal: { workSuitability?: WorkSuitability }): WorkSuitability {
  return pal.workSuitability ?? EMPTY_WORK_SUITABILITY;
}

export function getActiveWorkEntries(suitability: WorkSuitability): ActiveWorkEntry[] {
  return WORK_TYPE_ORDER.map((type) => ({ type, level: suitability[type] })).filter((w) => w.level > 0);
}
