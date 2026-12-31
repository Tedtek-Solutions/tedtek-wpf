import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
  PublicationStatus,
} from '@prisma/client';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { PrismaService } from '../common/prisma/prisma.service';

import { PreviewService } from '../generation/preview/preview.service';

import { GeneratePreviewDto } from '../generation/dto/generate-preview.dto';

import { normalizeWebsiteSlug } from './utils/website-slug';

import {
  resolveWebsiteEntitlement,
} from '../entitlements/entitlement-policy';

import {
  entitlementSelect,
} from '../entitlements/entitlements.service';

const publicationSelect = {
  id: true,
  websiteDraftId: true,
  slug: true,
  status: true,
  templateId: true,
  templateVersion: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PublishedWebsiteSelect;

@Injectable()
export class PublishingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly previewService: PreviewService,
  ) {}

  async publish(
    customerId: string,
    draftId: string,
    requestedSlug: string,
  ) {
    const slug = normalizeWebsiteSlug(requestedSlug);

    if (
      !draftId ||
      draftId.length > 128 ||
      !/^[A-Za-z0-9_-]+$/.test(draftId)
    ) {
      throw new BadRequestException(
        'Invalid website draft ID.',
      );
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const draft = await tx.websiteDraft.findUnique({
              where: {
                id: draftId,
                customerId,
              },

              include: {
                customer: {
                  select: {
                    emailVerifiedAt: true,
                  },
                },

                publication: {
                  select: {
                    slug: true,
                  },
                },
                entitlement: {
                  select: entitlementSelect,
                },
              },
            });

            if (!draft) {
              throw new NotFoundException(
                'Website draft not found.',
              );
            }

            if (
              process.env.REQUIRE_VERIFIED_EMAIL_TO_PUBLISH ===
                'true' &&
              !draft.customer.emailVerifiedAt
            ) {
              throw new ForbiddenException({
                statusCode: 403,
                code: 'EMAIL_VERIFICATION_REQUIRED',
                message:
                  'Please verify your email address before publishing your website.',
              });
            }

            if (
              draft.publication &&
              draft.publication.slug !== slug
            ) {
              throw new ConflictException(
                'Changing an existing website subdomain is not supported.',
              );
            }

            const now = new Date();

            const entitlement =
              resolveWebsiteEntitlement(
                draft.entitlement,
                now,
              );

            if (!entitlement.features.canPublish) {
              throw new ForbiddenException({
                statusCode: 403,
                code: 'WEBSITE_PUBLISHING_RESTRICTED',

                message:
                  'Publishing is unavailable for this website.',
              });
            }

            // Paid websites have their own publication
            // allowance and do not consume the free slot.
            if (!entitlement.isPaid) {
              const existingWebsites =
                await tx.publishedWebsite.findMany({
                  where: {
                    status: PublicationStatus.PUBLISHED,

                    websiteDraftId: {
                      not: draft.id,
                    },

                    websiteDraft: {
                      customerId,
                    },
                  },

                  select: {
                    websiteDraft: {
                      select: {
                        entitlement: {
                          select: entitlementSelect,
                        },
                      },
                    },
                  },
                });

              const hasFreeWebsite =
                existingWebsites.some((website) => {
                  const existingEntitlement =
                    resolveWebsiteEntitlement(
                      website.websiteDraft.entitlement,
                      now,
                    );

                  return !existingEntitlement.isPaid;
                });

              if (hasFreeWebsite) {
                throw new ConflictException({
                  statusCode: 409,
                  code: 'FREE_WEBSITE_LIMIT_REACHED',

                  message:
                    'Your free plan allows one published website. Upgrade this website to publish another.',
                });
              }
            }

            const input = draft.websiteInput;

            if (
              draft.schemaVersion !== 1 ||
              !input ||
              typeof input !== 'object' ||
              Array.isArray(input)
            ) {
              throw new BadRequestException(
                'Unsupported website configuration.',
              );
            }

            const dto = plainToInstance(
              GeneratePreviewDto,
              {
                ...input,

                offerSlug: draft.offerSlug,

                template: {
                  id: draft.templateId,
                  version: draft.templateVersion,
                },
              },
            );

            const errors = validateSync(dto, {
              whitelist: true,
              forbidNonWhitelisted: true,
              forbidUnknownValues: true,
            });

            if (errors.length > 0) {
              throw new BadRequestException(
                'The website draft contains invalid information.',
              );
            }

            const generated = this.previewService.generate(
              dto,
              'published',
              {
                removeTedtekBranding:
                  entitlement.features.canRemoveBranding,
              },
            );

            const data = {
              slug,
              status: PublicationStatus.PUBLISHED,
              html: generated.data.html,
              templateId: draft.templateId,
              templateVersion: draft.templateVersion,
              publishedAt: new Date(),
            };

            return tx.publishedWebsite.upsert({
              where: {
                websiteDraftId: draft.id,
              },

              create: {
                ...data,
                websiteDraftId: draft.id,
              },

              update: data,

              select: publicationSelect,
            });
          },
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error: unknown) {
        if (
          error instanceof
          Prisma.PrismaClientKnownRequestError
        ) {
          if (error.code === 'P2002') {
            throw new ConflictException(
              'This website subdomain is unavailable.',
            );
          }

          if (error.code === 'P2034') {
            continue;
          }
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Unable to publish the website. Please try again.',
    );
  }

  async findPublication(
    customerId: string,
    draftId: string,
  ) {
    const draft = await this.prisma.websiteDraft.findUnique({
      where: {
        id: draftId,
        customerId,
      },

      select: {
        publication: {
          select: publicationSelect,
        },
      },
    });

    if (!draft) {
      throw new NotFoundException(
        'Website draft not found.',
      );
    }

    return draft.publication;
  }

  async unpublish(
    customerId: string,
    draftId: string,
  ) {
    try {
      return await this.prisma.publishedWebsite.update({
        where: {
          websiteDraftId: draftId,

          websiteDraft: {
            customerId,
          },
        },

        data: {
          status: PublicationStatus.UNPUBLISHED,
        },

        select: publicationSelect,
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          'Website publication not found.',
        );
      }

      throw error;
    }
  }

  async findPublicWebsite(requestedSlug: string) {
    let slug: string;

    try {
      slug = normalizeWebsiteSlug(requestedSlug);
    } catch {
      throw new NotFoundException('Website not found.');
    }

    const website =
      await this.prisma.publishedWebsite.findUnique({
        where: {
          slug,
          status: PublicationStatus.PUBLISHED,
        },

        select: {
          slug: true,
          html: true,
          publishedAt: true,
        },
      });

    if (!website) {
      throw new NotFoundException(
        'Website not found.',
      );
    }

    return website;
  }
}