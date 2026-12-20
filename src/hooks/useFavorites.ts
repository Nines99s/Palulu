import { useMemo, useState } from 'react';
import { favoriteId } from '../lib/favorites';
import { commit, loadSession, type Profile } from '../lib/personalData';
import type { FavoriteInput } from '../types/favorites';

export function useFavorites() {
  const [session, setSession] = useState(loadSession);
  const { profile, previous, error, damaged } = session;
  const { favorites, collected } = profile;
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);
  const collectedIds = useMemo(() => new Set(collected), [collected]);

  function save(next: Profile, checkpoint = previous) {
    const result = commit(session, next, checkpoint);
    setSession(result);
    return !result.error;
  }
  function removeFavorite(id: string) {
    save({ ...profile, favorites: favorites.filter((f) => f.id !== id) });
  }
  function toggleFavorite(input: FavoriteInput) {
    const id = favoriteId(input);
    if (favoriteIds.has(id)) return removeFavorite(id);
    const item = { ...input, id, createdAt: Date.now(), savedVersion: profile.dataVersion };
    save({ ...profile, favorites: [item, ...favorites] });
  }
  function toggleMarkerCollected(id: string) {
    save({ ...profile, collected: collectedIds.has(id) ? collected.filter((key) => key !== id) : [...collected, id] });
  }
  return {
    favorites, profile, previous, error, damaged, removeFavorite, toggleFavorite, collectedIds, toggleMarkerCollected,
    isFavorited: (input: FavoriteInput) => favoriteIds.has(favoriteId(input)),
    replaceWithBackup: (value: Profile) => save(value, profile),
  };
}

export type FavoritesApi = ReturnType<typeof useFavorites>;
