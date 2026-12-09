import { useEffect, useState } from 'react';

export interface ViewportState {
  width: number;
  isMobile: boolean;
  isTablet: boolean;
}

function getViewportState(): ViewportState {
  if (typeof window === 'undefined') {
    return { width: 1440, isMobile: false, isTablet: false };
  }
  const width = window.innerWidth;
  return {
    width,
    isMobile: width < 768,
    isTablet: width >= 768 && width < 1024,
  };
}

export function useViewport(): ViewportState {
  const [viewport, setViewport] = useState<ViewportState>(getViewportState);

  useEffect(() => {
    const handleResize = () => setViewport(getViewportState());
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return viewport;
}
