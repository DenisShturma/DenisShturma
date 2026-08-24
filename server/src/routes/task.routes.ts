import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.string().datetime().optional().nullable(),
  completed: z.boolean().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  agentId: z.string().optional(),
  clientId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { agentId, completed, clientId, dealId } = req.query as Record<string, string | undefined>;

    const tasks = await prisma.task.findMany({
      where: {
        AND: [
          agentId ? { agentId } : {},
          completed !== undefined ? { completed: completed === "true" } : {},
          clientId ? { clientId } : {},
          dealId ? { dealId } : {},
        ],
      },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        client: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true } },
      },
      orderBy: [{ completed: "asc" }, { dueDate: "asc" }],
    });

    res.json(tasks);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = taskSchema.parse(req.body);
    const task = await prisma.task.create({
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        agentId: data.agentId || req.user!.userId,
      },
    });
    res.status(201).json(task);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = taskSchema.partial().parse(req.body);
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : data.dueDate === null ? null : undefined,
      },
    });
    res.json(task);
  })
);

router.patch(
  "/:id/toggle",
  asyncHandler(async (req, res) => {
    const existing = await prisma.task.findUniqueOrThrow({ where: { id: req.params.id } });
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: { completed: !existing.completed },
    });
    res.json(task);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.task.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
