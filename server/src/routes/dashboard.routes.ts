import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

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
        where: { status: { in: ["UNPAID", "OVERDUE"] }, dueDate: { lt: now } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.lease.findMany({
        where: { status: "ACTIVE", endDate: { gte: now, lte: in30Days } },
        include: { property: { select: { title: true } }, tenant: { select: { name: true } } },
        orderBy: { endDate: "asc" },
        take: 5,
      }),
    ]);

    const closedWon = await prisma.deal.aggregate({
      where: { stage: "CLOSED_WON" },
      _sum: { value: true, commission: true },
      _count: { _all: true },
    });

    const overduePaymentsTotal = overduePayments.reduce((sum, p) => sum + p.amount, 0);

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
    });
  })
);

export default router;
