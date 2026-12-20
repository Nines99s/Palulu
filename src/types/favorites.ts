import type { ParentConditions } from './breeding';

export type FavoriteKind = 'single_pair' | 'chain';

interface FavoriteBase {
  id: string;
  kind: FavoriteKind;
  createdAt: number;
  resultDevName: string;
  resultNameZh: string;
  resultNameEn: string;
}

export interface SinglePairFavorite extends FavoriteBase, ParentConditions {
  kind: 'single_pair';
  parentADevName: string;
  parentBDevName: string;
  parentANameZh: string;
  parentBNameZh: string;
  parentANameEn: string;
  parentBNameEn: string;
  isUnique: boolean;
  method?: 'unique' | 'same_species' | 'formula';
}

export interface ChainStepFavorite extends ParentConditions {
  lineageDevName: string;
  mateDevName: string;
  childDevName: string;
  lineageNameZh: string;
  mateNameZh: string;
  childNameZh: string;
  method: 'unique' | 'same_species' | 'formula';
}

export interface ChainFavorite extends FavoriteBase {
  kind: 'chain';
  startDevName: string;
  goalDevName: string;
  startNameZh: string;
  goalNameZh: string;
  steps: ChainStepFavorite[];
  length: number;
}

export type Favorite = SinglePairFavorite | ChainFavorite;

export type SinglePairFavoriteInput = Omit<SinglePairFavorite, 'id' | 'createdAt'>;
export type ChainFavoriteInput = Omit<ChainFavorite, 'id' | 'createdAt'>;
export type FavoriteInput = SinglePairFavoriteInput | ChainFavoriteInput;
