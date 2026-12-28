-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'moderator', 'customer');

-- CreateEnum
CREATE TYPE "DriverStatus" AS ENUM ('admin_verified', 'reviewed_verified', 'suspended');

-- CreateEnum
CREATE TYPE "SubmissionRequestType" AS ENUM ('customer_add', 'driver_verify', 'update_suggestion');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('pending', 'approved', 'merged', 'rejected');

-- CreateEnum
CREATE TYPE "CurrencyType" AS ENUM ('YER_ADEN', 'YER_SANAA', 'SAR');

-- CreateEnum
CREATE TYPE "ReportKind" AS ENUM ('complaint', 'privacy_removal', 'privacy_edit');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('open', 'in_review', 'resolved', 'dismissed');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'customer',
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drivers" (
    "id" TEXT NOT NULL,
    "normalized_phone" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vehicle_type" TEXT NOT NULL,
    "vehicle_model" TEXT,
    "station" TEXT,
    "status" "DriverStatus" NOT NULL DEFAULT 'reviewed_verified',
    "verified_level" INTEGER NOT NULL DEFAULT 1,
    "added_by_role" "UserRole" NOT NULL DEFAULT 'customer',
    "notes" TEXT,
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_routes" (
    "id" TEXT NOT NULL,
    "driver_id" TEXT NOT NULL,
    "from_gov" TEXT NOT NULL,
    "to_gov" TEXT NOT NULL,

    CONSTRAINT "driver_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pending_submissions" (
    "id" TEXT NOT NULL,
    "normalized_phone" TEXT NOT NULL,
    "payload_json" JSONB NOT NULL,
    "request_type" "SubmissionRequestType" NOT NULL,
    "submitter_name" TEXT,
    "submitter_phone" TEXT,
    "guarantor" TEXT,
    "doc_urls_private" JSONB,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pending_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fares" (
    "id" TEXT NOT NULL,
    "from_gov" TEXT NOT NULL,
    "to_gov" TEXT NOT NULL,
    "bus_price" INTEGER NOT NULL,
    "car_price" INTEGER NOT NULL,
    "private_price" INTEGER NOT NULL,
    "currency_type" "CurrencyType" NOT NULL,
    "source_note" TEXT,
    "is_international" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "driver_id" TEXT,
    "normalized_phone" TEXT,
    "kind" "ReportKind" NOT NULL DEFAULT 'complaint',
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "reporter_name" TEXT,
    "reporter_phone" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'open',
    "resolution_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_role" "UserRole",
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_normalized_phone_key" ON "drivers"("normalized_phone");

-- CreateIndex
CREATE INDEX "drivers_status_idx" ON "drivers"("status");

-- CreateIndex
CREATE INDEX "drivers_updated_at_idx" ON "drivers"("updated_at");

-- CreateIndex
CREATE INDEX "drivers_deleted_at_idx" ON "drivers"("deleted_at");

-- CreateIndex
CREATE INDEX "driver_routes_from_gov_to_gov_idx" ON "driver_routes"("from_gov", "to_gov");

-- CreateIndex
CREATE UNIQUE INDEX "driver_routes_driver_id_from_gov_to_gov_key" ON "driver_routes"("driver_id", "from_gov", "to_gov");

-- CreateIndex
CREATE INDEX "pending_submissions_normalized_phone_status_idx" ON "pending_submissions"("normalized_phone", "status");

-- CreateIndex
CREATE INDEX "pending_submissions_status_created_at_idx" ON "pending_submissions"("status", "created_at");

-- CreateIndex
CREATE INDEX "fares_updated_at_idx" ON "fares"("updated_at");

-- CreateIndex
CREATE INDEX "fares_deleted_at_idx" ON "fares"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "fares_from_gov_to_gov_currency_type_key" ON "fares"("from_gov", "to_gov", "currency_type");

-- CreateIndex
CREATE INDEX "reports_status_kind_idx" ON "reports"("status", "kind");

-- CreateIndex
CREATE INDEX "reports_normalized_phone_idx" ON "reports"("normalized_phone");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- AddForeignKey
ALTER TABLE "driver_routes" ADD CONSTRAINT "driver_routes_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pending_submissions" ADD CONSTRAINT "pending_submissions_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Strict partial unique index preventing duplicate pending add/verify submissions for the same normalized phone
CREATE UNIQUE INDEX IF NOT EXISTS "idx_pending_submissions_unique_pending_phone"
ON "pending_submissions" ("normalized_phone")
WHERE "status" = 'pending' AND "request_type" IN ('customer_add', 'driver_verify');
