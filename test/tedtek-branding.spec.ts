import {
  renderTedtekBranding,
} from '../src/generation/branding/tedtek-branding';

import {
  PreviewRenderer,
} from '../src/generation/preview/preview.renderer';

import type {
  WebsiteSpec,
} from '../src/templates/types/website-spec';

import type {
  GeneratedPage,
} from '../src/generation/generators/site-generator.interface';

describe('Tedtek website branding', () => {
  const renderer = new PreviewRenderer();

  const spec = {
    business: {
      name: 'Acme Solutions',
      description: 'Professional business services.',
    },

    branding: {
      primaryColor: '#2563eb',
      secondaryColor: '#0b1120',
    },
  } as WebsiteSpec;

  const page = {
    key: 'home',
    enabled: true,
    content: '<h1>Welcome to Acme Solutions</h1>',
  } as GeneratedPage;

  describe('Branding component', () => {
    it('includes the Tedtek brand name', () => {
      const html = renderTedtekBranding();

      expect(html).toContain('Tedtek');
      expect(html).toContain('Built with');
    });

    it('includes the inline Tedtek icon', () => {
      const html = renderTedtekBranding();

      expect(html).toContain('<svg');
      expect(html).toContain('tedtek-top');
      expect(html).toContain('tedtek-leg');
    });

    it('links to the onboarding page', () => {
      expect(renderTedtekBranding()).toContain(
        'https://tedtek.com.ng/get-started',
      );
    });

    it('includes campaign attribution', () => {
      const html = renderTedtekBranding();

      expect(html).toContain(
        'utm_source=customer-website',
      );

      expect(html).toContain(
        'utm_medium=referral',
      );

      expect(html).toContain(
        'utm_campaign=free-website',
      );

      expect(html).toContain(
        'utm_content=footer-badge',
      );
    });

    it('protects external navigation', () => {
      const html = renderTedtekBranding();

      expect(html).toContain(
        'target="_blank"',
      );

      expect(html).toContain(
        'rel="noopener noreferrer nofollow"',
      );
    });

    it('does not require external images', () => {
      expect(renderTedtekBranding())
        .not.toContain('<img');
    });

    it('does not introduce scripts', () => {
      expect(renderTedtekBranding())
        .not.toContain('<script');
    });
  });

  describe('Website rendering', () => {
    it('includes branding by default on published websites', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
      );

      expect(html).toContain(
        'class="tedtek-branding-link"',
      );
    });

    it('includes branding for free websites', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
        {
          removeTedtekBranding: false,
        },
      );

      expect(html).toContain(
        'class="tedtek-branding-link"',
      );
    });

    it('removes branding for eligible paid websites', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
        {
          removeTedtekBranding: true,
        },
      );

      expect(html).not.toContain(
        'class="tedtek-branding-link"',
      );

      expect(html).not.toContain(
        'utm_source=customer-website',
      );
    });

    it('does not display branding in previews', () => {
      const html = renderer.render(
        spec,
        page,
        'preview',
      );

      expect(html).not.toContain(
        'class="tedtek-branding-link"',
      );
    });

    it('preserves customer copyright', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
      );

      expect(html).toContain(
        '&copy; Acme Solutions. All rights reserved.',
      );
    });

    it('preserves customer copyright on paid websites', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
        {
          removeTedtekBranding: true,
        },
      );

      expect(html).toContain(
        '&copy; Acme Solutions. All rights reserved.',
      );
    });

    it('includes the branding link exactly once', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
      );

      const matches = html.match(
        /class="tedtek-branding-link"/g,
      );

      expect(matches).toHaveLength(1);
    });

    it('preserves restrictive content security policy', () => {
      const html = renderer.render(
        spec,
        page,
        'published',
      );

      expect(html).toContain(
        "default-src 'none'",
      );

      expect(html).toContain(
        "form-action 'none'",
      );

      expect(html).toContain(
        "base-uri 'none'",
      );
    });
  });
});