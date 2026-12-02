-- Recovered from the database.
--
-- This migration was applied to the dev database on 2026-11-29 but its file
-- was never committed, leaving Prisma to report drift. It is reconstructed
-- here so the migration history matches what the database actually has.
--
-- The table it creates is dropped again by the next migration: per-menu
-- cut-offs on lunch_menus.cutoffAt replaced this single global setting.

-- CreateTable
CREATE TABLE "lunch_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "cutoffTime" TEXT NOT NULL DEFAULT '10:00 PM',
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "lunch_settings_pkey" PRIMARY KEY ("id")
);
