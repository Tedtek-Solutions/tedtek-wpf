import { Injectable } from '@nestjs/common';

import type { SiteSection } from './site-section.interface';

import { escapeHtml } from '../utils/escape-html';

export type HeroSectionData = {
  title: string;
  description: string;
  buttonText?: string;
  buttonHref?: '#contact';
};

@Injectable()
export class HeroSection
  implements SiteSection<HeroSectionData>
{
  readonly id = 'hero';

  render(data: HeroSectionData): string {
    return `
<!-- wp:cover {"overlayColor":"primary-dark","minHeight":560,"minHeightUnit":"px","align":"full","style":{"spacing":{"padding":{"top":"5rem","bottom":"5rem","left":"1.5rem","right":"1.5rem"}}}} -->
<div class="wp-block-cover alignfull" style="min-height:560px;padding-top:5rem;padding-right:1.5rem;padding-bottom:5rem;padding-left:1.5rem">

  <span
    aria-hidden="true"
    class="wp-block-cover__background has-primary-dark-background-color has-background-dim-70"
  ></span>

  <div class="wp-block-cover__inner-container">

    <!-- wp:group {"layout":{"type":"constrained"},"style":{"spacing":{"blockGap":"1.5rem"}}} -->
    <div class="wp-block-group">

      <!-- wp:heading {"level":1,"fontSize":"xx-large","textColor":"background"} -->
      <h1 class="wp-block-heading has-background-color has-text-color has-xx-large-font-size">
        ${escapeHtml(data.title)}
      </h1>
      <!-- /wp:heading -->

      <!-- wp:paragraph {"fontSize":"large","textColor":"background"} -->
      <p class="has-background-color has-text-color has-large-font-size">
        ${escapeHtml(data.description)}
      </p>
      <!-- /wp:paragraph -->

      ${this.renderButton(data)}

    </div>
    <!-- /wp:group -->

  </div>

</div>
<!-- /wp:cover -->`.trim();
  }

  private renderButton(
    data: HeroSectionData,
  ): string {
    if (data.buttonHref !== '#contact') {
      return '';
    }

    const buttonText =
      data.buttonText?.trim() || 'Get in touch';

    return `
<!-- wp:buttons -->
<div class="wp-block-buttons">

  <!-- wp:button {"backgroundColor":"secondary","textColor":"background"} -->
  <div class="wp-block-button">

    <a
      href="#contact"
      class="wp-block-button__link has-background-color has-secondary-background-color has-text-color wp-element-button"
    >
      ${escapeHtml(buttonText)}
    </a>

  </div>
  <!-- /wp:button -->

</div>
<!-- /wp:buttons -->`.trim();
  }
}