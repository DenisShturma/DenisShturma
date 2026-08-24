import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";
import { confirmPayment, rejectPayment } from "../lib/paymentConfirmation";
import { getSettings } from "../lib/settings";
import { DEFAULT_LEASE_AGREEMENT_TEMPLATE, renderTemplate } from "../lib/docTemplate";
import { renderTextDocx } from "../lib/docxGenerator";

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
const FREQUENCY_LABEL: Record<string, string> = { MONTHLY: "Monthly", QUARTERLY: "Quarterly", YEARLY: "Yearly" };

function formatMoney(amount: number, currency: string) {
  return `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatDocDate(d: Date) {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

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
    const [lease, settings] = await Promise.all([
      prisma.lease.findUniqueOrThrow({
        where: { id: req.params.id },
        include: {
          property: true,
          tenant: true,
          agent: { select: { id: true, name: true, avatarColor: true } },
          payments: {
            orderBy: { dueDate: "asc" },
            include: {
              proofs: {
                select: {
                  id: true,
                  title: true,
                  fileName: true,
                  mimeType: true,
                  size: true,
                  createdAt: true,
                  uploadedById: true,
                },
              },
              confirmations: {
                include: { confirmedBy: { select: { id: true, name: true, avatarColor: true } } },
                orderBy: { createdAt: "asc" },
              },
            },
          },
          documents: { select: { id: true, title: true, category: true, fileName: true, size: true, createdAt: true } },
        },
      }),
      getSettings(),
    ]);
    res.json({ ...lease, confirmationsRequired: settings.paymentConfirmationsRequired });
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

// --- Rent payment actions, nested under a lease ----------------------------

// Records the payment method / marks a payment overdue. Moving a payment to
// PAID goes through the proof + confirmation flow below, not this endpoint.
router.patch(
  "/:leaseId/payments/:paymentId",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["PENDING", "OVERDUE"]).optional(),
      method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"]).optional(),
    });
    const data = schema.parse(req.body);

    const payment = await prisma.rentPayment.update({
      where: { id: req.params.paymentId },
      data,
    });
    res.json(payment);
  })
);

router.post(
  "/:leaseId/payments/:paymentId/confirm",
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().optional() }).parse(req.body ?? {});
    const result = await confirmPayment({
      kind: "rent",
      id: req.params.paymentId,
      userId: req.user!.userId,
      note,
    });
    res.json(result);
  })
);

router.post(
  "/:leaseId/payments/:paymentId/reject",
  asyncHandler(async (req, res) => {
    const payment = await rejectPayment("rent", req.params.paymentId);
    res.json(payment);
  })
);

// Generates the standard lease agreement as a Word document, filling the
// chosen template (or the type's default, or the built-in fallback) with
// this lease's actual data.
router.get(
  "/:id/agreement.docx",
  asyncHandler(async (req, res) => {
    const { templateId } = req.query as Record<string, string | undefined>;

    const [lease, settings] = await Promise.all([
      prisma.lease.findUniqueOrThrow({
        where: { id: req.params.id },
        include: { property: true, tenant: true },
      }),
      getSettings(),
    ]);

    const template = templateId
      ? await prisma.documentTemplate.findUniqueOrThrow({ where: { id: templateId } })
      : await prisma.documentTemplate.findFirst({ where: { type: "LEASE_AGREEMENT", isDefault: true } });

    const placeholders: Record<string, string> = {
      today: formatDocDate(new Date()),
      companyName: settings.companyName,
      companyEmail: settings.companyEmail,
      companyPhone: settings.companyPhone,
      tenantName: lease.tenant.name,
      tenantEmail: lease.tenant.email ?? "",
      tenantPhone: lease.tenant.phone ?? "",
      propertyTitle: lease.property.title,
      propertyAddress: lease.property.address,
      propertyCity: lease.property.city,
      unitNumber: lease.property.unitNumber ?? "",
      areaSqm: lease.property.areaSqm != null ? String(lease.property.areaSqm) : "",
      leaseCode: lease.code ?? lease.id,
      startDate: formatDocDate(lease.startDate),
      endDate: formatDocDate(lease.endDate),
      rentAmount: formatMoney(lease.rentAmount, settings.currency),
      depositAmount: lease.depositAmount != null ? formatMoney(lease.depositAmount, settings.currency) : "N/A",
      paymentDay: String(lease.paymentDay),
      frequency: FREQUENCY_LABEL[lease.frequency] ?? lease.frequency,
      terms: lease.terms ?? "No additional terms specified.",
    };

    const body = renderTemplate(template?.content ?? DEFAULT_LEASE_AGREEMENT_TEMPLATE, placeholders);
    const buffer = await renderTextDocx("Commercial Lease Agreement", body);

    const filename = `lease-agreement-${(lease.code ?? lease.id).replace(/[^a-zA-Z0-9-]/g, "_")}.docx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  })
);

export default router;
