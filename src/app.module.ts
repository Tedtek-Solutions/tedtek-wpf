import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { CatalogModule } from './catalog/catalog.module';
import { TemplatesModule } from './templates/templates.module';
import { GenerationModule } from './generation/generation.module';
import { WordpressModule } from './wordpress/wordpress.module';
import { AuthModule } from './auth/auth.module';
import { WebsiteDraftsModule } from './website-drafts/website-drafts.module';
import { PublishingModule } from './publishing/publishing.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    // Legacy project routes remain unmounted until authorization and
    // verified-payment provisioning are implemented.
    HealthModule,
    CatalogModule,
    TemplatesModule,
    GenerationModule,
    WordpressModule,
    WebsiteDraftsModule,
    PublishingModule,
  ],
})
export class AppModule {}
