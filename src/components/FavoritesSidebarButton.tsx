interface FavoritesSidebarButtonProps {
  count: number;
  onClick: () => void;
}

export function FavoritesSidebarButton({ count, onClick }: FavoritesSidebarButtonProps) {
  return (
    <button
      type="button"
      className="favorites-sidebar-btn"
      onClick={onClick}
      aria-label={`收藏夹，${count} 条`}
      title={`收藏夹${count > 0 ? `（${count}）` : ''}`}
    >
      <svg
        className="favorites-sidebar-icon"
        viewBox="0 0 24 24"
        width="28"
        height="28"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14l-5-4.87 7.1-1.01L12 2z"
        />
      </svg>
      {count > 0 && <span className="favorites-sidebar-badge">{count}</span>}
    </button>
  );
}
