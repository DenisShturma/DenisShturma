import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";
import { confirmPayment, rejectPayment } from "../lib/paymentConfirmation";
import { getSettings } from "../lib/settings";
import {
  DEFAULT_ACT_OF_ACCEPTANCE_TEMPLATE,
  DEFAULT_LEASE_AGREEMENT_TEMPLATE,
  DEFAULT_RENT_INVOICE_TEMPLATE,
  renderTemplate,
} from "../lib/docTemplate";
import { renderInvoiceDocx, renderTextDocx } from "../lib/docxGenerator";
import { getDefaultCompanyId } from "../lib/company";
import { computeDurationMonths, NOTARIZATION_THRESHOLD_MONTHS } from "../lib/leaseDuration";
import { ensureInvoiceFrozen } from "../lib/rentInvoice";

const router = Router();
router.use(requireAuth);

const leaseSchema = z.object({
  code: z.string().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  rentAmount: z.number().positive(),
  currency: z.enum(["USD", "EUR", "UAH"]).optional(),
  depositAmount: z.number().nonnegative().optional().nullable(),
  paymentDay: z.number().int().min(1).max(28).optional(),
  frequency: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]).optional(),
  status: z.enum(["PENDING", "ACTIVE", "EXPIRED", "TERMINATED"]).optional(),
  terms: z.string().optional(),
  agentId: z.string().optional(),
  propertyId: z.string(),
  tenantId: z.string(),
  companyId: z.string().optional(),
});

/** Adds derived (never persisted) duration/notarization fields to a lease payload. */
function withDurationFlags<T extends { startDate: Date; endDate: Date }>(lease: T) {
  const durationMonths = computeDurationMonths(lease.startDate, lease.endDate);
  return { ...lease, durationMonths, notarizationRequired: durationMonths >= NOTARIZATION_THRESHOLD_MONTHS };
}

const MONTHS_PER_PERIOD: Record<string, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };
const FREQUENCY_LABEL: Record<string, string> = { MONTHLY: "Monthly", QUARTERLY: "Quarterly", YEARLY: "Yearly" };

function formatMoney(amount: number, currency: string) {
  return `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatDocDate(d: Date) {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

const ENTITY_TYPE_LABEL: Record<string, string> = {
  TOV: "ТОВ",
  FOP_GROUP_2: "ФОП (2 група)",
  FOP_GROUP_3: "ФОП (3 група)",
  INDIVIDUAL: "Фіз. особа",
};

/** The two parties' full legal/tax identity, shared by every generated document. */
function buildPartyPlaceholders(
  company: { legalName: string; entityType: string; taxId: string | null; vatNumber: string | null; legalAddress: string | null; bankAccount: string | null; bankName: string | null; director: string | null },
  tenant: { name: string; entityType: string; taxId: string | null; vatNumber: string | null }
): Record<string, string> {
  return {
    companyLegalName: company.legalName,
    companyEntityType: ENTITY_TYPE_LABEL[company.entityType] ?? company.entityType,
    companyTaxId: company.taxId ?? "N/A",
    companyVatNumber: company.vatNumber ?? "N/A",
    companyLegalAddress: company.legalAddress ?? "",
    companyBankAccount: company.bankAccount ?? "",
    companyBankName: company.bankName ?? "",
    companyDirector: company.director ?? "",
    tenantLegalName: tenant.name,
    tenantEntityType: ENTITY_TYPE_LABEL[tenant.entityType] ?? tenant.entityType,
    tenantTaxId: tenant.taxId ?? "N/A",
    tenantVatNumber: tenant.vatNumber ?? "N/A",
  };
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
    const { status, propertyId, tenantId, companyId } = req.query as Record<string, string | undefined>;

    const leases = await prisma.lease.findMany({
      where: {
        AND: [
          status ? { status } : {},
          propertyId ? { propertyId } : {},
          tenantId ? { tenantId } : {},
          companyId ? { companyId } : {},
        ],
      },
      include: {
        property: { select: { id: true, title: true, address: true, referenceCode: true } },
        tenant: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true, avatarColor: true } },
        company: { select: { id: true, name: true } },
        _count: { select: { payments: true, documents: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(leases.map(withDurationFlags));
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
          company: true,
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
    res.json({ ...withDurationFlags(lease), confirmationsRequired: settings.paymentConfirmationsRequired });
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

    // Default to the property's own landlord entity — that's the one whose
    // name actually belongs on this contract — falling back to whichever
    // company is currently active if the caller picked neither.
    const property = await prisma.property.findUniqueOrThrow({
      where: { id: data.propertyId },
      select: { companyId: true },
    });
    const companyId = data.companyId || property.companyId || (await getDefaultCompanyId());
    if (!companyId) {
      throw new ApiError(409, "No active internal company exists yet — add one under Companies first.");
    }

    const lease = await prisma.lease.create({
      data: {
        code: data.code,
        startDate,
        endDate,
        rentAmount: data.rentAmount,
        currency: data.currency ?? "USD",
        depositAmount: data.depositAmount,
        paymentDay,
        frequency,
        status: data.status ?? "ACTIVE",
        terms: data.terms,
        propertyId: data.propertyId,
        tenantId: data.tenantId,
        agentId: data.agentId || req.user!.userId,
        companyId,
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

    res.status(201).json(withDurationFlags(full));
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
    res.json(withDurationFlags(lease));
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
        include: { property: true, tenant: true, company: true },
      }),
      getSettings(),
    ]);

    const template = templateId
      ? await prisma.documentTemplate.findUniqueOrThrow({ where: { id: templateId } })
      : await prisma.documentTemplate.findFirst({ where: { type: "LEASE_AGREEMENT", isDefault: true } });

    const durationMonths = computeDurationMonths(lease.startDate, lease.endDate);

    const placeholders: Record<string, string> = {
      today: formatDocDate(new Date()),
      companyName: settings.companyName,
      companyEmail: settings.companyEmail,
      companyPhone: settings.companyPhone,
      ...buildPartyPlaceholders(lease.company, lease.tenant),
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
      durationMonths: String(durationMonths),
      notarizationNotice:
        durationMonths >= NOTARIZATION_THRESHOLD_MONTHS
          ? "NOTICE: a term of 3 years or more requires notarization and state registration under Ukrainian law."
          : "",
      rentAmount: formatMoney(lease.rentAmount, lease.currency),
      currency: lease.currency,
      depositAmount: lease.depositAmount != null ? formatMoney(lease.depositAmount, lease.currency) : "N/A",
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

/** VAT breakdown shared by the rent invoice and act of acceptance: 20% on the base rent, only when the issuing company is a VAT payer. */
function computeVat(baseAmount: number, baseUah: number, vatPayer: boolean, currency: string) {
  if (!vatPayer) {
    return { vatAmount: 0, vatUah: 0, totalAmount: baseAmount, totalUah: baseUah, note: "Not a VAT payer — ПДВ не нараховується (no VAT charged)." };
  }
  const vatAmount = Math.round(baseAmount * 0.2 * 100) / 100;
  const vatUah = Math.round(baseUah * 0.2 * 100) / 100;
  return {
    vatAmount,
    vatUah,
    totalAmount: baseAmount + vatAmount,
    totalUah: baseUah + vatUah,
    note: `Including VAT (ПДВ) 20%: ${formatMoney(vatAmount, currency)} (${formatMoney(vatUah, "UAH")}).`,
  };
}

// Generates the rent invoice for one installment as a Word document. The
// first time this (or the act, below) runs for a given payment, the UAH
// conversion is fetched from the NBU at today's rate and permanently frozen
// on the RentPayment row; every later call — and the act — reuses those
// exact frozen numbers instead of recomputing them.
router.get(
  "/:leaseId/payments/:paymentId/invoice.docx",
  asyncHandler(async (req, res) => {
    const { templateId } = req.query as Record<string, string | undefined>;

    const frozen = await ensureInvoiceFrozen(req.params.paymentId);
    const lease = await prisma.lease.findUniqueOrThrow({
      where: { id: req.params.leaseId },
      include: { property: true, tenant: true, company: true },
    });

    const template = templateId
      ? await prisma.documentTemplate.findUniqueOrThrow({ where: { id: templateId } })
      : await prisma.documentTemplate.findFirst({ where: { type: "RENT_INVOICE", isDefault: true } });

    const vat = computeVat(frozen.amount, frozen.uahAmount!, lease.company.vatPayer, lease.currency);

    const placeholders: Record<string, string> = {
      today: formatDocDate(new Date()),
      invoiceNumber: frozen.invoiceNumber ?? frozen.id,
      ...buildPartyPlaceholders(lease.company, lease.tenant),
      tenantName: lease.tenant.name,
      propertyTitle: lease.property.title,
      propertyAddress: lease.property.address,
      period: frozen.periodLabel ?? "",
      dueDate: formatDocDate(frozen.dueDate),
      amount: formatMoney(frozen.amount, lease.currency),
      currency: lease.currency,
      exchangeRate: frozen.exchangeRate!.toFixed(4),
      exchangeRateDate: formatDocDate(frozen.invoiceIssuedAt ?? new Date()),
      uahAmount: formatMoney(frozen.uahAmount!, "UAH"),
      vatNote: vat.note,
    };

    const body = renderTemplate(template?.content ?? DEFAULT_RENT_INVOICE_TEMPLATE, placeholders);
    const rows = [["Rent — " + (frozen.periodLabel ?? ""), formatMoney(frozen.amount, lease.currency), formatMoney(frozen.uahAmount!, "UAH")]];
    if (lease.company.vatPayer) {
      rows.push(["VAT (ПДВ) 20%", formatMoney(vat.vatAmount, lease.currency), formatMoney(vat.vatUah, "UAH")]);
    }
    const buffer = await renderInvoiceDocx(
      "Rent Invoice",
      body,
      ["Item", `Amount (${lease.currency})`, "Amount (UAH, frozen)"],
      rows,
      "Total Due",
      `${formatMoney(vat.totalAmount, lease.currency)} / ${formatMoney(vat.totalUah, "UAH")}`
    );

    const filename = `invoice-${frozen.invoiceNumber}.docx`.replace(/[^a-zA-Z0-9.-]/g, "_");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  })
);

// Generates the "Act of Acceptance" (Акт наданих послуг) for one rent
// installment — the standard Ukrainian confirmation, alongside the invoice,
// that the service (use of the premises) was rendered and accepted for the
// period. Uses the same frozen UAH conversion as the invoice.
router.get(
  "/:leaseId/payments/:paymentId/act.docx",
  asyncHandler(async (req, res) => {
    const { templateId } = req.query as Record<string, string | undefined>;

    const frozen = await ensureInvoiceFrozen(req.params.paymentId);
    const lease = await prisma.lease.findUniqueOrThrow({
      where: { id: req.params.leaseId },
      include: { property: true, tenant: true, company: true },
    });

    const template = templateId
      ? await prisma.documentTemplate.findUniqueOrThrow({ where: { id: templateId } })
      : await prisma.documentTemplate.findFirst({ where: { type: "ACT_OF_ACCEPTANCE", isDefault: true } });

    const vat = computeVat(frozen.amount, frozen.uahAmount!, lease.company.vatPayer, lease.currency);

    const placeholders: Record<string, string> = {
      today: formatDocDate(new Date()),
      actNumber: `ACT-${(frozen.invoiceNumber ?? frozen.id).replace(/^INV-/, "")}`,
      ...buildPartyPlaceholders(lease.company, lease.tenant),
      tenantName: lease.tenant.name,
      propertyTitle: lease.property.title,
      propertyAddress: lease.property.address,
      period: frozen.periodLabel ?? "",
      amount: formatMoney(vat.totalAmount, lease.currency),
      currency: lease.currency,
      uahAmount: formatMoney(vat.totalUah, "UAH"),
      vatNote: vat.note,
    };

    const body = renderTemplate(template?.content ?? DEFAULT_ACT_OF_ACCEPTANCE_TEMPLATE, placeholders);
    const buffer = await renderTextDocx("Act of Acceptance", body);

    const filename = `act-${placeholders.actNumber}.docx`.replace(/[^a-zA-Z0-9.-]/g, "_");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  })
);

export default router;
