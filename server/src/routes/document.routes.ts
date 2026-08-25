import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";
import { markAwaitingConfirmation } from "../lib/paymentConfirmation";
import { getDefaultCompanyId } from "../lib/company";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { propertyId, leaseId, rentPaymentId, utilityBillId } = req.query as Record<string, string | undefined>;

    const documents = await prisma.document.findMany({
      where: {
        AND: [
          propertyId ? { propertyId } : {},
          leaseId ? { leaseId } : {},
          rentPaymentId ? { rentPaymentId } : {},
          utilityBillId ? { utilityBillId } : {},
        ],
      },
      select: {
        id: true,
        title: true,
        category: true,
        fileName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        propertyId: true,
        leaseId: true,
        uploadedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(documents);
  })
);

/** Resolves which internal company a new document belongs to from whichever parent record it's attached to. */
async function resolveCompanyId(data: {
  propertyId?: string;
  leaseId?: string;
  rentPaymentId?: string;
  utilityBillId?: string;
}): Promise<string | null> {
  if (data.propertyId) {
    const property = await prisma.property.findUnique({ where: { id: data.propertyId }, select: { companyId: true } });
    if (property) return property.companyId;
  }
  if (data.leaseId) {
    const lease = await prisma.lease.findUnique({ where: { id: data.leaseId }, select: { companyId: true } });
    if (lease) return lease.companyId;
  }
  if (data.rentPaymentId) {
    const payment = await prisma.rentPayment.findUnique({
      where: { id: data.rentPaymentId },
      select: { lease: { select: { companyId: true } } },
    });
    if (payment) return payment.lease.companyId;
  }
  if (data.utilityBillId) {
    const bill = await prisma.utilityBill.findUnique({
      where: { id: data.utilityBillId },
      select: {
        property: { select: { companyId: true } },
        building: { select: { units: { select: { companyId: true }, take: 1 } } },
      },
    });
    if (bill?.property) return bill.property.companyId;
    if (bill?.building?.units[0]) return bill.building.units[0].companyId;
  }
  return getDefaultCompanyId();
}

router.post(
  "/",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, "No file uploaded");

    const schema = z.object({
      title: z.string().min(1),
      category: z
        .enum(["CONTRACT", "ID", "INSURANCE", "INSPECTION", "INVOICE", "PAYMENT_PROOF", "OTHER"])
        .optional(),
      propertyId: z.string().optional(),
      leaseId: z.string().optional(),
      rentPaymentId: z.string().optional(),
      utilityBillId: z.string().optional(),
    });
    const data = schema.parse(req.body);

    if (!data.propertyId && !data.leaseId && !data.rentPaymentId && !data.utilityBillId) {
      throw new ApiError(400, "A document must be attached to a property, lease, or payment");
    }

    const isProof = Boolean(data.rentPaymentId || data.utilityBillId);
    const companyId = await resolveCompanyId(data);
    if (!companyId) {
      throw new ApiError(409, "No active internal company exists yet — add one under Companies first.");
    }

    const doc = await prisma.document.create({
      data: {
        title: data.title,
        category: data.category ?? (isProof ? "PAYMENT_PROOF" : "OTHER"),
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileData: req.file.buffer,
        size: req.file.size,
        propertyId: data.propertyId,
        leaseId: data.leaseId,
        rentPaymentId: data.rentPaymentId,
        utilityBillId: data.utilityBillId,
        uploadedById: req.user!.userId,
        companyId,
      },
      select: {
        id: true,
        title: true,
        category: true,
        fileName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        propertyId: true,
        leaseId: true,
        rentPaymentId: true,
        utilityBillId: true,
        uploadedById: true,
      },
    });

    // The first proof on a payment moves it into the confirmation queue.
    if (data.rentPaymentId) await markAwaitingConfirmation("rent", data.rentPaymentId);
    if (data.utilityBillId) await markAwaitingConfirmation("utility", data.utilityBillId);

    res.status(201).json(doc);
  })
);

router.get(
  "/:id/file",
  asyncHandler(async (req, res) => {
    const doc = await prisma.document.findUniqueOrThrow({ where: { id: req.params.id } });
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(doc.fileName)}"`);
    res.send(Buffer.from(doc.fileData));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.document.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
