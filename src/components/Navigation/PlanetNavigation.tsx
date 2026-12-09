import { useEffect, useRef, type KeyboardEvent } from 'react';
import { ArrowLeft, Compass, RotateCcw } from 'lucide-react';
import type { CelestialBodyConfig, SiteConfig } from '../../types/orbit';
import { SoundControl } from '../UI/SoundControl';

interface PlanetNavigationProps {
  bodies: CelestialBodyConfig[];
  site: SiteConfig;
  activePlanet: CelestialBodyConfig | null;
  hoveredId: string | null;
  soundEnabled: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onReturnOverview: () => void;
  onToggleSound: () => void;
  onReplayIntro: () => void;
}

export function PlanetNavigation({
  bodies,
  site,
  activePlanet,
  hoveredId,
  soundEnabled,
  onSelect,
  onHover,
  onReturnOverview,
  onToggleSound,
  onReplayIntro,
}: PlanetNavigationProps) {
  const railButtonsRef = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!activePlanet) return;
    const activeIndex = bodies.findIndex((b) => b.id === activePlanet.id);
    const activeBtn = activeIndex >= 0 ? railButtonsRef.current[activeIndex] : null;
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activePlanet, bodies]);

  const handleRailKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (index + 1) % bodies.length;
      railButtonsRef.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (index - 1 + bodies.length) % bodies.length;
      railButtonsRef.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      railButtonsRef.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      railButtonsRef.current[bodies.length - 1]?.focus();
    }
  };

  const hasNeptune = bodies.some((b) => b.id === 'neptune');
  const hasSun = bodies.some((b) => b.id === 'sun');

  return (
    <>
      {/* Minimal top-left breadcrumb & top-right quiet utility cluster */}
      <header className="orbit-hud-top">
        <div className="orbit-breadcrumb" aria-label="Current location">
          <button
            type="button"
            className="orbit-brand-btn"
            onClick={onReturnOverview}
            aria-label={site.navigation.returnLabel}
          >
            <span className="orbit-brand-btn__dot" aria-hidden="true" />
            <span className="orbit-brand-btn__title">{site.title}</span>
          </button>

          {activePlanet && (
            <>
              <span className="orbit-breadcrumb__sep" aria-hidden="true">
                /
              </span>
              <span
                className="orbit-breadcrumb__current"
                style={{ color: activePlanet.accentColor }}
                data-testid="active-breadcrumb"
              >
                {activePlanet.name}
              </span>
            </>
          )}
        </div>

        <div className="orbit-utilities">
          {activePlanet ? (
            <button
              type="button"
              className="orbit-icon-btn"
              onClick={onReturnOverview}
              data-testid="return-overview-btn"
            >
              <ArrowLeft size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>{site.navigation.overviewLabel}</span>
            </button>
          ) : (
            <>
              {hasSun && (
                <button
                  type="button"
                  className="orbit-icon-btn orbit-icon-btn--quiet"
                  onClick={() => onSelect('sun')}
                >
                  <span>{site.navigation.sunShortcutLabel}</span>
                </button>
              )}
              {hasNeptune && (
                <button
                  type="button"
                  className="orbit-icon-btn orbit-icon-btn--quiet"
                  onClick={() => onSelect('neptune')}
                >
                  <span>{site.navigation.contactShortcutLabel}</span>
                </button>
              )}
              <button
                type="button"
                className="orbit-icon-btn orbit-icon-btn--icon-only"
                onClick={onReplayIntro}
                aria-label={site.intro.replayLabel}
                title={site.intro.replayLabel}
              >
                <RotateCcw size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </>
          )}

          <SoundControl
            enabled={soundEnabled}
            onToggle={onToggleSound}
            labels={site.navigation}
          />
        </div>
      </header>

      {/* Unobtrusive bottom orbital index rail */}
      <nav
        className="orbital-rail"
        aria-label="Solar system destinations"
        data-testid="orbital-navigation"
      >
        <div className="orbital-rail__track" role="list">
          {activePlanet && (
            <button
              type="button"
              className="orbital-node orbital-node--overview"
              onClick={onReturnOverview}
              aria-label={site.navigation.returnLabel}
              title={site.navigation.returnLabel}
            >
              <Compass size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="orbital-node__label">{site.navigation.overviewLabel}</span>
            </button>
          )}

          {bodies.map((body, index) => {
            const isActive = activePlanet?.id === body.id;
            const isHovered = !isActive && hoveredId === body.id;

            return (
              <button
                key={body.id}
                ref={(el) => {
                  railButtonsRef.current[index] = el;
                }}
                type="button"
                role="listitem"
                className={`orbital-node ${isActive ? 'is-active' : ''} ${isHovered ? 'is-hovered' : ''}`}
                onClick={() => {
                  onHover(null);
                  onSelect(body.id);
                }}
                onMouseEnter={() => onHover(body.id)}
                onMouseLeave={() => onHover(null)}
                onKeyDown={(e) => handleRailKeyDown(e, index)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`${body.name} — ${body.shortDescription}`}
                data-testid={`nav-planet-${body.id}`}
                style={{ ['--node-accent' as string]: body.accentColor }}
              >
                <span
                  className={`orbital-node__orb ${body.isStar ? 'orbital-node__orb--star' : ''}`}
                  aria-hidden="true"
                />
                <span className="orbital-node__label">{body.navigationLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
