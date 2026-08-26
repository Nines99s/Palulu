export type AppSection = 'home' | 'breeding' | 'wiki' | 'map';

export type WikiTopicId = 'passives' | 'activeSkills' | 'workDex' | 'breeding';

/** 跨分区跳转时携带的意图（可选） */
export interface BreedingNavigationIntent {
  childDevName?: string;
  startDevName?: string;
  goalDevName?: string;
}
