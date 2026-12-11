import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import educationData from './data/education.json';
import planetsData from './data/planets.json';
import siteData from './data/site.json';
import socialData from './data/social.json';
import { PlanetContent } from './components/Content/PlanetContent';
import { PlanetNavigation } from './components/Navigation/PlanetNavigation';
import { IntroSequence } from './components/UI/IntroSequence';
import { LoadingScreen } from './components/UI/LoadingScreen';
import { usePlanetNavigation } from './hooks/usePlanetNavigation';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useViewport } from './hooks/useViewport';
import { SolarSystemScene } from './scenes/SolarSystemScene';
import { ambientSpaceAudio } from './services/ambientAudio';
import type {
  CelestialBodyConfig,
  EducationConfig,
  SiteConfig,
  SocialLinkConfig,
} from './types/orbit';

const INTRO_STORAGE_KEY = 'orbit_intro_seen_v1';

const bodies = planetsData as CelestialBodyConfig[];
const site = siteData as SiteConfig;
const education = educationData as EducationConfig;
const socialLinks = socialData as SocialLinkConfig[];

function shouldStartWithIntro(hasInitialHash: boolean, reducedMotion: boolean): boolean {
  if (hasInitialHash || reducedMotion) return false;
  try {
    return window.localStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  } catch {
    return true;
  }
}

export function App() {
  const reducedMotion = useReducedMotion();
  const viewport = useViewport();

  const {
    activePlanet,
    hoveredId,
    setHoveredId,
    selectPlanet,
    returnToOverview,
    selectNext,
    selectPrevious,
  } = usePlanetNavigation(bodies);

  const [isLoading, setIsLoading] = useState(true);
  const [introActive, setIntroActive] = useState<boolean>(() =>
    shouldStartWithIntro(Boolean(activePlanet), reducedMotion),
  );
  const [introProgress, setIntroProgress] = useState<number>(() =>
    shouldStartWithIntro(Boolean(activePlanet), reducedMotion) ? 0 : 1,
  );
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [overviewResetKey, setOverviewResetKey] = useState(0);
  const [isSheetMinimized, setIsSheetMinimized] = useState(false);
  const isCompactViewport = viewport.isMobile || viewport.isTablet;

  const effectiveIntroActive = introActive && !reducedMotion;
  const effectiveIntroProgress = reducedMotion ? 1 : introProgress;

  // Brief initial veil while scene initializes
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), reducedMotion ? 120 : 420);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  // Drive intro timeline smoothly via rAF
  useEffect(() => {
    if (!effectiveIntroActive || isLoading) return;

    let rafId = 0;
    const startTime = performance.now();
    const duration = site.intro.durationMs;

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      setIntroProgress(p);
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setIntroActive(false);
        try {
          window.localStorage.setItem(INTRO_STORAGE_KEY, '1');
        } catch {
          // Ignore storage quota / privacy mode errors
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [effectiveIntroActive, isLoading]);

  // Escape returns to overview when viewing a planet
  useEffect(() => {
    if (effectiveIntroActive || !activePlanet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        returnToOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePlanet, effectiveIntroActive, returnToOverview]);

  // Synchronize adaptive ambient soundscape whenever active orbital destination changes
  useEffect(() => {
    ambientSpaceAudio.setPlanetProfile(activePlanet?.id ?? null, !reducedMotion);
  }, [activePlanet?.id, reducedMotion]);

  // Dispose ambient audio context on unmount
  useEffect(() => {
    return () => {
      ambientSpaceAudio.dispose();
    };
  }, []);

  const handleSkipIntro = useCallback(() => {
    setIntroActive(false);
    setIntroProgress(1);
    try {
      window.localStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore
    }
  }, []);

  const handleReturnOverview = useCallback(() => {
    setIsSheetMinimized(false);
    returnToOverview();
    setOverviewResetKey((k) => k + 1);
  }, [returnToOverview]);

  const handleReplayIntro = useCallback(() => {
    if (reducedMotion) return;
    handleReturnOverview();
    setIntroProgress(0);
    setIntroActive(true);
  }, [handleReturnOverview, reducedMotion]);

  const handleSelectPlanet = useCallback(
    (id: string) => {
      if (introActive) {
        handleSkipIntro();
      }
      setIsSheetMinimized(false);
      selectPlanet(id);
    },
    [handleSkipIntro, introActive, selectPlanet],
  );

  const handleToggleSheetMinimized = useCallback(() => {
    setIsSheetMinimized((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(async () => {
    const next = !soundEnabled;
    const playing = await ambientSpaceAudio.setEnabled(next);
    setSoundEnabled(playing);
  }, [soundEnabled]);

  const hoveredBody = hoveredId
    ? bodies.find((b) => b.id === hoveredId) ?? null
    : null;

  return (
    <div
      className={`orbit-app ${activePlanet ? 'is-focused' : 'is-overview'} ${reducedMotion ? 'is-reduced-motion' : ''}`}
      style={{
        ['--atmosphere-tint' as string]:
          activePlanet?.backgroundTint ?? 'rgba(114, 191, 255, 0.06)',
        ['--active-accent' as string]: activePlanet?.accentColor ?? '#72BFFF',
      }}
    >
      <a className="skip-link" href="#orbit-main">
        Skip to planetary navigation
      </a>

      {/* Dynamic chapter atmospheric aura behind overlays */}
      <div className="orbit-atmosphere-veil" aria-hidden="true" />

      {/* Interactive 3D Solar System Canvas */}
      <SolarSystemScene
        bodies={bodies}
        site={site}
        activePlanet={activePlanet}
        overviewResetKey={overviewResetKey}
        hoveredId={hoveredId}
        introProgress={effectiveIntroProgress}
        introComplete={!effectiveIntroActive}
        reducedMotion={reducedMotion}
        isMobile={viewport.isMobile}
        isTablet={viewport.isTablet}
        isSheetMinimized={isCompactViewport && isSheetMinimized}
        onSelect={handleSelectPlanet}
        onHover={setHoveredId}
      />

      {/* Screen-reader live region announcing active orbital destination */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {activePlanet
          ? `Exploring ${activePlanet.name}: ${activePlanet.content.headline}`
          : 'Viewing the solar system overview'}
      </div>

      {/* Main UI Layer */}
      <main id="orbit-main" className="orbit-ui-layer">
        {!effectiveIntroActive && (
          <PlanetNavigation
            bodies={bodies}
            site={site}
            activePlanet={activePlanet}
            hoveredId={hoveredId}
            soundEnabled={soundEnabled}
            onSelect={handleSelectPlanet}
            onHover={setHoveredId}
            onReturnOverview={handleReturnOverview}
            onToggleSound={handleToggleSound}
            onReplayIntro={handleReplayIntro}
          />
        )}

        {/* Overview Hero Identity — recedes gently when a planet is focused */}
        <AnimatePresence>
          {!effectiveIntroActive && !activePlanet && (
            <motion.section
              className="overview-caption"
              aria-label="ORBIT introduction"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reducedMotion ? 0.2 : 0.75, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 className="overview-caption__title">
                {site.title}
                <span className="overview-caption__sub">{site.subtitle}</span>
              </h1>
              <p className="overview-caption__tagline">{site.primaryTagline}</p>
              <p className="overview-caption__support">
                {hoveredBody
                  ? `${hoveredBody.name} — ${hoveredBody.shortDescription}`
                  : site.supportingCopy}
              </p>
              <p className="overview-caption__hint">
                {viewport.isMobile ? site.intro.prompt : site.navigation.keyboardHint}
              </p>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Focused Planet Editorial Story Sheet */}
        {!effectiveIntroActive && (
          <PlanetContent
            planet={activePlanet}
            site={site}
            education={education}
            socialLinks={socialLinks}
            reducedMotion={reducedMotion}
            isCompact={isCompactViewport}
            isMinimized={isCompactViewport && isSheetMinimized}
            onToggleMinimized={handleToggleSheetMinimized}
            onSelectPrevious={selectPrevious}
            onSelectNext={selectNext}
            onSelectPlanet={handleSelectPlanet}
          />
        )}
      </main>

      <IntroSequence
        site={site}
        active={effectiveIntroActive && !isLoading}
        progress={effectiveIntroProgress}
        onSkip={handleSkipIntro}
      />

      <LoadingScreen visible={isLoading} title={site.title} />
    </div>
  );
}

export default App;
