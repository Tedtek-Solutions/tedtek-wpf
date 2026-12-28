-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('UNPUBLISHED', 'PUBLISHED');

-- CreateTable
CREATE TABLE "PublishedWebsite" (
    "id" TEXT NOT NULL,
    "websiteDraftId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'UNPUBLISHED',
    "html" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "templateVersion" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PublishedWebsite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PublishedWebsite_websiteDraftId_key" ON "PublishedWebsite"("websiteDraftId");

-- CreateIndex
CREATE UNIQUE INDEX "PublishedWebsite_slug_key" ON "PublishedWebsite"("slug");

-- CreateIndex
CREATE INDEX "PublishedWebsite_status_idx" ON "PublishedWebsite"("status");

-- AddForeignKey
ALTER TABLE "PublishedWebsite" ADD CONSTRAINT "PublishedWebsite_websiteDraftId_fkey" FOREIGN KEY ("websiteDraftId") REFERENCES "WebsiteDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
