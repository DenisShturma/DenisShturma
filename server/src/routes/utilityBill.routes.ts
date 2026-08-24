import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { calculateBillLines, sumLines } from "../lib/tariff";
import { confirmPayment, rejectPayment } from "../lib/paymentConfirmation";
import { getSettings } from "../lib/settings";

const router = Router();
router.use(requireAuth);

const billSchema = z.object({
  type: z.enum(["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"]).optional(),
  period: z.string().min(1),
  dueDate: z.string().datetime(),
  status: z.enum(["UNPAID", "AWAITING_CONFIRMATION", "PAID", "OVERDUE"]).optional(),
  notes: z.string().optional(),
  propertyId: z.string(),
  providerId: z.string().optional().nullable(),
  previousReading: z.number().optional().nullable(),
  currentReading: z.number().optional().nullable(),
  consumption: z.number().nonnegative().optional().nullable(),
  // Only used when no provider tariff drives the total.
  amount: z.number().nonnegative().optional(),
});

const BILL_INCLUDE = {
  property: { select: { id: true, title: true, address: true, referenceCode: true } },
  provider: { select: { id: true, name: true, unitLabel: true, type: true } },
  lines: { orderBy: { sortOrder: "asc" } },
  proofs: {
    select: { id: true, title: true, fileName: true, mimeType: true, size: true, createdAt: true, uploadedById: true },
  },
  confirmations: {
    include: { confirmedBy: { select: { id: true, name: true, avatarColor: true } } },
    orderBy: { createdAt: "asc" },
  },
} as const;

/** Resolves consumption from explicit input or a meter reading delta. */
function resolveConsumption(data: { consumption?: number | null; previousReading?: number | null; currentReading?: number | null }) {
  if (data.consumption != null) return data.consumption;
  if (data.currentReading != null && data.previousReading != null) {
    return Math.max(0, data.currentReading - data.previousReading);
  }
  return null;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { propertyId, status, type, period, providerId } = req.query as Record<string, string | undefined>;

    const [bills, settings] = await Promise.all([
      prisma.utilityBill.findMany({
        where: {
          AND: [
            propertyId ? { propertyId } : {},
            status ? { status } : {},
            type ? { type } : {},
            period ? { period } : {},
            providerId ? { providerId } : {},
          ],
        },
        include: BILL_INCLUDE,
        orderBy: { dueDate: "desc" },
      }),
      getSettings(),
    ]);

    res.json({ data: bills, confirmationsRequired: settings.paymentConfirmationsRequired });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const bill = await prisma.utilityBill.findUniqueOrThrow({
      where: { id: req.params.id },
      include: BILL_INCLUDE,
    });
    res.json(bill);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = billSchema.parse(req.body);
    const consumption = resolveConsumption(data);

    // With a provider attached the total comes from its tariff formula;
    // otherwise fall back to the manually entered amount.
    let lines: ReturnType<typeof calculateBillLines> = [];
    let amount = data.amount ?? 0;

    if (data.providerId) {
      const provider = await prisma.utilityProvider.findUniqueOrThrow({
        where: { id: data.providerId },
        include: { components: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
      });
      lines = calculateBillLines(provider.components, consumption ?? 0);
      amount = sumLines(lines);
    }

    const bill = await prisma.utilityBill.create({
      data: {
        type: data.type,
        period: data.period,
        dueDate: new Date(data.dueDate),
        status: data.status ?? "UNPAID",
        notes: data.notes,
        propertyId: data.propertyId,
        providerId: data.providerId || null,
        previousReading: data.previousReading,
        currentReading: data.currentReading,
        consumption,
        amount,
        lines: lines.length > 0 ? { create: lines } : undefined,
      },
      include: BILL_INCLUDE,
    });

    res.status(201).json(bill);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = billSchema.partial().parse(req.body);
    const existing = await prisma.utilityBill.findUniqueOrThrow({ where: { id: req.params.id } });

    const consumption =
      resolveConsumption({
        consumption: data.consumption ?? existing.consumption,
        previousReading: data.previousReading ?? existing.previousReading,
        currentReading: data.currentReading ?? existing.currentReading,
      }) ?? null;

    const providerId = data.providerId !== undefined ? data.providerId : existing.providerId;
    let amount = data.amount ?? existing.amount;

    // Recalculate the line breakdown whenever the tariff inputs move.
    if (providerId) {
      const provider = await prisma.utilityProvider.findUniqueOrThrow({
        where: { id: providerId },
        include: { components: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
      });
      const lines = calculateBillLines(provider.components, consumption ?? 0);
      amount = sumLines(lines);
      await prisma.utilityBillLine.deleteMany({ where: { billId: req.params.id } });
      await prisma.utilityBillLine.createMany({
        data: lines.map((line) => ({ ...line, billId: req.params.id })),
      });
    }

    const bill = await prisma.utilityBill.update({
      where: { id: req.params.id },
      data: {
        type: data.type,
        period: data.period,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        status: data.status,
        notes: data.notes,
        providerId: providerId || null,
        previousReading: data.previousReading,
        currentReading: data.currentReading,
        consumption,
        amount,
      },
      include: BILL_INCLUDE,
    });

    res.json(bill);
  })
);

router.post(
  "/:id/confirm",
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().optional() }).parse(req.body ?? {});
    const result = await confirmPayment({ kind: "utility", id: req.params.id, userId: req.user!.userId, note });
    const bill = await prisma.utilityBill.findUniqueOrThrow({
      where: { id: req.params.id },
      include: BILL_INCLUDE,
    });
    res.json({ ...result, bill });
  })
);

router.post(
  "/:id/reject",
  asyncHandler(async (req, res) => {
    await rejectPayment("utility", req.params.id);
    const bill = await prisma.utilityBill.findUniqueOrThrow({
      where: { id: req.params.id },
      include: BILL_INCLUDE,
    });
    res.json(bill);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.utilityBill.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
