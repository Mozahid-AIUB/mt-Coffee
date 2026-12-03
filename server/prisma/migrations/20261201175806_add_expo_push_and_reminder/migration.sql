-- How a push subscription reaches its device. Browsers speak Web Push;
-- the mobile app has no endpoint or keys and goes through Expo instead.
-- CreateEnum
CREATE TYPE "PushChannel" AS ENUM ('web_push', 'expo');

-- When the "check-in closes soon" reminder went out, so it is sent once
-- per menu.
-- AlterTable
ALTER TABLE "lunch_menus" ADD COLUMN "reminderSentAt" TIMESTAMPTZ(6);

-- Existing rows are all Web Push, which the default preserves.
-- AlterTable
ALTER TABLE "push_subscriptions" ADD COLUMN "channel" "PushChannel" NOT NULL DEFAULT 'web_push';

-- A single global cut-off time, superseded by the per-menu cutoffAt on
-- lunch_menus. Nothing read this table: it was never in the Prisma schema
-- and no code referenced it.
-- DropTable
DROP TABLE "lunch_settings";
