import { useCallback, useEffect, useMemo, useState } from 'react';
import { favoriteId, loadFavorites, saveFavorites } from '../lib/favorites';
import type { Favorite, FavoriteInput } from '../types/favorites';

export function useFavorites() {
  const [favorites, setFavorites] = useState<Favorite[]>(() => loadFavorites());

  useEffect(() => {
    saveFavorites(favorites);
  }, [favorites]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const addFavorite = useCallback((input: FavoriteInput) => {
    const id = favoriteId(input);
    setFavorites((prev) => {
      if (prev.some((f) => f.id === id)) return prev;
      const item: Favorite = { ...input, id, createdAt: Date.now() } as Favorite;
      return [item, ...prev];
    });
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const toggleFavorite = useCallback(
    (input: FavoriteInput) => {
      const id = favoriteId(input);
      if (favoriteIds.has(id)) {
        removeFavorite(id);
      } else {
        addFavorite(input);
      }
    },
    [favoriteIds, addFavorite, removeFavorite],
  );

  const isFavorited = useCallback(
    (input: FavoriteInput) => favoriteIds.has(favoriteId(input)),
    [favoriteIds],
  );

  return {
    favorites,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    isFavorited,
  };
}

export type FavoritesApi = ReturnType<typeof useFavorites>;
