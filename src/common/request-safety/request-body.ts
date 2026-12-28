import type { NestExpressApplication } from '@nestjs/platform-express';

export const MAX_JSON_REQUEST_BYTES = 64 * 1024;

// Call before init/listen, with Nest's default body parsing disabled.
// The API only needs JSON; do not decompress untrusted request bodies.
export function configureRequestBody(app: NestExpressApplication): void {
  app.useBodyParser('json', {
    limit: MAX_JSON_REQUEST_BYTES,
    inflate: false,
  });
}
