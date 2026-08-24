-- AlterTable
ALTER TABLE "RentPayment" ADD COLUMN "submittedAt" DATETIME;

-- CreateTable
CREATE TABLE "UtilityProvider" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'OTHER',
    "accountNumber" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "website" TEXT,
    "unitLabel" TEXT NOT NULL DEFAULT 'unit',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TariffComponent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameRu" TEXT,
    "calcType" TEXT NOT NULL DEFAULT 'PER_UNIT',
    "rate" REAL NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "providerId" TEXT NOT NULL,
    CONSTRAINT "TariffComponent_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "UtilityProvider" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UtilityBillLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameRu" TEXT,
    "calcType" TEXT NOT NULL,
    "rate" REAL NOT NULL,
    "quantity" REAL,
    "amount" REAL NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "billId" TEXT NOT NULL,
    CONSTRAINT "UtilityBillLine_billId_fkey" FOREIGN KEY ("billId") REFERENCES "UtilityBill" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PaymentConfirmation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedById" TEXT NOT NULL,
    "rentPaymentId" TEXT,
    "utilityBillId" TEXT,
    CONSTRAINT "PaymentConfirmation_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PaymentConfirmation_rentPaymentId_fkey" FOREIGN KEY ("rentPaymentId") REFERENCES "RentPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PaymentConfirmation_utilityBillId_fkey" FOREIGN KEY ("utilityBillId") REFERENCES "UtilityBill" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    CONSTRAINT "Document_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Document_leaseId_fkey" FOREIGN KEY ("leaseId") REFERENCES "Lease" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Document_rentPaymentId_fkey" FOREIGN KEY ("rentPaymentId") REFERENCES "RentPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Document_utilityBillId_fkey" FOREIGN KEY ("utilityBillId") REFERENCES "UtilityBill" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Document" ("category", "createdAt", "fileData", "fileName", "id", "leaseId", "mimeType", "propertyId", "size", "title", "uploadedById") SELECT "category", "createdAt", "fileData", "fileName", "id", "leaseId", "mimeType", "propertyId", "size", "title", "uploadedById" FROM "Document";
DROP TABLE "Document";
ALTER TABLE "new_Document" RENAME TO "Document";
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
    "propertyId" TEXT NOT NULL,
    "providerId" TEXT,
    CONSTRAINT "UtilityBill_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "UtilityBill_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "UtilityProvider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_UtilityBill" ("amount", "createdAt", "dueDate", "id", "notes", "paidDate", "period", "propertyId", "status", "type", "updatedAt") SELECT "amount", "createdAt", "dueDate", "id", "notes", "paidDate", "period", "propertyId", "status", "type", "updatedAt" FROM "UtilityBill";
DROP TABLE "UtilityBill";
ALTER TABLE "new_UtilityBill" RENAME TO "UtilityBill";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "PaymentConfirmation_rentPaymentId_confirmedById_key" ON "PaymentConfirmation"("rentPaymentId", "confirmedById");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentConfirmation_utilityBillId_confirmedById_key" ON "PaymentConfirmation"("utilityBillId", "confirmedById");
