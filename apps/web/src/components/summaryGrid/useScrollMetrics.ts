import { useEffect, useState } from 'react';

export const useScrollMetrics = (threshold: number) => {
  const [isOpen, setOpen] = useState(true);

  useEffect(() => {
    let previousY = Math.max(0, window.scrollY);
    let frame: number | null = null;
    setOpen(previousY <= threshold);
    const onScroll = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        const y = Math.max(0, window.scrollY);
        if (y <= threshold) setOpen(true);
        else if (y > previousY + 1) setOpen(false);
        previousY = y;
        frame = null;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [threshold]);

  return { isOpen, toggle: () => setOpen((open) => !open) };
};
