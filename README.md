# Tedtek Engine

Tedtek Engine is the orchestration backend for Tedtek Solutions' website factory.

## Current milestone

The backend currently supports:

- NestJS modular monolith
- Prisma + PostgreSQL
- Legacy project module (not mounted)
- WebsiteSpec validation and public HTML previews
- Customer authentication and customer-owned website drafts
- Database readiness probe
- Catalog/add-on definitions
- Template registry
- Project status lifecycle
- Generation and WordPress adapter stubs
- Docker Compose for PostgreSQL + Redis
- Basic e2e test

### Not implemented yet

- BullMQ worker/queue
- Real Redis integration
- WordPress provisioning
- Tedtek Core WordPress plugin
- Payments/webhooks
- Domain automation

These remain subsequent milestones.

## Requirements

- Node.js 22+
- pnpm 11.13.0
- Docker Desktop

## Setup

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm start:dev
```

The API runs on:

`http://localhost:4000/v1`

## Useful endpoints

```text
GET  /v1/catalog
GET  /v1/templates
GET  /v1/health
POST /v1/generation/preview
GET  /v1/generation/health
POST /v1/auth/register
POST /v1/auth/login
GET  /v1/auth/me
POST /v1/auth/logout
GET  /v1/website-drafts
POST /v1/website-drafts
GET  /v1/website-drafts/:id
PUT  /v1/website-drafts/:id
DELETE /v1/website-drafts/:id
```

## Deployment safety

The legacy project routes are intentionally not mounted in the application (including local development). They must not be restored until access control and verified-payment provisioning are in place. The project module remains in the source tree for future implementation. The legacy example below is reference only; it is not a callable API.

Use `GET /v1/health` as the deployment readiness probe. It returns 200 only when a lightweight database query succeeds and 503 if the query fails, without exposing database error details. It checks database connectivity, not migration completeness, WordPress or payment readiness. The older generation health endpoint is not a deployment readiness probe.

For protected staging, configure `DATABASE_URL` through the hosting provider's secret settings, run `pnpm exec prisma migrate deploy` against the dedicated staging database, and start with `pnpm start:prod` after a successful build. Do not configure real WordPress publishing credentials or expose unfinished workflows publicly. Preview and authentication abuse controls and staging acceptance are still required before launch.

## Legacy example project request (disabled)

```json
{
  "template": {
    "id": "real-estate-modern",
    "version": "1.0.0"
  },
  "plan": "FREE",
  "business": {
    "name": "Ada's Realty",
    "description": "Modern real estate agency",
    "industry": "real-estate",
    "location": "Lagos"
  },
  "contact": {
    "fullName": "Ada Example",
    "email": "ada@example.com",
    "phone": "+2348000000000",
    "whatsapp": "+2348000000000",
    "address": "Lagos, Nigeria"
  },
  "branding": {
    "logoName": "ada-realty",
    "primaryColor": "#1F7A5A",
    "secondaryColor": "#D9A441",
    "font": "Inter"
  },
  "pages": [
    {
      "key": "home",
      "title": "Home",
      "slug": "/",
      "enabled": true
    }
  ],
  "features": {
    "forms": true,
    "booking": false,
    "ecommerce": false,
    "blog": false,
    "analytics": false
  },
  "content": {
    "services": [
      "Property sales",
      "Property rentals"
    ],
    "notes": ""
  },
  "addonIds": []
}
```

## Architecture

```text
Tedtek Web
    |
    | WebsiteSpec
    v
Tedtek Engine
    |
    +-- Projects
    +-- Catalog
    +-- Templates
    +-- Entitlements (via project add-ons)
    +-- Generation
    +-- WordPress adapter
    |
    v
BullMQ / Redis       (next milestone)
    |
    v
WordPress / Tedtek Core
```

## Important pricing note

The catalog prices in this starter are placeholders for development only. Use server-authoritative offer pricing for checkout, not the legacy development catalog.
