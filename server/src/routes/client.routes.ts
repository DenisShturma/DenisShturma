import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const ENTITY_TYPES = ["TOV", "FOP_GROUP_2", "FOP_GROUP_3", "INDIVIDUAL"] as const;

const clientSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  type: z.enum(["BUYER", "SELLER", "RENTER", "LANDLORD"]).optional(),
  status: z.enum(["LEAD", "ACTIVE", "CLOSED", "LOST"]).optional(),
  budgetMin: z.number().nonnegative().optional().nullable(),
  budgetMax: z.number().nonnegative().optional().nullable(),
  notes: z.string().optional(),
  source: z.string().optional(),
  agentId: z.string().optional(),
  entityType: z.enum(ENTITY_TYPES).optional(),
  taxId: z.string().optional().nullable(),
  vatPayer: z.boolean().optional(),
  vatNumber: z.string().optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search, status, type, agentId } = req.query as Record<string, string | undefined>;

    const clients = await prisma.client.findMany({
      where: {
        AND: [
          search
            ? {
                OR: [
                  { name: { contains: search } },
                  { email: { contains: search } },
                  { phone: { contains: search } },
                ],
              }
            : {},
          status ? { status: status as any } : {},
          type ? { type: type as any } : {},
          agentId ? { agentId } : {},
        ],
      },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        _count: { select: { deals: true, tasks: true, leases: true } },
        // Enough lease detail to show a tenant's unit count and combined rent
        // straight in the list, without a per-row follow-up request.
        leases: {
          where: { status: "ACTIVE" },
          select: { id: true, rentAmount: true, property: { select: { id: true, referenceCode: true, title: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(clients);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const client = await prisma.client.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        deals: { include: { property: true } },
        tasks: { orderBy: { dueDate: "asc" } },
        activities: { orderBy: { createdAt: "desc" } },
        ownedProperties: true,
      },
    });
    res.json(client);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = clientSchema.parse(req.body);
    const client = await prisma.client.create({
      data: {
        ...data,
        email: data.email || null,
        agentId: data.agentId || req.user!.userId,
      },
    });
    res.status(201).json(client);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = clientSchema.partial().parse(req.body);
    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: { ...data, email: data.email === "" ? null : data.email },
    });
    res.json(client);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.client.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

/**
 * Everything one client currently rents, rolled up.
 *
 * Tenants routinely hold several leases at once, so this returns the whole
 * set with per-lease payment progress plus portfolio-level totals: combined
 * monthly rent, lifetime paid, what is still outstanding, and the utility
 * bills attached to the units they occupy.
 */
router.get(
  "/:id/portfolio",
  asyncHandler(async (req, res) => {
    const client = await prisma.client.findUniqueOrThrow({
      where: { id: req.params.id },
      select: { id: true, name: true, email: true, phone: true, type: true, status: true },
    });

    const leases = await prisma.lease.findMany({
      where: { tenantId: req.params.id },
      include: {
        property: {
          select: {
            id: true,
            referenceCode: true,
            title: true,
            address: true,
            city: true,
            type: true,
            latitude: true,
            longitude: true,
          },
        },
        payments: { orderBy: { dueDate: "asc" } },
      },
      orderBy: { startDate: "desc" },
    });

    const propertyIds = leases.map((lease) => lease.propertyId);
    const utilityBills = propertyIds.length
      ? await prisma.utilityBill.findMany({
          where: { propertyId: { in: propertyIds } },
          include: { property: { select: { id: true, title: true, referenceCode: true } } },
          orderBy: { dueDate: "desc" },
        })
      : [];

    const activeLeases = leases.filter((lease) => lease.status === "ACTIVE");
    const allPayments = leases.flatMap((lease) => lease.payments);

    const totalPaid = allPayments.filter((p) => p.status === "PAID").reduce((sum, p) => sum + p.amount, 0);
    const outstanding = allPayments
      .filter((p) => p.status !== "PAID")
      .reduce((sum, p) => sum + p.amount, 0);
    const overduePayments = allPayments.filter((p) => p.status === "OVERDUE" || (p.status !== "PAID" && p.dueDate < new Date()));
    const utilityOutstanding = utilityBills
      .filter((bill) => bill.status !== "PAID")
      .reduce((sum, bill) => sum + bill.amount, 0);

    // Per-lease progress so the UI can show a collection bar per unit.
    const leaseSummaries = leases.map((lease) => {
      const paid = lease.payments.filter((p) => p.status === "PAID");
      const due = lease.payments.filter((p) => p.status !== "PAID");
      return {
        ...lease,
        paidCount: paid.length,
        totalCount: lease.payments.length,
        paidAmount: paid.reduce((sum, p) => sum + p.amount, 0),
        outstandingAmount: due.reduce((sum, p) => sum + p.amount, 0),
      };
    });

    res.json({
      client,
      leases: leaseSummaries,
      utilityBills,
      totals: {
        propertyCount: new Set(propertyIds).size,
        activeLeaseCount: activeLeases.length,
        totalLeaseCount: leases.length,
        monthlyRent: activeLeases.reduce((sum, lease) => sum + lease.rentAmount, 0),
        totalPaid,
        outstanding,
        overdueCount: overduePayments.length,
        overdueAmount: overduePayments.reduce((sum, p) => sum + p.amount, 0),
        utilityOutstanding,
        depositsHeld: activeLeases.reduce((sum, lease) => sum + (lease.depositAmount ?? 0), 0),
      },
    });
  })
);

router.post(
  "/:id/activities",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      type: z.enum(["CALL", "EMAIL", "MEETING", "SHOWING", "NOTE"]).default("NOTE"),
      content: z.string().min(1),
    });
    const data = schema.parse(req.body);
    const activity = await prisma.activity.create({
      data: { ...data, clientId: req.params.id, agentId: req.user!.userId },
    });
    res.status(201).json(activity);
  })
);

export default router;
