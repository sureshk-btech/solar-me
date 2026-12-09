import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SiteConfig } from '../../types/orbit';

interface IntroSequenceProps {
  site: SiteConfig;
  active: boolean;
  progress: number;
  onSkip: () => void;
}

export function IntroSequence({ site, active, progress, onSkip }: IntroSequenceProps) {
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onSkip]);

  // Scene 1: Deep black fading out (0 -> 0.24)
  const veilOpacity = Math.max(0, 1 - progress / 0.28);
  // Scene 4: Title reveals gracefully (0.56 -> 0.94)
  const showTitle = progress >= 0.54;
  // Scene 5: Prompt appears near the end (0.76 -> 1)
  const showPrompt = progress >= 0.76;

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="intro-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Introductory sequence"
        >
          {/* Scene 1 darkness veil dissolving into starlight */}
          <div
            className="intro-overlay__veil"
            style={{ opacity: veilOpacity }}
            aria-hidden="true"
          />

          <div className="intro-overlay__center">
            <AnimatePresence>
              {showTitle && (
                <motion.div
                  className="intro-overlay__titles"
                  initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
                >
                  <h1 className="intro-overlay__title">{site.title}</h1>
                  <p className="intro-overlay__subtitle">{site.subtitle}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {showPrompt && (
                <motion.p
                  className="intro-overlay__prompt"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                >
                  {site.intro.prompt}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            className="intro-overlay__skip"
            onClick={onSkip}
            data-testid="skip-intro-btn"
          >
            {site.intro.skipLabel}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
