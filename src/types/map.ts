export type MapPoiCategory = 'effigy' | 'journal' | 'skill_fruit' | 'enemy_camp';

export interface MapPoiMarker {
  id: string;
  category: MapPoiCategory;
  /** 中文显示名，雕像类按帕鲁区分如「翠叶鼠雕像」 */
  label: string;
  type: string;
  worldX: number;
  worldY: number;
  mapX: number;
  mapY: number;
}

export interface MapPoiData {
  meta: {
    source: string;
    generatedAt: string;
    counts: {
      effigy: number;
      journal: number;
      skill_fruit: number;
      enemy_camp: number;
      skippedOffMap: number;
    };
  };
  markers: MapPoiMarker[];
}

export const EFFIGY_GROUP = {
  label: '帕鲁雕像',
  description: '可献给力量之像提升能力',
  color: '#fbbf24',
} as const;

export const JOURNAL_FILTER = {
  id: 'journal' as const,
  label: '手记',
  description: '漂流者日记与角色笔记',
  color: '#38bdf8',
};

export const SKILL_FRUIT_FILTER = {
  id: 'skill_fruit' as const,
  label: '技能果树',
  description: '可采集技能果实，学习帕鲁主动技能',
  color: '#a855f7',
};

export const ENEMY_CAMP_FILTER = {
  id: 'enemy_camp' as const,
  label: '敌人据点',
  description: '盗猎团、保护团体等敌对阵营营地',
  color: '#ef4444',
};
