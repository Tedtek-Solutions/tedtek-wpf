import { Module } from '@nestjs/common';

import { GenerationService } from './generation.service';
import { GenerationController } from './generation.controller';

import { WordpressModule } from '../wordpress/wordpress.module';
import { TemplatesModule } from '../templates/templates.module';

import { GeneratorRegistry } from './generator-registry.service';
import { SectionRegistry } from './section-registry.service';

import { RealEstateGenerator } from './generators/real-estate.generator';
import { BusinessGenerator } from './generators/business.generator';

import { HeroSection } from './sections/hero.section';
import { AboutSection } from './sections/about.section';
import { ServicesSection } from './sections/services.section';
import { ContactSection } from './sections/contact.section';

import { PreviewService } from './preview/preview.service';
import { PreviewRenderer } from './preview/preview.renderer';

@Module({
  imports: [
    WordpressModule,
    TemplatesModule,
  ],

  controllers: [GenerationController],

  providers: [
    // Generation services
    GenerationService,

    // Preview services
    PreviewService,
    PreviewRenderer,

    // Registries
    GeneratorRegistry,
    SectionRegistry,

    // Website generators
    RealEstateGenerator,
    BusinessGenerator,

    // Reusable website sections
    HeroSection,
    AboutSection,
    ServicesSection,
    ContactSection,
  ],

  exports: [GenerationService, PreviewService],
})
export class GenerationModule {}