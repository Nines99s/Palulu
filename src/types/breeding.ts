import type { WorkSuitability } from '../data/workSuitability';

export interface Pal {
  devName: string;
  index: string;
  nameEn: string;
  nameZh: string;
  elements: string[];
  combiRank: number | null;
  sortOrder: number;
  /** 是否可通过标准公式成为子代（已核对的常规公式池） */
  formulaEligible: boolean;
  mutation: boolean;
  canParent: boolean;
  workStatus: 'listed' | 'unknown';
  /** 是否出现在配种查询可选列表中 */
  canBeChild: boolean;
  iconUrl: string;
  indexOrder: number;
  /** 工作适性等级（0 = 无，1+ = 等级，1.0 部分帕鲁可超过 4） */
  workSuitability?: WorkSuitability;
  /** 牧场产出物品（中文名） */
  farmDrops?: string[];
  /** 普通体型击败/捕获/肢解掉落 */
  normalButcherDrops?: PalDrop[];
  /** 头目体型击败/捕获/肢解掉落 */
  bossButcherDrops?: BossPalDrop[];
}

/** 帕鲁击败、捕获或肢解时的物品掉落（三者掉落表相同） */
export interface PalDrop {
  /** 物品中文名 */
  itemName: string;
  /** 掉落概率 0–100 */
  dropRate: number;
  minDrop: number;
  maxDrop: number;
}

/** 头目体型掉落（paldb 以 Lv.70 / Lv.80 等阶区分） */
export interface BossPalDrop extends PalDrop {
  minLevel: number;
}

export type UniqueBreedType = 'unique' | 'same_species';

export type Sex = 'Male' | 'Female';

export interface ParentConditions {
  sexA?: Sex;
  sexB?: Sex;
  ruleId?: string;
}

export interface UniqueBreed extends ParentConditions {
  type: UniqueBreedType;
  parentA: string;
  parentB: string;
  child: string;
}

export interface BreedingData {
  meta: {
    version: string;
    generatedAt: string;
    sources: string[];
    formula: string;
    palCount: number;
    breedableCount: number;
    uniqueBreedCount: number;
    dataVersion: string;
    formulaEligibleCount: number;
    sameSpeciesCount: number;
  };
  pals: Pal[];
  uniqueBreeds: UniqueBreed[];
}

export type UnifiedQueryKind =
  | 'forward'
  | 'find_parent_a'
  | 'find_parent_b'
  | 'find_all_pairs'
  | 'incomplete';

export interface UnifiedQueryResult {
  kind: UnifiedQueryKind;
  outcomes?: BreedingResult[];
  pairs?: BreedingPair[];
  /** A、B、C 均已指定，但 A+B 的实际结果与 C 不一致 */
  mismatch?: boolean;
}

export interface BreedingPair extends ParentConditions {
  parentA: Pal;
  parentB: Pal;
  isUnique: boolean;
}

export interface BreedingResult extends ParentConditions {
  child: Pal;
  method: 'unique' | 'same_species' | 'formula';
  childRank?: number;
}

export interface BreedingStep extends ParentConditions {
  lineage: Pal;
  mate: Pal;
  child: Pal;
  method: BreedingResult['method'];
  childRank?: number;
}

export interface BreedingChain {
  steps: BreedingStep[];
  length: number;
  requiredMates: Pal[];
}

export type AppMode = 'single' | 'chain' | 'tree';
