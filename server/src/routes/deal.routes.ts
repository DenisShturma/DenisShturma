import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const dealSchema = z.object({
  title: z.string().min(1),
  stage: z.enum(["NEW", "CONTACTED", "NEGOTIATION", "UNDER_CONTRACT", "CLOSED_WON", "CLOSED_LOST"]).optional(),
  value: z.number().nonnegative(),
  commission: z.number().nonnegative().optional().nullable(),
  closeDate: z.string().datetime().optional().nullable(),
  notes: z.string().optional(),
  agentId: z.string().optional(),
  clientId: z.string(),
  propertyId: z.string().optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { stage, agentId, clientId } = req.query as Record<string, string | undefined>;

    const deals = await prisma.deal.findMany({
      where: {
        AND: [stage ? { stage: stage as any } : {}, agentId ? { agentId } : {}, clientId ? { clientId } : {}],
      },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        client: { select: { id: true, name: true } },
        property: { select: { id: true, title: true, address: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(deals);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const deal = await prisma.deal.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        client: true,
        property: true,
        tasks: { orderBy: { dueDate: "asc" } },
        activities: { orderBy: { createdAt: "desc" } },
      },
    });
    res.json(deal);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = dealSchema.parse(req.body);
    const deal = await prisma.deal.create({
      data: {
        ...data,
        closeDate: data.closeDate ? new Date(data.closeDate) : null,
        agentId: data.agentId || req.user!.userId,
      },
    });
    res.status(201).json(deal);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = dealSchema.partial().parse(req.body);
    const deal = await prisma.deal.update({
      where: { id: req.params.id },
      data: {
        ...data,
        closeDate: data.closeDate ? new Date(data.closeDate) : data.closeDate === null ? null : undefined,
      },
    });
    res.json(deal);
  })
);

// Dedicated endpoint for drag-and-drop pipeline stage changes.
router.patch(
  "/:id/stage",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      stage: z.enum(["NEW", "CONTACTED", "NEGOTIATION", "UNDER_CONTRACT", "CLOSED_WON", "CLOSED_LOST"]),
    });
    const { stage } = schema.parse(req.body);
    const deal = await prisma.deal.update({ where: { id: req.params.id }, data: { stage } });
    res.json(deal);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.deal.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
