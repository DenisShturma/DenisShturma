import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { getSettings } from "../lib/settings";

const router = Router();
router.use(requireAuth);

router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalClients,
      activeListings,
      dealsByStage,
      openTasks,
      upcomingTasks,
      recentActivities,
      pipelineValue,
      activeLeases,
      overduePayments,
      overdueUtilityBills,
      expiringLeases,
      settings,
      dueThisWeekPayments,
      dueThisWeekBills,
      awaitingRentPayments,
      awaitingUtilityBills,
      buildings,
    ] = await Promise.all([
      prisma.client.count(),
      prisma.property.count({ where: { status: "AVAILABLE" } }),
      prisma.deal.groupBy({ by: ["stage"], _count: { _all: true }, _sum: { value: true } }),
      prisma.task.count({ where: { completed: false } }),
      prisma.task.findMany({
        where: { completed: false, dueDate: { not: null } },
        orderBy: { dueDate: "asc" },
        take: 5,
        include: { client: { select: { name: true } }, deal: { select: { title: true } } },
      }),
      prisma.activity.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          agent: { select: { name: true, avatarColor: true } },
          client: { select: { name: true } },
        },
      }),
      prisma.deal.aggregate({
        where: { stage: { notIn: ["CLOSED_WON", "CLOSED_LOST"] } },
        _sum: { value: true },
      }),
      prisma.lease.aggregate({
        where: { status: "ACTIVE" },
        _sum: { rentAmount: true },
        _count: { _all: true },
      }),
      prisma.rentPayment.findMany({
        where: { status: { in: ["PENDING", "OVERDUE"] }, dueDate: { lt: now } },
        include: {
          lease: {
            select: {
              id: true,
              property: { select: { title: true } },
              tenant: { select: { name: true } },
            },
          },
        },
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
      prisma.utilityBill.aggregate({
        where: { status: { in: ["UNPAID", "OVERDUE"] }, dueDate: { lt: now }, parentBillId: null },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.lease.findMany({
        where: { status: "ACTIVE", endDate: { gte: now, lte: in30Days } },
        include: { property: { select: { title: true } }, tenant: { select: { name: true } } },
        orderBy: { endDate: "asc" },
        take: 5,
      }),
      getSettings(),
      // --- Daily-controls action queue --------------------------------
      prisma.rentPayment.count({
        where: { status: { in: ["PENDING", "OVERDUE"] }, dueDate: { gte: now, lte: in7Days } },
      }),
      prisma.utilityBill.aggregate({
        where: { status: { in: ["UNPAID", "OVERDUE"] }, dueDate: { gte: now, lte: in7Days }, parentBillId: null },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.rentPayment.findMany({
        where: { status: "AWAITING_CONFIRMATION" },
        include: {
          proofs: { select: { uploadedById: true } },
          confirmations: { select: { confirmedById: true } },
          lease: { select: { property: { select: { title: true } }, tenant: { select: { name: true } } } },
        },
      }),
      prisma.utilityBill.findMany({
        where: { status: "AWAITING_CONFIRMATION" },
        include: {
          proofs: { select: { uploadedById: true } },
          confirmations: { select: { confirmedById: true } },
          property: { select: { title: true } },
          building: { select: { name: true } },
        },
      }),
      prisma.building.findMany({
        select: {
          id: true,
          units: { select: { leases: { where: { status: "ACTIVE" }, select: { id: true } } } },
        },
      }),
    ]);

    const closedWon = await prisma.deal.aggregate({
      where: { stage: "CLOSED_WON" },
      _sum: { value: true, commission: true },
      _count: { _all: true },
    });

    const overduePaymentsTotal = overduePayments.reduce((sum, p) => sum + p.amount, 0);

    // A payment is actionable for *this* user only if they haven't already
    // signed off and (per settings) didn't upload the only proof on it —
    // mirrors the exact gate confirmPayment() enforces.
    function isActionable(userId: string, proofs: { uploadedById: string }[], confirmations: { confirmedById: string }[]) {
      if (confirmations.some((c) => c.confirmedById === userId)) return false;
      if (!settings.allowSelfConfirmation && proofs.some((p) => p.uploadedById === userId)) return false;
      return proofs.length > 0;
    }

    const myRentActions = awaitingRentPayments
      .filter((p) => isActionable(req.user!.userId, p.proofs, p.confirmations))
      .map((p) => ({
        kind: "rent" as const,
        id: p.id,
        leaseId: p.leaseId,
        label: `${p.lease.property.title} · ${p.lease.tenant.name}`,
        amount: p.amount,
      }));

    const myUtilityActions = awaitingUtilityBills
      .filter((b) => isActionable(req.user!.userId, b.proofs, b.confirmations))
      .map((b) => ({
        kind: "utility" as const,
        id: b.id,
        label: b.building ? `${b.building.name} share` : b.property?.title ?? "",
        amount: b.amount,
      }));

    const totalUnits = buildings.reduce((sum, b) => sum + b.units.length, 0);
    const occupiedUnits = buildings.reduce((sum, b) => sum + b.units.filter((u) => u.leases.length > 0).length, 0);

    res.json({
      totalClients,
      activeListings,
      openTasks,
      pipelineValue: pipelineValue._sum.value ?? 0,
      closedWonCount: closedWon._count._all,
      closedWonValue: closedWon._sum.value ?? 0,
      totalCommission: closedWon._sum.commission ?? 0,
      dealsByStage,
      upcomingTasks,
      recentActivities,
      monthlyRentRevenue: activeLeases._sum.rentAmount ?? 0,
      activeLeaseCount: activeLeases._count._all,
      overduePaymentsCount: overduePayments.length,
      overduePaymentsTotal,
      overduePayments,
      overdueUtilityCount: overdueUtilityBills._count._all,
      overdueUtilityTotal: overdueUtilityBills._sum.amount ?? 0,
      expiringLeases,
      actionQueue: {
        dueThisWeekRentCount: dueThisWeekPayments,
        dueThisWeekUtilityCount: dueThisWeekBills._count._all,
        dueThisWeekUtilityTotal: dueThisWeekBills._sum.amount ?? 0,
        myConfirmations: [...myRentActions, ...myUtilityActions].slice(0, 8),
        myConfirmationsCount: myRentActions.length + myUtilityActions.length,
      },
      buildingsOccupancy: {
        buildingCount: buildings.length,
        totalUnits,
        occupiedUnits,
        rate: totalUnits > 0 ? (occupiedUnits / totalUnits) * 100 : 0,
      },
    });
  })
);

export default router;
