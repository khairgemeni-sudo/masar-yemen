-- CreateTable
CREATE TABLE "private_contacts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_phone" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "role_title" TEXT NOT NULL,
    "governorate" TEXT NOT NULL,
    "station" TEXT,
    "notes" TEXT,
    "added_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "private_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "private_contacts_normalized_phone_key" ON "private_contacts"("normalized_phone");

-- CreateIndex
CREATE INDEX "private_contacts_governorate_idx" ON "private_contacts"("governorate");
