/*
  Warnings:

  - You are about to drop the column `areaSqft` on the `Property` table. All the data in the column will be lost.
  - You are about to drop the column `bathrooms` on the `Property` table. All the data in the column will be lost.
  - You are about to drop the column `bedrooms` on the `Property` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "Building" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "latitude" REAL,
    "longitude" REAL,
    "totalAreaSqm" REAL,
    "description" TEXT,
    "yearBuilt" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Property" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "referenceCode" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT,
    "zipCode" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "price" REAL NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SHOP',
    "listingType" TEXT NOT NULL DEFAULT 'RENT',
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "areaSqm" REAL,
    "yearBuilt" INTEGER,
    "images" TEXT,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "buildingId" TEXT,
    "unitNumber" TEXT,
    "agentId" TEXT NOT NULL,
    "ownerId" TEXT,
    CONSTRAINT "Property_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Property" ("address", "agentId", "city", "createdAt", "description", "featured", "id", "images", "latitude", "listingType", "longitude", "ownerId", "price", "referenceCode", "state", "status", "title", "type", "updatedAt", "yearBuilt", "zipCode") SELECT "address", "agentId", "city", "createdAt", "description", "featured", "id", "images", "latitude", "listingType", "longitude", "ownerId", "price", "referenceCode", "state", "status", "title", "type", "updatedAt", "yearBuilt", "zipCode" FROM "Property";
DROP TABLE "Property";
ALTER TABLE "new_Property" RENAME TO "Property";
CREATE UNIQUE INDEX "Property_referenceCode_key" ON "Property"("referenceCode");
CREATE TABLE "new_UtilityBill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL DEFAULT 'OTHER',
    "period" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "dueDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "paidDate" DATETIME,
    "notes" TEXT,
    "previousReading" REAL,
    "currentReading" REAL,
    "consumption" REAL,
    "submittedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "propertyId" TEXT,
    "buildingId" TEXT,
    "parentBillId" TEXT,
    "allocationMethod" TEXT,
    "shareInfo" TEXT,
    "providerId" TEXT,
    CONSTRAINT "UtilityBill_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "UtilityBill_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "UtilityBill_parentBillId_fkey" FOREIGN KEY ("parentBillId") REFERENCES "UtilityBill" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UtilityBill_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "UtilityProvider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_UtilityBill" ("amount", "consumption", "createdAt", "currentReading", "dueDate", "id", "notes", "paidDate", "period", "previousReading", "propertyId", "providerId", "status", "submittedAt", "type", "updatedAt") SELECT "amount", "consumption", "createdAt", "currentReading", "dueDate", "id", "notes", "paidDate", "period", "previousReading", "propertyId", "providerId", "status", "submittedAt", "type", "updatedAt" FROM "UtilityBill";
DROP TABLE "UtilityBill";
ALTER TABLE "new_UtilityBill" RENAME TO "UtilityBill";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
