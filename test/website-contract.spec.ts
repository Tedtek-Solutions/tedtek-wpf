import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CreateProjectDto } from '../src/projects/dto/create-project.dto';

const validPayload = {
  template: {
    id: 'business-modern',
    version: '1.0.0',
  },

  business: {
    name: 'Acme Solutions',

    description:
      'Professional consulting services for growing businesses.',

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

function validatePayload(payload: object) {
  const dto = plainToInstance(
    CreateProjectDto,
    payload,
  );

  return validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

describe('Website contract', () => {
  it('accepts a valid website request', () => {
    expect(
      validatePayload(validPayload),
    ).toHaveLength(0);
  });

  it('accepts email-only contact information', () => {
    expect(
      validatePayload({
        ...validPayload,

        contact: {
          email: 'hello@example.com',
        },
      }),
    ).toHaveLength(0);
  });

  it('accepts telephone-only contact information', () => {
    expect(
      validatePayload({
        ...validPayload,

        contact: {
          phone: '+2348012345678',
        },
      }),
    ).toHaveLength(0);
  });

  it('accepts blank optional contact fields', () => {
    expect(
      validatePayload({
        ...validPayload,

        contact: {
          email: '',
          phone: '',
          whatsapp: '+2348012345678',
        },
      }),
    ).toHaveLength(0);
  });

  it('rejects missing contact information', () => {
    expect(
      validatePayload({
        ...validPayload,
        contact: {},
      }),
    ).not.toHaveLength(0);
  });

  it('rejects invalid email addresses', () => {
    expect(
      validatePayload({
        ...validPayload,

        contact: {
          email: 'invalid-email',
          whatsapp: '+2348012345678',
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects invalid telephone numbers', () => {
    expect(
      validatePayload({
        ...validPayload,

        contact: {
          phone: 'invalid-phone',
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects invalid branding colours', () => {
    expect(
      validatePayload({
        ...validPayload,

        branding: {
          primaryColor: 'invalid',
          secondaryColor: '#0b1120',
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects an empty services array', () => {
    expect(
      validatePayload({
        ...validPayload,

        content: {
          services: [],
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects more than six services', () => {
    expect(
      validatePayload({
        ...validPayload,

        content: {
          services: Array.from(
            { length: 7 },
            () => ({
              name: 'Consulting',

              description:
                'Professional consulting services.',
            }),
          ),
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects legacy string-only services', () => {
    expect(
      validatePayload({
        ...validPayload,

        content: {
          services: ['Consulting'],
        },
      }),
    ).not.toHaveLength(0);
  });

  it('rejects missing business information', () => {
    expect(
      validatePayload({
        ...validPayload,
        business: undefined,
      }),
    ).not.toHaveLength(0);
  });

  it('rejects an empty pages array', () => {
    expect(
      validatePayload({
        ...validPayload,
        pages: [],
      }),
    ).not.toHaveLength(0);
  });

  it('rejects arrays in place of required objects', () => {
    expect(
      validatePayload({
        ...validPayload,
        business: [validPayload.business],
      }),
    ).not.toHaveLength(0);
  });

  it('rejects unexpected request properties', () => {
    expect(
      validatePayload({
        ...validPayload,
        price: 0,
      }),
    ).not.toHaveLength(0);
  });
});