import { BusinessGenerator } from '../src/generation/generators/business.generator';

import { SectionRegistry } from '../src/generation/section-registry.service';

import { HeroSection } from '../src/generation/sections/hero.section';
import { AboutSection } from '../src/generation/sections/about.section';
import { ServicesSection } from '../src/generation/sections/services.section';
import { ContactSection } from '../src/generation/sections/contact.section';

import { escapeHtml } from '../src/generation/utils/escape-html';
import { getContactLinks } from '../src/generation/utils/contact-links';

import type { WebsiteSpec } from '../src/templates/types/website-spec';

describe('BusinessGenerator', () => {
  const registry = new SectionRegistry(
    new HeroSection(),
    new AboutSection(),
    new ServicesSection(),
    new ContactSection(),
  );

  const generator = new BusinessGenerator(registry);

  const spec: WebsiteSpec = {
    template: {
      id: 'business-modern',
      version: '1.0.0',
    },

    business: {
      name: 'Acme Solutions',

      description:
        'Professional advisory services for growing businesses.',

      industry: 'Consulting',

      location: 'Lagos, Nigeria',
    },

    contact: {
      whatsapp: '+2348012345678',
    },

    branding: {
      primaryColor: '#2563eb',
      secondaryColor: '#0b1120',
    },

    pages: [
      {
        key: 'home',
        title: 'Home',
        slug: '/',
        enabled: true,
      },
    ],

    features: {},

    content: {
      services: [
        {
          name: 'Business Consulting',

          description:
            'Professional business advisory services.',
        },
      ],
    },
  };

  it('generates a homepage', () => {
    const pages = generator.generatePages(spec);

    expect(pages).toHaveLength(1);
    expect(pages[0]?.key).toBe('home');
    expect(pages[0]?.enabled).toBe(true);
  });

  it('renders all four sections', () => {
    const content =
      generator.generatePages(spec)[0]?.content;

    expect(content).toContain('Acme Solutions');
    expect(content).toContain('ABOUT US');
    expect(content).toContain('Our Services');
    expect(content).toContain('Get in touch');
  });

  it('renders the actual service name and description', () => {
    const content =
      generator.generatePages(spec)[0]?.content;

    expect(content).toContain(
      'Business Consulting',
    );

    expect(content).toContain(
      'Professional business advisory services.',
    );
  });

  it('connects the hero CTA to the contact section', () => {
    const content =
      generator.generatePages(spec)[0]?.content;

    expect(content).toContain('href="#contact"');
    expect(content).toContain('id="contact"');
  });

  it('generates a valid WhatsApp link', () => {
    const content =
      generator.generatePages(spec)[0]?.content;

    expect(content).toContain(
      'https://wa.me/2348012345678',
    );
  });

  it('omits the contact section when contact information is missing', () => {
    const pages = generator.generatePages({
      ...spec,
      contact: {},
    });

    expect(pages[0]?.content).not.toContain(
      'id="contact"',
    );
  });

  it('omits the hero CTA when contact information is missing', () => {
    const pages = generator.generatePages({
      ...spec,
      contact: {},
    });

    expect(pages[0]?.content).not.toContain(
      'href="#contact"',
    );
  });

  it('escapes customer-provided HTML', () => {
    const pages = generator.generatePages({
      ...spec,

      business: {
        ...spec.business,
        name: '<script>test</script>',
      },
    });

    expect(pages[0]?.content).not.toContain(
      '<script>',
    );

    expect(pages[0]?.content).toContain(
      '&lt;script&gt;',
    );
  });

  it('omits the services section when no services are supplied', () => {
    const pages = generator.generatePages({
      ...spec,

      content: {
        services: [],
      },
    });

    expect(pages[0]?.content).not.toContain(
      'Our Services',
    );
  });

  it('does not generate fabricated real estate services', () => {
    const pages = generator.generatePages(spec);

    expect(pages[0]?.content).not.toContain(
      'Property Sales',
    );

    expect(pages[0]?.content).not.toContain(
      'Property Management',
    );
  });
});

describe('Rendering utilities', () => {
  it('escapes HTML characters', () => {
    expect(escapeHtml('A & B <C>')).toBe(
      'A &amp; B &lt;C&gt;',
    );
  });

  it('generates valid email and telephone links', () => {
    const links = getContactLinks({
      email: 'hello@example.com',
      phone: '+2348012345678',
    });

    expect(links.map((link) => link.href)).toEqual([
      'mailto:hello@example.com',
      'tel:+2348012345678',
    ]);
  });

  it('rejects invalid contact information', () => {
    const links = getContactLinks({
      email: 'invalid-email',
      phone: 'javascript:alert(1)',
      whatsapp: 'invalid-number',
    });

    expect(links).toHaveLength(0);
  });
});