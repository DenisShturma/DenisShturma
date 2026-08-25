/*
  Warnings:

  - Added the required column `companyId` to the `Document` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `Lease` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `Property` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "RentPayment" ADD COLUMN "exchangeRate" REAL;
ALTER TABLE "RentPayment" ADD COLUMN "invoiceIssuedAt" DATETIME;
ALTER TABLE "RentPayment" ADD COLUMN "invoiceNumber" TEXT;
ALTER TABLE "RentPayment" ADD COLUMN "uahAmount" REAL;

-- CreateTable
CREATE TABLE "InternalCompany" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "entityType" TEXT NOT NULL DEFAULT 'TOV',
    "taxId" TEXT,
    "vatPayer" BOOLEAN NOT NULL DEFAULT false,
    "vatNumber" TEXT,
    "legalAddress" TEXT,
    "bankAccount" TEXT,
    "bankName" TEXT,
    "director" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "activeFrom" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activeTo" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Client" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "type" TEXT NOT NULL DEFAULT 'BUYER',
    "status" TEXT NOT NULL DEFAULT 'LEAD',
    "budgetMin" REAL,
    "budgetMax" REAL,
    "notes" TEXT,
    "source" TEXT,
    "entityType" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "taxId" TEXT,
    "vatPayer" BOOLEAN NOT NULL DEFAULT false,
    "vatNumber" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "agentId" TEXT NOT NULL,
    CONSTRAINT "Client_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Client" ("agentId", "budgetMax", "budgetMin", "createdAt", "email", "id", "name", "notes", "phone", "source", "status", "type", "updatedAt") SELECT "agentId", "budgetMax", "budgetMin", "createdAt", "email", "id", "name", "notes", "phone", "source", "status", "type", "updatedAt" FROM "Client";
DROP TABLE "Client";
ALTER TABLE "new_Client" RENAME TO "Client";
CREATE TABLE "new_Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileData" BLOB NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "propertyId" TEXT,
    "leaseId" TEXT,
    "rentPaymentId" TEXT,
    "utilityBillId" TEXT,
    "uploadedById" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    CONSTRAINT "Document_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Document_leaseId_fkey" FOREIGN KEY ("leaseId") REFERENCES "Lease" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Document_rentPaymentId_fkey" FOREIGN KEY ("rentPaymentId") REFERENCES "RentPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Document_utilityBillId_fkey" FOREIGN KEY ("utilityBillId") REFERENCES "UtilityBill" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Document_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "InternalCompany" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Document" ("category", "createdAt", "fileData", "fileName", "id", "leaseId", "mimeType", "propertyId", "rentPaymentId", "size", "title", "uploadedById", "utilityBillId") SELECT "category", "createdAt", "fileData", "fileName", "id", "leaseId", "mimeType", "propertyId", "rentPaymentId", "size", "title", "uploadedById", "utilityBillId" FROM "Document";
DROP TABLE "Document";
ALTER TABLE "new_Document" RENAME TO "Document";
CREATE TABLE "new_Lease" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "rentAmount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "depositAmount" REAL,
    "paymentDay" INTEGER NOT NULL DEFAULT 1,
    "frequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "terms" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "propertyId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    CONSTRAINT "Lease_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Lease_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Lease_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Lease_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "InternalCompany" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Lease" ("agentId", "code", "createdAt", "depositAmount", "endDate", "frequency", "id", "paymentDay", "propertyId", "rentAmount", "startDate", "status", "tenantId", "terms", "updatedAt") SELECT "agentId", "code", "createdAt", "depositAmount", "endDate", "frequency", "id", "paymentDay", "propertyId", "rentAmount", "startDate", "status", "tenantId", "terms", "updatedAt" FROM "Lease";
DROP TABLE "Lease";
ALTER TABLE "new_Lease" RENAME TO "Lease";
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
    "companyId" TEXT NOT NULL,
    CONSTRAINT "Property_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "InternalCompany" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Property" ("address", "agentId", "areaSqm", "buildingId", "city", "createdAt", "description", "featured", "id", "images", "latitude", "listingType", "longitude", "ownerId", "price", "referenceCode", "state", "status", "title", "type", "unitNumber", "updatedAt", "yearBuilt", "zipCode") SELECT "address", "agentId", "areaSqm", "buildingId", "city", "createdAt", "description", "featured", "id", "images", "latitude", "listingType", "longitude", "ownerId", "price", "referenceCode", "state", "status", "title", "type", "unitNumber", "updatedAt", "yearBuilt", "zipCode" FROM "Property";
DROP TABLE "Property";
ALTER TABLE "new_Property" RENAME TO "Property";
CREATE UNIQUE INDEX "Property_referenceCode_key" ON "Property"("referenceCode");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
