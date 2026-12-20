import type { Favorite } from '../types/favorites';
import type { BreedingContext } from './breeding';
import { favoriteId } from './favorites';
import { poiData } from './mapCollected';
import raw from '../data/breeding-data.json';

export const storageKey = 'palu-personal-v2';
const version = raw.meta.dataVersion;
const validString = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
type Saved = Favorite & { savedVersion?: string };
export interface Profile {
  schema: 2;
  world: 'palpagos';
  dataVersion: string;
  favorites: Saved[];
  collected: string[];
  pending: unknown[];
}

function validFavorite(x: unknown): x is Saved {
  if (!record(x) || !Number.isSafeInteger(x.createdAt) || !validString(x.resultDevName) ||
    !validString(x.resultNameZh) || typeof x.resultNameEn !== 'string' ||
    (x.savedVersion !== undefined && !validString(x.savedVersion))) return false;
  function conditions(row: Record<string, unknown>) {
    return ['sexA', 'sexB'].every((k) => [undefined, 'Female', 'Male'].includes(row[k] as string)) &&
      (row.ruleId === undefined || validString(row.ruleId)) &&
      [undefined, 'unique', 'formula', 'same_species'].includes(row.method as string);
  }
  if (x.kind === 'single_pair') {
    return conditions(x) && typeof x.isUnique === 'boolean' &&
      [x.parentADevName, x.parentBDevName, x.parentANameZh, x.parentBNameZh].every(validString);
  }
  if (x.kind !== 'chain' || !Array.isArray(x.steps) || !x.steps.length || x.steps.length > 5 ||
    x.length !== x.steps.length || x.resultDevName !== x.goalDevName ||
    ![x.startDevName, x.startNameZh, x.goalNameZh].every(validString)) return false;
  let parent = x.startDevName;
  for (const step of x.steps) {
    if (!record(step) || !conditions(step) || step.lineageDevName !== parent ||
      ![step.mateDevName, step.childDevName, step.lineageNameZh, step.mateNameZh, step.childNameZh].every(validString)) return false;
    parent = step.childDevName;
  }
  return parent === x.goalDevName;
}

export function reviewFavorite(f: Favorite, ctx: BreedingContext) {
  const steps = f.kind === 'chain' ? f.steps : [{ ...f, lineageDevName: f.parentADevName,
    mateDevName: f.parentBDevName, childDevName: f.resultDevName }];
  return steps.flatMap((s, i) => {
    const a = ctx.palByDev.get(s.lineageDevName), b = ctx.palByDev.get(s.mateDevName);
    const label = f.kind === 'chain' ? '第 ' + (i + 1) + ' 步' : '配方';
    if (!a?.canParent || !b?.canParent) return [label + '亲本不可用'];
    const rows = ctx.breedAll(a, b);
    const hit = rows.find((r) => r.child.devName === s.childDevName);
    if (!hit) return [label + '失效，当前子代为 ' + rows.map((r) => r.child.nameZh).join('、')];
    if (s.sexA !== hit.sexA || s.sexB !== hit.sexB) return [label + '性别条件有变化，请核对'];
    if ((s.method && s.method !== hit.method) || (s.ruleId && s.ruleId !== hit.ruleId) ||
      (f.kind === 'single_pair' && f.isUnique !== (hit.method === 'unique'))) return [label + '配种方式有变化'];
    return [];
  });
}

export function normalize(input: unknown): Profile {
  if (!record(input) || ![1, 2].includes(input.schema as number) ||
    (input.schema === 2 && (input.world !== 'palpagos' || !validString(input.dataVersion) || !Array.isArray(input.pending))) ||
    (input.world !== undefined && input.world !== 'palpagos') ||
    !Array.isArray(input.collected) || !Array.isArray(input.favorites)) throw Error('备份格式、版本或地图不兼容');
  const pending = Array.isArray(input.pending) ? [...input.pending] : [];
  const collected = new Set<string>();
  for (const value of input.collected) {
    const id = validString(value) && poiData.resolve(value);
    if (id) collected.add(id);
    else pending.push({ marker: value });
  }
  const favorites = new Map<string, Saved>();
  for (const f of input.favorites) {
    if (!validFavorite(f)) { pending.push({ favorite: f }); continue; }
    const id = favoriteId(f);
    const savedVersion = f.savedVersion ?? (validString(input.dataVersion) ? input.dataVersion : '旧版');
    if (favorites.has(id)) pending.push({ duplicate: f });
    else favorites.set(id, { ...f, id, savedVersion });
  }
  return { schema: 2, world: 'palpagos', dataVersion: version,
    favorites: [...favorites.values()], collected: [...collected], pending };
}

export function mergeProfile(base: Profile, incoming: Profile) {
  const old = new Map(base.favorites.map((f) => [f.id, f]));
  const additions = incoming.favorites.filter((f) => !old.has(f.id));
  const conflicts = incoming.favorites.filter((f) => {
    const local = old.get(f.id);
    return local && JSON.stringify({ ...local, createdAt: 0 }) !== JSON.stringify({ ...f, createdAt: 0 });
  });
  const collected = [...new Set([...base.collected, ...incoming.collected])];
  const pending = new Map(base.pending.map((v) => [JSON.stringify(v), v]));
  for (const item of [...incoming.pending, ...conflicts.map((conflict) => ({ conflict }))]) pending.set(JSON.stringify(item), item);
  const profile = { ...base, collected, favorites: [...additions, ...base.favorites], pending: [...pending.values()] };
  return { profile, conflicts: conflicts.length, newFavorites: additions.length, newMarkers: collected.length - base.collected.length,
    unmatched: incoming.pending.length, repeated: incoming.collected.length + incoming.favorites.length -
      additions.length - (collected.length - base.collected.length) - conflicts.length };
}

export interface Session {
  profile: Profile;
  previous?: Profile;
  snapshot: string | null;
  error?: string;
  damaged?: string;
}

export function loadSession(): Session {
  let snapshot: string | null = null;
  try {
    snapshot = localStorage.getItem(storageKey);
    if (snapshot !== null) {
      const value = JSON.parse(snapshot);
      return { snapshot, profile: normalize(value.profile), previous: value.previous ? normalize(value.previous) : undefined };
    }
    const pending: unknown[] = [];
    function legacy(key: string) {
      const text = localStorage.getItem(key);
      if (text === null) return [];
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) return data;
      } catch { /* preserve raw input */ }
      pending.push({ key, text });
      return [];
    }
    return { snapshot, profile: normalize({ schema: 1, favorites: legacy('palu-favorites-v1'),
      collected: legacy('palu-map-collected-v1'), pending }) };
  } catch {
    return { snapshot, profile: normalize({ schema: 1, favorites: [], collected: [] }),
      damaged: snapshot ?? '', error: '存储不可读，已暂停写入。请先备份原文并检查浏览器存储权限或文件。' };
  }
}

export function commit(session: Session, profile: Profile, previous = session.previous): Session {
  if (session.damaged !== undefined) return session;
  try {
    if (localStorage.getItem(storageKey) !== session.snapshot) {
      return { ...session, error: '其他页面已修改数据，请刷新后再试。' };
    }
    const snapshot = JSON.stringify({ profile, previous });
    localStorage.setItem(storageKey, snapshot);
    return { profile, previous, snapshot };
  } catch {
    return { ...session, error: '保存失败，修改未生效。请导出备份并检查存储空间与权限。' };
  }
}
