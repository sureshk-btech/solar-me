import { Volume2, VolumeX } from 'lucide-react';
import type { SiteConfig } from '../../types/orbit';

interface SoundControlProps {
  enabled: boolean;
  onToggle: () => void;
  labels: SiteConfig['navigation'];
}

export function SoundControl({ enabled, onToggle, labels }: SoundControlProps) {
  return (
    <button
      type="button"
      className={`orbit-icon-btn ${enabled ? 'is-active' : ''}`}
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={enabled ? labels.soundOnLabel : labels.soundOffLabel}
      title={enabled ? labels.soundOnLabel : labels.soundOffLabel}
    >
      {enabled ? (
        <Volume2 size={16} strokeWidth={1.6} aria-hidden="true" />
      ) : (
        <VolumeX size={16} strokeWidth={1.6} aria-hidden="true" />
      )}
      <span className="orbit-icon-btn__text">{enabled ? 'Sound on' : 'Sound'}</span>
    </button>
  );
}
