import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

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
        _count: { select: { deals: true, tasks: true } },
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
