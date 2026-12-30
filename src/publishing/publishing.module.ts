import { Module } from '@nestjs/common';

import {
  AuthModule,
} from '../auth/auth.module';

import {
  GenerationModule,
} from '../generation/generation.module';

import {
  EntitlementsModule,
} from '../entitlements/entitlements.module';

import {
  PublishingController,
} from './publishing.controller';

import {
  PublishingService,
} from './publishing.service';

import {
  PublicWebsitesController,
} from './public-websites.controller';

@Module({
  imports: [
    AuthModule,
    GenerationModule,
    EntitlementsModule,
  ],

  controllers: [
    PublishingController,
    PublicWebsitesController,
  ],

  providers: [
    PublishingService,
  ],

  exports: [
    PublishingService,
  ],
})
export class PublishingModule {}