-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateTable
CREATE TABLE "driver_reviews" (
    "id" TEXT NOT NULL,
    "driver_id" TEXT NOT NULL,
    "reviewer_name" TEXT NOT NULL,
    "reviewer_phone" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "trip_date" TEXT NOT NULL,
    "trip_route" TEXT NOT NULL,
    "booking_proof" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "driver_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "driver_reviews_driver_id_status_idx" ON "driver_reviews"("driver_id", "status");

-- CreateIndex
CREATE INDEX "driver_reviews_driver_id_reviewer_phone_idx" ON "driver_reviews"("driver_id", "reviewer_phone");

-- AddForeignKey
ALTER TABLE "driver_reviews" ADD CONSTRAINT "driver_reviews_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
