import type { EducationConfig, SocialLinkConfig } from '../types/orbit';

export function isValidSocialUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('mailto:')) {
    const email = trimmed.slice('mailto:'.length).trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname) &&
      parsed.hostname.includes('.')
    );
  } catch {
    return false;
  }
}

export function getValidSocialLinks(links: SocialLinkConfig[]): SocialLinkConfig[] {
  return links.filter((link) => isValidSocialUrl(link.url));
}

export function hasEducationDetails(education: EducationConfig): boolean {
  return Boolean(
    education.degree.trim() ||
      education.institution.trim() ||
      education.graduationYear.trim(),
  );
}

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
