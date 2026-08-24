import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";

const router = Router();
router.use(requireAuth);

const leaseSchema = z.object({
  code: z.string().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  rentAmount: z.number().positive(),
  depositAmount: z.number().nonnegative().optional().nullable(),
  paymentDay: z.number().int().min(1).max(28).optional(),
  frequency: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]).optional(),
  status: z.enum(["PENDING", "ACTIVE", "EXPIRED", "TERMINATED"]).optional(),
  terms: z.string().optional(),
  agentId: z.string().optional(),
  propertyId: z.string(),
  tenantId: z.string(),
});

const MONTHS_PER_PERIOD: Record<string, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };

function buildPaymentSchedule(startDate: Date, endDate: Date, paymentDay: number, frequency: string, amount: number) {
  const step = MONTHS_PER_PERIOD[frequency] ?? 1;
  const payments: { dueDate: Date; amount: number; periodLabel: string }[] = [];

  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), paymentDay);
  if (cursor < startDate) cursor.setMonth(cursor.getMonth() + step);

  while (cursor <= endDate) {
    payments.push({
      dueDate: new Date(cursor),
      amount,
      periodLabel: cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    });
    cursor.setMonth(cursor.getMonth() + step);
  }

  return payments;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, propertyId, tenantId } = req.query as Record<string, string | undefined>;

    const leases = await prisma.lease.findMany({
      where: {
        AND: [
          status ? { status } : {},
          propertyId ? { propertyId } : {},
          tenantId ? { tenantId } : {},
        ],
      },
      include: {
        property: { select: { id: true, title: true, address: true, referenceCode: true } },
        tenant: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true, avatarColor: true } },
        _count: { select: { payments: true, documents: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(leases);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const lease = await prisma.lease.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        property: true,
        tenant: true,
        agent: { select: { id: true, name: true, avatarColor: true } },
        payments: { orderBy: { dueDate: "asc" } },
        documents: { select: { id: true, title: true, category: true, fileName: true, size: true, createdAt: true } },
      },
    });
    res.json(lease);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = leaseSchema.parse(req.body);
    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    if (endDate <= startDate) {
      throw new ApiError(400, "End date must be after start date");
    }

    const paymentDay = data.paymentDay ?? 1;
    const frequency = data.frequency ?? "MONTHLY";

    const lease = await prisma.lease.create({
      data: {
        code: data.code,
        startDate,
        endDate,
        rentAmount: data.rentAmount,
        depositAmount: data.depositAmount,
        paymentDay,
        frequency,
        status: data.status ?? "ACTIVE",
        terms: data.terms,
        propertyId: data.propertyId,
        tenantId: data.tenantId,
        agentId: data.agentId || req.user!.userId,
      },
    });

    const schedule = buildPaymentSchedule(startDate, endDate, paymentDay, frequency, data.rentAmount);
    if (schedule.length > 0) {
      await prisma.rentPayment.createMany({
        data: schedule.map((p) => ({ ...p, leaseId: lease.id })),
      });
    }

    await prisma.property.update({
      where: { id: data.propertyId },
      data: { status: "RENTED" },
    });

    const full = await prisma.lease.findUniqueOrThrow({
      where: { id: lease.id },
      include: { payments: { orderBy: { dueDate: "asc" } } },
    });

    res.status(201).json(full);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = leaseSchema.partial().parse(req.body);
    const lease = await prisma.lease.update({
      where: { id: req.params.id },
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
      },
    });
    res.json(lease);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.lease.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

// Rent payment actions, nested under a lease.
router.patch(
  "/:leaseId/payments/:paymentId",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["PENDING", "PAID", "OVERDUE"]),
      method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"]).optional(),
    });
    const { status, method } = schema.parse(req.body);

    const payment = await prisma.rentPayment.update({
      where: { id: req.params.paymentId },
      data: {
        status,
        method,
        paidDate: status === "PAID" ? new Date() : null,
      },
    });
    res.json(payment);
  })
);

export default router;
