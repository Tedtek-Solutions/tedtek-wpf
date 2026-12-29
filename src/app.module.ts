import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

import { PrismaModule } from './common/prisma/prisma.module';

import { HealthModule } from './health/health.module';
import { CatalogModule } from './catalog/catalog.module';
import { TemplatesModule } from './templates/templates.module';
import { GenerationModule } from './generation/generation.module';
import { WordpressModule } from './wordpress/wordpress.module';
import { AuthModule } from './auth/auth.module';

import {
  WebsiteDraftsModule,
} from './website-drafts/website-drafts.module';

import {
  PublishingModule,
} from './publishing/publishing.module';

import {
  RequestSafetyModule,
} from './common/request-safety/request-safety.module';

import {
  PublicRequestLimitGuard,
} from './common/request-safety/public-request-limit.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    PrismaModule,
    RequestSafetyModule,
    AuthModule,

    // Legacy project routes remain unmounted until authorization
    // and verified-payment provisioning are implemented.
    HealthModule,
    CatalogModule,
    TemplatesModule,
    GenerationModule,
    WordpressModule,
    WebsiteDraftsModule,
    PublishingModule,
  ],

  providers: [
    {
      provide: APP_GUARD,
      useClass: PublicRequestLimitGuard,
    },
  ],
})
export class AppModule {}