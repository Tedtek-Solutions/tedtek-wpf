import { Injectable } from '@nestjs/common';

import type { SiteSection } from './site-section.interface';
import type { WebsiteServiceSpec } from '../../templates/types/website-spec';

import { escapeHtml } from '../utils/escape-html';

export type ServicesSectionData = {
  services: WebsiteServiceSpec[];
};

@Injectable()
export class ServicesSection
  implements SiteSection<ServicesSectionData>
{
  readonly id = 'services';

  render(data: ServicesSectionData): string {
    if (data.services.length === 0) {
      return '';
    }

    const rows: string[] = [];

    for (
      let index = 0;
      index < data.services.length;
      index += 3
    ) {
      rows.push(
        this.renderRow(
          data.services.slice(index, index + 3),
        ),
      );
    }

    return `
<!-- wp:group {"align":"full","style":{"spacing":{"padding":{"top":"5rem","bottom":"5rem","left":"1.5rem","right":"1.5rem"}}}} -->
<div class="wp-block-group alignfull" style="padding-top:5rem;padding-right:1.5rem;padding-bottom:5rem;padding-left:1.5rem">

  <!-- wp:group {"align":"wide"} -->
  <div class="wp-block-group alignwide">

    <!-- wp:paragraph {"textColor":"primary","fontSize":"small"} -->
    <p class="has-primary-color has-text-color has-small-font-size">
      WHAT WE DO
    </p>
    <!-- /wp:paragraph -->

    <!-- wp:heading {"level":2,"fontSize":"x-large"} -->
    <h2 class="wp-block-heading has-x-large-font-size">
      Our Services
    </h2>
    <!-- /wp:heading -->

    ${rows.join('\n')}

  </div>
  <!-- /wp:group -->

</div>
<!-- /wp:group -->`.trim();
  }

  private renderRow(
    services: WebsiteServiceSpec[],
  ): string {
    return `
<!-- wp:columns {"align":"wide"} -->
<div class="wp-block-columns alignwide">

  ${services
    .map((service) => this.renderService(service))
    .join('\n')}

</div>
<!-- /wp:columns -->`;
  }

  private renderService(
    service: WebsiteServiceSpec,
  ): string {
    return `
<!-- wp:column -->
<div class="wp-block-column">

  <!-- wp:group {"backgroundColor":"background","style":{"border":{"radius":"12px"},"spacing":{"padding":{"top":"1.5rem","bottom":"1.5rem","left":"1.5rem","right":"1.5rem"}}},"layout":{"type":"constrained"}} -->
  <div class="wp-block-group has-background-background-color has-background" style="border-radius:12px;padding-top:1.5rem;padding-right:1.5rem;padding-bottom:1.5rem;padding-left:1.5rem">

    <!-- wp:heading {"level":3,"fontSize":"large"} -->
    <h3 class="wp-block-heading has-large-font-size">
      ${escapeHtml(service.name)}
    </h3>
    <!-- /wp:heading -->

    <!-- wp:paragraph {"textColor":"muted"} -->
    <p class="has-muted-color has-text-color">
      ${escapeHtml(service.description)}
    </p>
    <!-- /wp:paragraph -->

  </div>
  <!-- /wp:group -->

</div>
<!-- /wp:column -->`;
  }
}