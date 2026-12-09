import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CelestialBodyConfig } from '../types/orbit';

function parseHashToId(hash: string, validIds: Set<string>): string | null {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!cleaned) return null;
  return validIds.has(cleaned) ? cleaned : null;
}

export function usePlanetNavigation(bodies: CelestialBodyConfig[]) {
  const validIds = useMemo(() => new Set(bodies.map((b) => b.id)), [bodies]);

  const [activeId, setActiveId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseHashToId(window.location.hash, validIds);
  });

  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const handleHashChange = () => {
      const nextId = parseHashToId(window.location.hash, validIds);
      setActiveId(nextId);
      setHoveredId(null);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [validIds]);

  const selectPlanet = useCallback(
    (id: string) => {
      if (!validIds.has(id)) return;
      setHoveredId(null);
      setActiveId(id);
      const targetHash = `#/${id}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    },
    [validIds],
  );

  const returnToOverview = useCallback(() => {
    setHoveredId(null);
    setActiveId(null);
    if (window.location.hash && window.location.hash !== '#/') {
      window.history.pushState(null, '', '#/');
    }
  }, []);

  const activePlanet = useMemo(
    () => (activeId ? bodies.find((b) => b.id === activeId) ?? null : null),
    [activeId, bodies],
  );

  const selectAdjacent = useCallback(
    (direction: 1 | -1) => {
      if (bodies.length === 0) return;
      if (!activeId) {
        const first = direction === 1 ? bodies[0] : bodies[bodies.length - 1];
        selectPlanet(first.id);
        return;
      }
      const idx = bodies.findIndex((b) => b.id === activeId);
      const nextIdx = (idx + direction + bodies.length) % bodies.length;
      selectPlanet(bodies[nextIdx].id);
    },
    [activeId, bodies, selectPlanet],
  );

  return {
    activeId,
    activePlanet,
    hoveredId,
    setHoveredId,
    selectPlanet,
    returnToOverview,
    selectNext: useCallback(() => selectAdjacent(1), [selectAdjacent]),
    selectPrevious: useCallback(() => selectAdjacent(-1), [selectAdjacent]),
  };
}
