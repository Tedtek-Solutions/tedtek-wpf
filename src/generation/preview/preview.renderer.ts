import { Injectable } from '@nestjs/common';

import type { WebsiteSpec } from '../../templates/types/website-spec';

import type { GeneratedPage } from '../generators/site-generator.interface';

import { escapeHtml } from '../utils/escape-html';

import {
  resolveBrandColor,
  getReadableTextColor,
} from '../utils/brand-colors';

@Injectable()
export class PreviewRenderer {
  render(
    spec: WebsiteSpec,
    page: GeneratedPage,
    mode: 'preview' | 'published' = 'preview',
  ): string {
    const primary = resolveBrandColor(
      spec.branding.primaryColor,
      '#2563eb',
    );

    const secondary = resolveBrandColor(
      spec.branding.secondaryColor,
      '#0b1120',
    );

    const primaryForeground =
      getReadableTextColor(primary);

    const secondaryForeground =
      getReadableTextColor(secondary);

    const businessName = escapeHtml(
      spec.business.name,
    );

    const description = escapeHtml(
      spec.business.description ?? '',
    );

    return `<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  >

  <meta name="robots" content="${mode === 'published' ? 'index,follow' : 'noindex,nofollow'}">

  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  >

  <meta name="referrer" content="no-referrer">

  <meta
    name="description"
    content="${description}"
  >

  <title>${businessName}</title>

  <style>
    :root {
      --primary: ${primary};
      --secondary: ${secondary};

      --primary-foreground: ${primaryForeground};
      --secondary-foreground: ${secondaryForeground};

      --background: #ffffff;
      --surface: #f8fafc;
      --foreground: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;

      --container-width: 1120px;
      --border-radius: 12px;
    }

    * {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      font-family: Arial, Helvetica, sans-serif;
      line-height: 1.65;
      color: var(--foreground);
      background: var(--background);
      overflow-wrap: anywhere;
    }

    h1, h2, h3, p {
      margin-top: 0;
    }

    h1 {
      font-size: clamp(2rem, 6vw, 4rem);
      line-height: 1.15;
      letter-spacing: -0.03em;
    }

    h2 {
      font-size: clamp(1.75rem, 4vw, 2.75rem);
      line-height: 1.25;
      letter-spacing: -0.02em;
    }

    h3 {
      font-size: 1.25rem;
      line-height: 1.4;
    }

    a {
      color: var(--foreground);
      text-underline-offset: 4px;
    }

    a:focus-visible {
      outline: 3px solid currentColor;
      outline-offset: 4px;
    }

    /* Shared layout */

    .container,
    .alignwide {
      width: 100%;
      max-width: var(--container-width);
      margin-left: auto;
      margin-right: auto;
    }

    .alignfull {
      width: 100%;
    }

    /* Website header */

    .site-header {
      padding: 1.25rem 1.5rem;
      background: var(--background);
      border-bottom: 1px solid var(--border);
    }

    .header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .site-brand {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--foreground);
    }

    /* Gutenberg cover / Hero */

    .wp-block-cover {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;

      min-height: 500px;

      background: var(--secondary);
      color: var(--secondary-foreground);
    }

    .wp-block-cover__background {
      display: none;
    }

    .wp-block-cover__inner-container {
      width: 100%;
      max-width: 900px;
      text-align: center;
    }

    .wp-block-cover h1,
    .wp-block-cover p {
      color: inherit;
    }

    .wp-block-cover p {
      font-size: clamp(1rem, 2vw, 1.25rem);
    }

    /* Gutenberg buttons */

    .wp-block-buttons {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 1rem;
      margin-top: 2rem;
    }

    .wp-block-button__link {
      display: inline-block;
      padding: 0.9rem 1.75rem;

      border: 1px solid var(--primary-foreground);
      border-radius: 8px;

      background: var(--primary);
      color: var(--primary-foreground);

      font-weight: 600;
      text-decoration: none;
    }

    .wp-block-button__link:hover {
      opacity: 0.9;
    }

    /* Gutenberg groups */

    main > .wp-block-group {
      padding: 5rem 1.5rem;
    }

    .has-surface-background-color {
      background: var(--surface);
    }

    .has-background-background-color {
      background: var(--background);
    }

    .has-muted-color {
      color: var(--muted);
    }

    .has-primary-color {
      color: var(--foreground);
      font-weight: 600;
      letter-spacing: 0.08em;
      text-decoration: underline;
      text-decoration-color: var(--primary);
    }

    .has-small-font-size {
      font-size: 0.85rem;
    }

    /* Gutenberg columns */

    .wp-block-columns {
      display: flex;
      flex-wrap: wrap;
      gap: 1.5rem;
      margin-top: 2rem;
    }

    .wp-block-column {
      flex: 1 1 0;
      min-width: 0;
    }

    .are-vertically-aligned-center {
      align-items: center;
    }

    /* Service cards */

    .wp-block-column > .wp-block-group {
      height: 100%;
      border: 1px solid var(--border);
      border-radius: var(--border-radius);
    }

    /* Contact section */

    #contact {
      background: var(--surface);
    }

    #contact a {
      color: var(--foreground);
      font-weight: 500;
      text-decoration-color: var(--primary);
    }

    #contact p {
      margin-bottom: 1rem;
    }

    /* Website footer */

    .site-footer {
      padding: 2rem 1.5rem;
      background: var(--secondary);
      color: var(--secondary-foreground);
      text-align: center;
    }

    .site-footer p {
      margin: 0;
      font-size: 0.875rem;
    }

    /* Responsive layouts */

    @media (max-width: 700px) {
      .wp-block-columns {
        flex-direction: column;
      }

      .wp-block-column {
        flex: 1 1 auto;
        width: 100%;
      }

      main > .wp-block-group {
        padding: 3rem 1.25rem !important;
      }

      .wp-block-cover {
        min-height: 420px !important;
        padding: 3rem 1.25rem !important;
      }

      .site-header {
        padding: 1rem 1.25rem;
      }

      .wp-block-button__link {
        padding: 0.85rem 1.5rem;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      html {
        scroll-behavior: auto;
      }
    }
  </style>

</head>

<body>

  <header class="site-header">
    <div class="container header-inner">
      <span class="site-brand">
        ${businessName}
      </span>
    </div>
  </header>

  <main>
    ${page.content}
  </main>

  <footer class="site-footer">
    <div class="container">
      <p>
        &copy; ${businessName}. All rights reserved.
      </p>
    </div>
  </footer>

</body>

</html>`.trim();
  }
}