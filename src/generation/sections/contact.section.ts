import { Injectable } from '@nestjs/common';

import type { SiteSection } from './site-section.interface';

import type {
  WebsiteContactSpec,
} from '../../templates/types/website-spec';

import {
  getContactLinks,
  type ContactLink,
} from '../utils/contact-links';

import { escapeHtml } from '../utils/escape-html';

export interface ContactSectionData {
  businessName: string;
  contact: WebsiteContactSpec;
}

@Injectable()
export class ContactSection
  implements SiteSection<ContactSectionData>
{
  readonly id = 'contact';

  render(data: ContactSectionData): string {
    const links = getContactLinks(data.contact);

    if (links.length === 0) {
      return '';
    }

    return `
<!-- wp:group {"anchor":"contact","align":"full","style":{"spacing":{"padding":{"top":"5rem","bottom":"5rem","left":"1.5rem","right":"1.5rem"}}}} -->
<div id="contact" class="wp-block-group alignfull" style="padding-top:5rem;padding-right:1.5rem;padding-bottom:5rem;padding-left:1.5rem">

  <!-- wp:group {"align":"wide"} -->
  <div class="wp-block-group alignwide">

    <!-- wp:paragraph {"textColor":"primary","fontSize":"small"} -->
    <p class="has-primary-color has-text-color has-small-font-size">
      CONTACT US
    </p>
    <!-- /wp:paragraph -->

    <!-- wp:heading {"level":2} -->
    <h2 class="wp-block-heading">
      Get in touch
    </h2>
    <!-- /wp:heading -->

    <!-- wp:paragraph -->
    <p>
      Contact ${escapeHtml(data.businessName)}
      to learn more about our services.
    </p>
    <!-- /wp:paragraph -->

    ${links
      .map((link) => this.renderContactLink(link))
      .join('\n')}

  </div>
  <!-- /wp:group -->

</div>
<!-- /wp:group -->`.trim();
  }

  private renderContactLink(
    link: ContactLink,
  ): string {
    return `
<!-- wp:paragraph -->
<p>
  <strong>${escapeHtml(link.label)}:</strong>
  <a href="${escapeHtml(link.href)}">
    ${escapeHtml(link.value)}
  </a>
</p>
<!-- /wp:paragraph -->`;
  }
}