import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GraduationCap,
  Mail,
} from 'lucide-react';
import type {
  CelestialBodyConfig,
  EducationConfig,
  SiteConfig,
  SocialLinkConfig,
} from '../../types/orbit';
import { getValidSocialLinks, hasEducationDetails } from '../../utils/validation';
import { ContactForm } from '../UI/ContactForm';

interface PlanetContentProps {
  planet: CelestialBodyConfig | null;
  site: SiteConfig;
  education: EducationConfig;
  socialLinks: SocialLinkConfig[];
  reducedMotion: boolean;
  isCompact?: boolean;
  isMinimized?: boolean;
  onToggleMinimized?: () => void;
  onSelectPrevious: () => void;
  onSelectNext: () => void;
  onSelectPlanet: (id: string) => void;
}

export function PlanetContent({
  planet,
  site,
  education,
  socialLinks,
  reducedMotion,
  isCompact = false,
  isMinimized = false,
  onToggleMinimized,
  onSelectPrevious,
  onSelectNext,
  onSelectPlanet,
}: PlanetContentProps) {
  const validSocialLinks = getValidSocialLinks(socialLinks);
  const showEducationBlock = Boolean(
    planet?.content.showEducation && hasEducationDetails(education),
  );

  const panelVariants = {
    initial: reducedMotion
      ? { opacity: 0 }
      : isCompact
        ? { opacity: 0, y: 24, filter: 'blur(4px)' }
        : { opacity: 0, x: 34, filter: 'blur(6px)' },
    animate: {
      opacity: 1,
      x: 0,
      y: 0,
      filter: 'blur(0px)',
      transition: {
        duration: reducedMotion ? 0.25 : 0.72,
        delay: reducedMotion ? 0 : 0.42,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    },
    exit: reducedMotion
      ? { opacity: 0, transition: { duration: 0.2 } }
      : isCompact
        ? {
            opacity: 0,
            y: 18,
            transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
          }
        : {
            opacity: 0,
            x: 24,
            transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
          },
  };

  return (
    <AnimatePresence mode="wait">
      {planet && (
        <motion.aside
          key={planet.id}
          className={`planet-sheet ${planet.content.minimal ? 'planet-sheet--minimal' : ''} ${planet.content.cinematicMood ? 'planet-sheet--cinematic' : ''} ${isMinimized ? 'is-minimized' : ''}`}
          style={{ ['--planet-accent' as string]: planet.accentColor }}
          variants={panelVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          aria-label={`${planet.name} — ${planet.content.headline}`}
          data-testid={`planet-content-${planet.id}`}
        >
          <div className="planet-sheet__scroll">
            <div className="planet-sheet__meta">
              {isCompact && isMinimized && onToggleMinimized ? (
                <button
                  type="button"
                  className="planet-sheet__telemetry planet-sheet__telemetry--expand"
                  onClick={onToggleMinimized}
                  aria-label={`Expand ${planet.name} story`}
                >
                  <span className="planet-sheet__planet-name">{planet.name}</span>
                  <span className="planet-sheet__coords">{planet.content.headline}</span>
                </button>
              ) : (
                <div className="planet-sheet__telemetry">
                  <span className="planet-sheet__planet-name">{planet.name}</span>
                  {planet.content.coordinates && (
                    <span className="planet-sheet__coords">{planet.content.coordinates}</span>
                  )}
                </div>
              )}

              <div className="planet-sheet__steppers">
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={onSelectPrevious}
                  aria-label={site.navigation.previousLabel}
                  title={site.navigation.previousLabel}
                >
                  <ChevronLeft size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={onSelectNext}
                  aria-label={site.navigation.nextLabel}
                  title={site.navigation.nextLabel}
                >
                  <ChevronRight size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
                {isCompact && onToggleMinimized && (
                  <button
                    type="button"
                    className="stepper-btn stepper-btn--toggle"
                    onClick={onToggleMinimized}
                    aria-expanded={!isMinimized}
                    aria-label={isMinimized ? 'Expand story card' : 'Minimize story card to view planet'}
                    title={isMinimized ? 'Expand story' : 'View planet'}
                    data-testid="planet-sheet-toggle"
                  >
                    {isMinimized ? (
                      <ChevronUp size={15} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {!isMinimized && (
              <>

            <h2 className="planet-sheet__headline">{planet.content.headline}</h2>

            <blockquote className="planet-sheet__quote">
              “{planet.content.quote}”
            </blockquote>

            {planet.content.recentWorkTitle && (
              <div className="planet-sheet__focus-band">
                <span className="planet-sheet__focus-label">Current Orbit</span>
                <p className="planet-sheet__focus-title">
                  {planet.content.recentWorkTitle}
                </p>
              </div>
            )}

            <p className="planet-sheet__copy">{planet.content.supportingCopy}</p>

            {planet.content.highlights && planet.content.highlights.length > 0 && (
              <section className="planet-sheet__section">
                {planet.content.highlightLabel && (
                  <h3 className="planet-sheet__section-title">
                    {planet.content.highlightLabel}
                  </h3>
                )}
                <ul className="orbit-tag-list">
                  {planet.content.highlights.map((item) => (
                    <li key={item} className="orbit-tag">
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {showEducationBlock && (
              <section className="planet-sheet__section planet-sheet__education">
                <div className="education-row">
                  <GraduationCap size={17} strokeWidth={1.6} aria-hidden="true" />
                  <div>
                    <h3 className="planet-sheet__section-title">Education</h3>
                    {education.degree && (
                      <p className="education-row__degree">{education.degree}</p>
                    )}
                    <p className="education-row__meta">
                      {[education.institution, education.graduationYear]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {planet.content.atmosphereNote && (
              <p className="planet-sheet__footnote">{planet.content.atmosphereNote}</p>
            )}

            {planet.isStar && (
              <div className="planet-sheet__actions">
                <button
                  type="button"
                  className="orbit-cta-btn"
                  onClick={() => onSelectPlanet('mercury')}
                >
                  <span>Begin at Mercury</span>
                  <ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="orbit-ghost-btn"
                  onClick={() => onSelectPlanet('pluto')}
                >
                  <span>Jump to Pluto</span>
                </button>
              </div>
            )}

            {planet.content.showSocial && validSocialLinks.length > 0 && (
              <section className="planet-sheet__section" aria-label="Social profiles">
                <h3 className="planet-sheet__section-title">Elsewhere in the Universe</h3>
                <ul className="social-links-list" data-testid="social-links-list">
                  {validSocialLinks.map((link) => {
                    const isMail = link.url.trim().startsWith('mailto:');
                    return (
                      <li key={link.id}>
                        <a
                          href={link.url}
                          className="social-link"
                          target={isMail ? undefined : '_blank'}
                          rel={isMail ? undefined : 'noopener noreferrer'}
                        >
                          <span className="social-link__name">{link.label}</span>
                          {link.handle && (
                            <span className="social-link__handle">{link.handle}</span>
                          )}
                          {isMail ? (
                            <Mail size={14} strokeWidth={1.6} aria-hidden="true" />
                          ) : (
                            <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {planet.content.showContact && (
              <section className="planet-sheet__section">
                <ContactForm config={site.contact} accentColor={planet.accentColor} />
              </section>
            )}
              </>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
