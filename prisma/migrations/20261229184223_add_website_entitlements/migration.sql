-- CreateEnum
CREATE TYPE "WebsiteTier" AS ENUM ('FREE', 'GET_ONLINE', 'BUSINESS_PRO', 'BUSINESS_GROWTH');

-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('PAYMENT', 'MANUAL', 'MIGRATION');

-- CreateEnum
CREATE TYPE "EntitlementStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED', 'EXPIRED');

-- CreateTable
CREATE TABLE "WebsiteEntitlement" (
    "id" TEXT NOT NULL,
    "websiteDraftId" TEXT NOT NULL,
    "tier" "WebsiteTier" NOT NULL,
    "status" "EntitlementStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" "EntitlementSource" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebsiteEntitlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WebsiteEntitlement_websiteDraftId_key" ON "WebsiteEntitlement"("websiteDraftId");

-- CreateIndex
CREATE INDEX "WebsiteEntitlement_status_expiresAt_idx" ON "WebsiteEntitlement"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "WebsiteEntitlement_tier_idx" ON "WebsiteEntitlement"("tier");

-- AddForeignKey
ALTER TABLE "WebsiteEntitlement" ADD CONSTRAINT "WebsiteEntitlement_websiteDraftId_fkey" FOREIGN KEY ("websiteDraftId") REFERENCES "WebsiteDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
