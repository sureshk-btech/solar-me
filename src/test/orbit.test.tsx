import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlanetContent } from '../components/Content/PlanetContent';
import { ContactForm } from '../components/UI/ContactForm';
import planetsData from '../data/planets.json';
import siteData from '../data/site.json';
import type { CelestialBodyConfig, SiteConfig } from '../types/orbit';
import { getValidSocialLinks, hasEducationDetails, isValidSocialUrl } from '../utils/validation';

const bodies = planetsData as CelestialBodyConfig[];
const site = siteData as SiteConfig;

describe('ORBIT JSON data architecture', () => {
  it('defines the Sun and all eight orbiting bodies including Venus and Pluto with unique IDs and copy', () => {
    const ids = bodies.map((b) => b.id);
    expect(ids).toEqual([
      'sun',
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'neptune',
      'pluto',
    ]);
    expect(new Set(ids).size).toBe(9);

    for (const body of bodies) {
      expect(body.content.headline.length).toBeGreaterThan(0);
      expect(body.content.quote.length).toBeGreaterThan(0);
      expect(body.content.supportingCopy.length).toBeGreaterThan(0);
      expect(body.camera.mobile).toBeDefined();
      expect(body.camera.mobile!.elevationAngleDeg).toBeGreaterThanOrEqual(14);
      expect(body.camera.mobile!.elevationAngleDeg).toBeLessThanOrEqual(35);
      expect(body.camera.mobile!.fillRatio).toBeGreaterThan(0.4);
      expect(body.camera.mobile!.fillRatio).toBeLessThanOrEqual(0.9);
      expect(body.camera.mobile!.visualRadiusMultiplier).toBeGreaterThanOrEqual(1);
    }
  });

  it('validates social URLs strictly and filters out unconfigured accounts', () => {
    expect(isValidSocialUrl('')).toBe(false);
    expect(isValidSocialUrl('not-a-url')).toBe(false);
    expect(isValidSocialUrl('javascript:alert(1)')).toBe(false);
    expect(isValidSocialUrl('https://github.com/example')).toBe(true);
    expect(isValidSocialUrl('mailto:hello@example.com')).toBe(true);

    const filtered = getValidSocialLinks([
      { id: 'gh', platform: 'github', label: 'GitHub', url: 'https://github.com/suresh' },
      { id: 'ig', platform: 'instagram', label: 'Instagram', url: '' },
      { id: 'bad', platform: 'x', label: 'X', url: 'ftp://invalid.test' },
    ]);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('gh');
  });

  it('detects whether education details are configured', () => {
    expect(hasEducationDetails({ degree: '', institution: '', graduationYear: '' })).toBe(false);
    expect(
      hasEducationDetails({
        degree: 'B.E. Computer Science',
        institution: 'Anna University',
        graduationYear: '2018',
      }),
    ).toBe(true);
  });
});

describe('PlanetContent rendering', () => {
  it('renders Sun quick links to Begin at Mercury and Jump to Pluto', async () => {
    const user = userEvent.setup();
    const onSelectPlanet = vi.fn();
    const sun = bodies.find((b) => b.id === 'sun')!;
    render(
      <PlanetContent
        planet={sun}
        site={site}
        education={{ degree: '', institution: '', graduationYear: '' }}
        socialLinks={[]}
        reducedMotion
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={onSelectPlanet}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Begin at Mercury/i }));
    await user.click(screen.getByRole('button', { name: /Jump to Pluto/i }));
    expect(onSelectPlanet).toHaveBeenNthCalledWith(1, 'mercury');
    expect(onSelectPlanet).toHaveBeenNthCalledWith(2, 'pluto');
  });

  it('hides education section on Jupiter when education.json is unconfigured', () => {
    const jupiter = bodies.find((b) => b.id === 'jupiter')!;
    render(
      <PlanetContent
        planet={jupiter}
        site={site}
        education={{ degree: '', institution: '', graduationYear: '' }}
        socialLinks={[]}
        reducedMotion
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={vi.fn()}
      />,
    );

    expect(screen.getByText('Building Digital Experiences')).toBeInTheDocument();
    expect(screen.getByText('Building Enterprise-Grade Digital Experiences')).toBeInTheDocument();
    expect(screen.queryByText('Education')).not.toBeInTheDocument();
  });

  it('renders configurable education details on Jupiter when provided', () => {
    const jupiter = bodies.find((b) => b.id === 'jupiter')!;
    render(
      <PlanetContent
        planet={jupiter}
        site={site}
        education={{
          degree: 'B.Tech Information Technology',
          institution: 'Configured University',
          graduationYear: '2019',
        }}
        socialLinks={[]}
        reducedMotion
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={vi.fn()}
      />,
    );

    expect(screen.getByText('Education')).toBeInTheDocument();
    expect(screen.getByText('B.Tech Information Technology')).toBeInTheDocument();
    expect(screen.getByText('Configured University · 2019')).toBeInTheDocument();
  });

  it('renders only valid social links on Neptune alongside the contact form', () => {
    const neptune = bodies.find((b) => b.id === 'neptune')!;
    render(
      <PlanetContent
        planet={neptune}
        site={site}
        education={{ degree: '', institution: '', graduationYear: '' }}
        socialLinks={[
          { id: 'li', platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/suresh' },
          { id: 'gh', platform: 'github', label: 'GitHub', url: '' },
        ]}
        reducedMotion
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={vi.fn()}
      />,
    );

    expect(screen.getByRole('link', { name: /LinkedIn/i })).toHaveAttribute(
      'href',
      'https://linkedin.com/in/suresh',
    );
    expect(screen.queryByRole('link', { name: /GitHub/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('contact-form')).toBeInTheDocument();
  });

  it('supports minimizing and expanding the story card on compact mobile viewports', async () => {
    const user = userEvent.setup();
    const onToggleMinimized = vi.fn();
    const saturn = bodies.find((b) => b.id === 'saturn')!;

    const { rerender } = render(
      <PlanetContent
        planet={saturn}
        site={site}
        education={{ degree: '', institution: '', graduationYear: '' }}
        socialLinks={[]}
        reducedMotion
        isCompact
        isMinimized={false}
        onToggleMinimized={onToggleMinimized}
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={vi.fn()}
      />,
    );

    const toggleBtn = screen.getByTestId('planet-sheet-toggle');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Beyond the Code')).toBeInTheDocument();

    await user.click(toggleBtn);
    expect(onToggleMinimized).toHaveBeenCalledTimes(1);

    rerender(
      <PlanetContent
        planet={saturn}
        site={site}
        education={{ degree: '', institution: '', graduationYear: '' }}
        socialLinks={[]}
        reducedMotion
        isCompact
        isMinimized
        onToggleMinimized={onToggleMinimized}
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        onSelectPlanet={vi.fn()}
      />,
    );

    expect(screen.getByTestId('planet-sheet-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Collecting photographs/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Expand Saturn story/i }));
    expect(onToggleMinimized).toHaveBeenCalledTimes(2);
  });
});

describe('ContactForm client validation and submission', () => {
  it('shows inline validation errors when submitting empty fields', async () => {
    const user = userEvent.setup();
    render(<ContactForm config={site.contact} accentColor="#72BFFF" />);

    await user.click(screen.getByTestId('contact-submit-btn'));

    expect(screen.getByText(/at least 2 characters for your name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your email address/i)).toBeInTheDocument();
    expect(screen.getByText(/add a short subject line/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 10 characters/i)).toBeInTheDocument();
  });

  it('submits valid fields and displays success state on 200 response', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, message: 'Signal received!' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<ContactForm config={site.contact} accentColor="#72BFFF" />);

    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@analytical.engine');
    await user.type(screen.getByLabelText('Subject'), 'Orbital collaboration');
    await user.type(
      screen.getByLabelText('Message'),
      'Loved exploring your solar system portfolio. Let us talk!',
    );
    await user.click(screen.getByTestId('contact-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('contact-success')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({ method: 'POST' }),
    );
    fetchSpy.mockRestore();
  });

  it('shows server error honestly when delivery fails', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, message: 'Email delivery is not yet configured on the server.' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<ContactForm config={site.contact} accentColor="#72BFFF" />);

    await user.type(screen.getByLabelText('Name'), 'Carl Sagan');
    await user.type(screen.getByLabelText('Email'), 'carl@cosmos.org');
    await user.type(screen.getByLabelText('Subject'), 'Pale Blue Dot');
    await user.type(
      screen.getByLabelText('Message'),
      'Checking if transmissions across space are operational.',
    );
    await user.click(screen.getByTestId('contact-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('contact-error')).toHaveTextContent(
        /not yet configured/i,
      );
    });
    fetchSpy.mockRestore();
  });
});
