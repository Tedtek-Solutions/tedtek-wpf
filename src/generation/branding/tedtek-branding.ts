const TEDTEK_URL =
  'https://tedtek.com.ng/get-started' +
  '?utm_source=customer-website' +
  '&amp;utm_medium=referral' +
  '&amp;utm_campaign=free-website' +
  '&amp;utm_content=footer-badge';

export function renderTedtekBranding(): string {
  return `
    <div class="tedtek-branding">
      <a
        class="tedtek-branding-link"
        href="${TEDTEK_URL}"
        target="_blank"
        rel="noopener noreferrer nofollow"
        aria-label="Build your website with Tedtek Solutions (opens in a new tab)"
      >
        <span class="tedtek-branding-label">
          Built with
        </span>

        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="119 108 540 540"
          width="22"
          height="22"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient
              id="tedtek-top"
              x1="0"
              y1="1"
              x2="1"
              y2=".3"
            >
              <stop stop-color="#393cfa"/>
              <stop offset=".45" stop-color="#3052fb"/>
              <stop offset="1" stop-color="#165fff"/>
            </linearGradient>

            <linearGradient
              id="tedtek-leg"
              x1=".8"
              y1="0"
              x2=".2"
              y2=".85"
            >
              <stop stop-color="#0b125e"/>
              <stop offset=".48" stop-color="#1522ac"/>
              <stop offset="1" stop-color="#202ef5"/>
            </linearGradient>
          </defs>

          <path
            fill="url(#tedtek-leg)"
            d="M473 290v174q0 29-24 44L298 601q-26 13-26-14V409q0-26 22-39l108-62q23-14 43-14Z"
          />

          <path
            fill="url(#tedtek-top)"
            d="M258 151H611c20 0 30 12 21 28l-45 76q-26 40-60 40H165c-20 0-28-12-18-29l43-72q29-43 68-43Z"
          />
        </svg>

        <span class="tedtek-branding-name">
          Tedtek
        </span>
      </a>
    </div>
  `.trim();
}