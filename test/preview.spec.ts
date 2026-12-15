import {
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import request = require('supertest');

import { GenerationController } from '../src/generation/generation.controller';
import { GenerationService } from '../src/generation/generation.service';

import { PreviewService } from '../src/generation/preview/preview.service';
import { PreviewRenderer } from '../src/generation/preview/preview.renderer';

import { TemplatesService } from '../src/templates/templates.service';

import { GeneratorRegistry } from '../src/generation/generator-registry.service';
import { SectionRegistry } from '../src/generation/section-registry.service';

import { BusinessGenerator } from '../src/generation/generators/business.generator';
import { RealEstateGenerator } from '../src/generation/generators/real-estate.generator';

import { HeroSection } from '../src/generation/sections/hero.section';
import { AboutSection } from '../src/generation/sections/about.section';
import { ServicesSection } from '../src/generation/sections/services.section';
import { ContactSection } from '../src/generation/sections/contact.section';

describe('Website Preview API', () => {
  let app: INestApplication;

  const generate = jest.fn();

  const endpoint = '/v1/generation/preview';

  const payload = {
    template: {
      id: 'business-modern',
      version: '1.0.0',
    },

    offerSlug: 'get-online',

    business: {
      name: 'Acme Solutions',
      industry: 'Professional Services',
      location: 'Lagos, Nigeria',
      description:
        'Professional consulting and technology solutions for growing businesses.',
    },

    contact: {
      email: 'hello@example.com',
      whatsapp: '+2348012345678',
    },

    branding: {
      primaryColor: '#2563eb',
      secondaryColor: '#0b1120',
    },

    services: [
      {
        name: 'Business Consulting',
        description:
          'Professional advisory services for growing businesses.',
      },
      {
        name: 'Web Development',
        description:
          'Modern responsive websites tailored to businesses.',
      },
    ],
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GenerationController],

      providers: [
        PreviewService,
        PreviewRenderer,

        TemplatesService,

        GeneratorRegistry,
        SectionRegistry,

        BusinessGenerator,
        RealEstateGenerator,

        HeroSection,
        AboutSection,
        ServicesSection,
        ContactSection,

        {
          provide: GenerationService,
          useValue: {
            generate,
            health: jest.fn(),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    app.setGlobalPrefix('v1');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('generates a complete website preview', async () => {
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send(payload)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,

      message:
        'Website preview generated successfully.',

      data: {
        template: {
          id: 'business-modern',
          version: '1.0.0',
        },

        offerSlug: 'get-online',

        html: expect.any(String),
      },
    });

    const html: string = response.body.data.html;

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('</html>');

    expect(html).toContain('Acme Solutions');
    expect(html).toContain('Our Services');
    expect(html).toContain('Business Consulting');
    expect(html).toContain('Web Development');
    expect(html).toContain('Get in touch');

    expect(html).toContain('href="#contact"');
    expect(html).toContain('id="contact"');

    expect(html).toContain('--primary: #2563eb');
    expect(html).toContain('--secondary: #0b1120');

    expect(html).toContain('noindex,nofollow');
    expect(html).toContain('Content-Security-Policy');

    expect(generate).not.toHaveBeenCalled();
  });

  it('supports WhatsApp-only contact information', async () => {
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        contact: {
          whatsapp: '+2348012345678',
        },
      })
      .expect(200);

    const html: string = response.body.data.html;

    expect(html).toContain(
      'https://wa.me/2348012345678',
    );

    expect(html).not.toContain('mailto:');
    expect(html).not.toContain('tel:');
  });

  it('renders all six supported services', async () => {
    const services = Array.from(
      { length: 6 },
      (_, index) => ({
        name: `Business Service ${index + 1}`,
        description:
          `Professional description for service ${index + 1}.`,
      }),
    );

    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        services,
      })
      .expect(200);

    const html: string = response.body.data.html;

    for (const service of services) {
      expect(html).toContain(service.name);
      expect(html).toContain(service.description);
    }
  });

  it('escapes customer-provided HTML', async () => {
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        business: {
          ...payload.business,
          name: '<script>alert(1)</script>',
        },

        services: [
          {
            name: '<script>Service</script>',
            description:
              'Professional <script>content</script>.',
          },
        ],
      })
      .expect(200);

    const html: string = response.body.data.html;

    expect(html).not.toContain('<script>');

    expect(html).toContain(
      '&lt;script&gt;alert(1)&lt;/script&gt;',
    );

    expect(html).toContain(
      '&lt;script&gt;Service&lt;/script&gt;',
    );

    expect(html).toContain(
      '&lt;script&gt;content&lt;/script&gt;',
    );
  });

  it('applies readable foreground colours', async () => {
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        branding: {
          primaryColor: '#ffffff',
          secondaryColor: '#000000',
        },
      })
      .expect(200);

    const html: string = response.body.data.html;

    expect(html).toContain(
      '--primary-foreground: #000000',
    );

    expect(html).toContain(
      '--secondary-foreground: #ffffff',
    );
  });

  it('rejects missing business information', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        business: undefined,
      })
      .expect(400);
  });

  it('rejects missing contact methods', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        contact: {},
      })
      .expect(400);
  });

  it('rejects invalid brand colours', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        branding: {
          primaryColor: 'invalid-colour',
          secondaryColor: '#0b1120',
        },
      })
      .expect(400);
  });

  it('rejects unsupported packages', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        offerSlug: 'business-pro',
      })
      .expect(400);
  });

  it('rejects unsupported templates', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        template: {
          id: 'unknown-template',
          version: '1.0.0',
        },
      })
      .expect(400);
  });

  it('rejects an empty services array', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        services: [],
      })
      .expect(400);
  });

  it('rejects more than six services', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,

        services: Array.from(
          { length: 7 },
          () => ({
            name: 'Business Consulting',
            description:
              'Professional business advisory services.',
          }),
        ),
      })
      .expect(400);
  });

  it('rejects unexpected request properties', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...payload,
        price: 0,
      })
      .expect(400);
  });
});
