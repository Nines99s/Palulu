import { useFavoritesContext } from '../context/FavoritesContext';
import type { FavoriteInput } from '../types/favorites';

interface FavoriteButtonProps {
  input: FavoriteInput;
  label?: string;
  compact?: boolean;
}

export function FavoriteButton({ input, label = '收藏', compact = false }: FavoriteButtonProps) {
  const { isFavorited, toggleFavorite } = useFavoritesContext();
  const active = isFavorited(input);

  return (
    <button
      type="button"
      className={`favorite-btn${active ? ' active' : ''}${compact ? ' compact' : ''}`}
      aria-label={active ? '取消收藏' : label}
      title={active ? '取消收藏' : label}
      onClick={() => toggleFavorite(input)}
    >
      {active ? '★' : '☆'}
      {!compact && <span>{active ? '已收藏' : label}</span>}
    </button>
  );
}
