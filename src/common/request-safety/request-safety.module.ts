import { Module } from '@nestjs/common';

import {
  PublicRequestLimiter,
} from './public-request-limiter';

@Module({
  providers: [
    PublicRequestLimiter,
  ],

  exports: [
    PublicRequestLimiter,
  ],
})
export class RequestSafetyModule {}