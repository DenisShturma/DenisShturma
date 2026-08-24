import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [totalClients, activeListings, dealsByStage, openTasks, upcomingTasks, recentActivities, pipelineValue] =
      await Promise.all([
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
      ]);

    const closedWon = await prisma.deal.aggregate({
      where: { stage: "CLOSED_WON" },
      _sum: { value: true, commission: true },
      _count: { _all: true },
    });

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
    });
  })
);

export default router;
