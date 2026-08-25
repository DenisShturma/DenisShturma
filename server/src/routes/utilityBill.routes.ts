import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { calculateBillLines, sumLines } from "../lib/tariff";
import { confirmPayment, rejectPayment } from "../lib/paymentConfirmation";
import { getSettings } from "../lib/settings";
import { allocateBill, AllocationError } from "../lib/allocation";
import { ApiError } from "../middleware/errorHandler";
import { DEFAULT_UTILITY_INVOICE_TEMPLATE, renderTemplate } from "../lib/docTemplate";
import { renderInvoiceDocx } from "../lib/docxGenerator";
import { applyVat, resolvePropertyVatPayer } from "../lib/vat";

const router = Router();
router.use(requireAuth);

const billSchema = z.object({
  type: z.enum(["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"]).optional(),
  period: z.string().min(1),
  dueDate: z.string().datetime(),
  status: z.enum(["UNPAID", "AWAITING_CONFIRMATION", "PAID", "OVERDUE"]).optional(),
  notes: z.string().optional(),
  // Exactly one of these: a single unit, or a whole building on one meter.
  propertyId: z.string().optional(),
  buildingId: z.string().optional(),
  allocationMethod: z.enum(["BY_AREA", "EQUAL"]).optional(),
  providerId: z.string().optional().nullable(),
  previousReading: z.number().optional().nullable(),
  currentReading: z.number().optional().nullable(),
  consumption: z.number().nonnegative().optional().nullable(),
  // Only used when no provider tariff drives the total.
  amount: z.number().nonnegative().optional(),
});

const BILL_INCLUDE = {
  property: {
    select: { id: true, title: true, address: true, referenceCode: true, unitNumber: true, buildingId: true },
  },
  building: { select: { id: true, name: true, address: true } },
  parent: { select: { id: true, amount: true, allocationMethod: true, building: { select: { id: true, name: true } } } },
  children: {
    select: {
      id: true,
      amount: true,
      status: true,
      shareInfo: true,
      property: { select: { id: true, title: true, unitNumber: true, referenceCode: true } },
    },
  },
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

function formatMoney(amount: number, currency: string) {
  return `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatDocDate(d: Date) {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

const LINE_DETAIL: Record<string, (rate: number, quantity: number | null, unitLabel: string) => string> = {
  PER_UNIT: (rate, quantity, unitLabel) => `${rate} × ${quantity ?? 0} ${unitLabel}`,
  PERCENT: (rate, quantity) => `${rate}% of ${(quantity ?? 0).toFixed(2)}`,
  FIXED: () => "Fixed fee",
};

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
    const { propertyId, status, type, period, providerId, buildingId } = req.query as Record<
      string,
      string | undefined
    >;

    const [bills, settings] = await Promise.all([
      prisma.utilityBill.findMany({
        where: {
          AND: [
            propertyId ? { propertyId } : {},
            status ? { status } : {},
            type ? { type } : {},
            period ? { period } : {},
            providerId ? { providerId } : {},
            buildingId ? { buildingId } : {},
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
    if (!data.propertyId && !data.buildingId) {
      throw new ApiError(400, "A bill must target a property or a building");
    }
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

    // --- Building bill: one meter, split across occupied units --------------
    if (data.buildingId) {
      const method = data.allocationMethod ?? "BY_AREA";
      const building = await prisma.building.findUniqueOrThrow({
        where: { id: data.buildingId },
        include: {
          units: {
            include: {
              leases: { where: { status: "ACTIVE" }, select: { id: true } },
              company: { select: { vatPayer: true } },
            },
          },
        },
      });

      // The bill lands on tenants, so only units under an active lease share
      // it; vacancy cost stays with the parent bill (visible as the gap).
      const occupied = building.units.filter((u) => u.leases.length > 0);
      if (occupied.length === 0) {
        throw new ApiError(400, "This building has no units under an active lease to allocate the bill to");
      }

      let shares;
      try {
        shares = allocateBill(
          amount,
          occupied.map((u) => ({ id: u.id, title: u.unitNumber ? `#${u.unitNumber} ${u.title}` : u.title, areaSqm: u.areaSqm })),
          method
        );
      } catch (err) {
        if (err instanceof AllocationError) throw new ApiError(400, err.message);
        throw err;
      }

      // The provider bills the landlord's meter at cost (no VAT here); each
      // occupied unit's share is what actually gets re-billed to its tenant,
      // so VAT applies per child — at that unit's own owning company's rate,
      // not the building's provider bill.
      const vatPayerByProperty = new Map(occupied.map((u) => [u.id, u.company.vatPayer]));

      const parent = await prisma.utilityBill.create({
        data: {
          type: data.type,
          period: data.period,
          dueDate: new Date(data.dueDate),
          status: "UNPAID",
          notes: data.notes,
          buildingId: building.id,
          allocationMethod: method,
          providerId: data.providerId || null,
          previousReading: data.previousReading,
          currentReading: data.currentReading,
          consumption,
          amount,
          lines: lines.length > 0 ? { create: lines } : undefined,
        },
      });

      for (const share of shares) {
        const vatPayer = vatPayerByProperty.get(share.propertyId) ?? false;
        const { lines: childLines, amount: childAmount } = applyVat([], share.amount, vatPayer);
        await prisma.utilityBill.create({
          data: {
            type: data.type ?? "OTHER",
            period: data.period,
            dueDate: new Date(data.dueDate),
            status: "UNPAID",
            propertyId: share.propertyId,
            buildingId: building.id,
            parentBillId: parent.id,
            shareInfo: share.shareInfo,
            providerId: data.providerId || null,
            amount: childAmount,
            lines: childLines.length > 0 ? { create: childLines } : undefined,
          },
        });
      }

      const full = await prisma.utilityBill.findUniqueOrThrow({
        where: { id: parent.id },
        include: BILL_INCLUDE,
      });
      res.status(201).json(full);
      return;
    }

    // --- Single-unit bill ----------------------------------------------------
    const vatPayer = await resolvePropertyVatPayer(data.propertyId!);
    const vatted = applyVat(lines, amount, vatPayer);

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
        amount: vatted.amount,
        lines: vatted.lines.length > 0 ? { create: vatted.lines } : undefined,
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
    if (providerId || data.amount !== undefined) {
      let lines: ReturnType<typeof calculateBillLines> = [];
      if (providerId) {
        const provider = await prisma.utilityProvider.findUniqueOrThrow({
          where: { id: providerId },
          include: { components: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
        });
        lines = calculateBillLines(provider.components, consumption ?? 0);
        amount = sumLines(lines);
      }
      const vatPayer = existing.propertyId ? await resolvePropertyVatPayer(existing.propertyId) : false;
      const vatted = applyVat(lines, amount, vatPayer);
      amount = vatted.amount;
      await prisma.utilityBillLine.deleteMany({ where: { billId: req.params.id } });
      if (vatted.lines.length > 0) {
        await prisma.utilityBillLine.createMany({
          data: vatted.lines.map((line) => ({ ...line, billId: req.params.id })),
        });
      }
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

// Generates the invoice as a Word document: the chosen (or default, or
// built-in) template text, followed by a frozen table of the actual charge
// lines so the document stays correct even if the provider's rates change later.
router.get(
  "/:id/invoice.docx",
  asyncHandler(async (req, res) => {
    const { templateId } = req.query as Record<string, string | undefined>;

    const [bill, settings] = await Promise.all([
      prisma.utilityBill.findUniqueOrThrow({ where: { id: req.params.id }, include: BILL_INCLUDE }),
      getSettings(),
    ]);

    const template = templateId
      ? await prisma.documentTemplate.findUniqueOrThrow({ where: { id: templateId } })
      : await prisma.documentTemplate.findFirst({ where: { type: "UTILITY_INVOICE", isDefault: true } });

    const unitLabel = bill.provider?.unitLabel ?? "";
    const targetLabel = bill.property
      ? `${bill.property.unitNumber ? `#${bill.property.unitNumber} ` : ""}${bill.property.title}, ${bill.property.address}`
      : bill.building
      ? `${bill.building.name}, ${bill.building.address} (shared building bill)`
      : "";

    const placeholders: Record<string, string> = {
      today: formatDocDate(new Date()),
      companyName: settings.companyName,
      companyEmail: settings.companyEmail,
      companyPhone: settings.companyPhone,
      targetLabel,
      providerName: bill.provider?.name ?? "N/A",
      billType: bill.type,
      period: bill.period,
      dueDate: formatDocDate(bill.dueDate),
      previousReading: bill.previousReading != null ? String(bill.previousReading) : "N/A",
      currentReading: bill.currentReading != null ? String(bill.currentReading) : "N/A",
      consumption: bill.consumption != null ? String(bill.consumption) : "N/A",
      unitLabel,
      amount: formatMoney(bill.amount, settings.currency),
      status: bill.status,
    };

    const body = renderTemplate(template?.content ?? DEFAULT_UTILITY_INVOICE_TEMPLATE, placeholders);

    const rows = bill.lines.map((line) => [
      line.name,
      (LINE_DETAIL[line.calcType] ?? (() => ""))(line.rate, line.quantity, unitLabel),
      formatMoney(line.amount, settings.currency),
    ]);

    const buffer = await renderInvoiceDocx(
      "Utility Invoice",
      body,
      ["Item", "Detail", "Amount"],
      rows,
      "Total Due",
      formatMoney(bill.amount, settings.currency)
    );

    const filename = `invoice-${bill.period}-${bill.id}.docx`.replace(/[^a-zA-Z0-9.-]/g, "_");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  })
);

export default router;
