import { Injectable } from '@nestjs/common';

import type { WebsiteSpec } from '../../templates/types/website-spec';

import type {
  GeneratedPage,
  SiteGenerator,
} from './site-generator.interface';

import { SectionRegistry } from '../section-registry.service';

import { BUSINESS_MODERN_TEMPLATE } from '../templates/business-modern.template';

import type { HeroSectionData } from '../sections/hero.section';
import type { AboutSectionData } from '../sections/about.section';
import type { ServicesSectionData } from '../sections/services.section';
import type { ContactSectionData } from '../sections/contact.section';

import { getContactLinks } from '../utils/contact-links';

@Injectable()
export class BusinessGenerator implements SiteGenerator {
  readonly templateId = BUSINESS_MODERN_TEMPLATE.id;

  readonly templateVersion =
    BUSINESS_MODERN_TEMPLATE.version;

  constructor(
    private readonly sectionRegistry: SectionRegistry,
  ) {}

  generatePages(spec: WebsiteSpec): GeneratedPage[] {
    return spec.pages.map((page) => ({
      key: page.key,
      title: page.title,
      slug: page.slug,
      enabled: page.enabled ?? true,

      content:
        page.key === 'home'
          ? this.generateHomePage(spec)
          : '',
    }));
  }

  private generateHomePage(spec: WebsiteSpec): string {
    return BUSINESS_MODERN_TEMPLATE.sections
      .map((sectionId) =>
        this.renderSection(sectionId, spec),
      )
      .filter(Boolean)
      .join('\n\n');
  }

  private renderSection(
    sectionId: string,
    spec: WebsiteSpec,
  ): string {
    const section =
      this.sectionRegistry.resolve(sectionId);

    switch (sectionId) {
      case 'hero': {
        const hasContactMethods =
          getContactLinks(spec.contact).length > 0;

        const data: HeroSectionData = {
          title: spec.business.name,

          description:
            spec.business.description ?? '',

          buttonText: 'Contact Us',

          buttonHref: hasContactMethods
            ? '#contact'
            : undefined,
        };

        return section.render(data);
      }

      case 'about': {
        const data: AboutSectionData = {
          businessName: spec.business.name,

          location:
            spec.business.location ?? '',

          description:
            spec.business.description ?? '',
        };

        return section.render(data);
      }

      case 'services': {
        const data: ServicesSectionData = {
          services: spec.content.services ?? [],
        };

        return section.render(data);
      }

      case 'contact': {
        const data: ContactSectionData = {
          businessName: spec.business.name,
          contact: spec.contact,
        };

        return section.render(data);
      }

      default:
        throw new Error(
          `Unsupported section "${sectionId}" for business-modern`,
        );
    }
  }
}