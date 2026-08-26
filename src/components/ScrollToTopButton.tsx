import { useEffect, useState, type RefObject } from 'react';

interface ScrollToTopButtonProps {
  targetRef?: RefObject<HTMLElement | null>;
  visibleOffset?: number;
}

export function ScrollToTopButton({ targetRef, visibleOffset = 320 }: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function updateVisible() {
      if (targetRef?.current) {
        const rect = targetRef.current.getBoundingClientRect();
        setVisible(rect.top < 0);
        return;
      }
      setVisible(window.scrollY > visibleOffset);
    }

    updateVisible();
    window.addEventListener('scroll', updateVisible, { passive: true });
    return () => window.removeEventListener('scroll', updateVisible);
  }, [targetRef, visibleOffset]);

  if (!visible) return null;

  function scrollToTop() {
    if (targetRef?.current) {
      const top = window.scrollY + targetRef.current.getBoundingClientRect().top - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <button
      type="button"
      className="scroll-to-top-btn"
      aria-label="回到顶部"
      title="回到顶部"
      onClick={scrollToTop}
    >
      ↑
    </button>
  );
}
