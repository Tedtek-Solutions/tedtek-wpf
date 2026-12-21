import { Module } from '@nestjs/common';

import {
  AuthModule,
} from '../auth/auth.module';

import {
  WebsiteDraftsController,
} from './website-drafts.controller';

import {
  WebsiteDraftsService,
} from './website-drafts.service';

@Module({
  imports: [
    AuthModule,
  ],

  controllers: [
    WebsiteDraftsController,
  ],

  providers: [
    WebsiteDraftsService,
  ],
})
export class WebsiteDraftsModule {}