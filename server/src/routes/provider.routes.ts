import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { calculateBillLines, sumLines } from "../lib/tariff";

const router = Router();
router.use(requireAuth);

const UTILITY_TYPES = ["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"] as const;
const CALC_TYPES = ["PER_UNIT", "FIXED", "PERCENT"] as const;

const providerSchema = z.object({
  name: z.string().min(1),
  type: z.enum(UTILITY_TYPES).optional(),
  accountNumber: z.string().optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  contactEmail: z.string().email().optional().or(z.literal("")).nullable(),
  website: z.string().optional().nullable(),
  unitLabel: z.string().optional(),
  active: z.boolean().optional(),
  notes: z.string().optional().nullable(),
});

const componentSchema = z.object({
  name: z.string().min(1),
  nameRu: z.string().optional().nullable(),
  calcType: z.enum(CALC_TYPES),
  rate: z.number(),
  sortOrder: z.number().int().optional(),
  active: z.boolean().optional(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { type, active } = req.query as Record<string, string | undefined>;
    const providers = await prisma.utilityProvider.findMany({
      where: {
        AND: [type ? { type } : {}, active !== undefined ? { active: active === "true" } : {}],
      },
      include: {
        components: { orderBy: { sortOrder: "asc" } },
        _count: { select: { bills: true } },
      },
      orderBy: { name: "asc" },
    });
    res.json(providers);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const provider = await prisma.utilityProvider.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { components: { orderBy: { sortOrder: "asc" } } },
    });
    res.json(provider);
  })
);

// Preview what a given consumption would cost under this provider's tariff,
// without creating a bill. Powers the live estimate in the new-bill form.
router.get(
  "/:id/preview",
  asyncHandler(async (req, res) => {
    const consumption = Number((req.query as Record<string, string>).consumption) || 0;
    const provider = await prisma.utilityProvider.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { components: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
    });
    const lines = calculateBillLines(provider.components, consumption);
    res.json({ lines, total: sumLines(lines), unitLabel: provider.unitLabel });
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = providerSchema.parse(req.body);
    const provider = await prisma.utilityProvider.create({
      data: { ...data, contactEmail: data.contactEmail || null },
    });
    res.status(201).json(provider);
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = providerSchema.partial().parse(req.body);
    const provider = await prisma.utilityProvider.update({
      where: { id: req.params.id },
      data: { ...data, contactEmail: data.contactEmail === "" ? null : data.contactEmail },
    });
    res.json(provider);
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await prisma.utilityProvider.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

// --- Tariff components -----------------------------------------------------

router.post(
  "/:id/components",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = componentSchema.parse(req.body);
    const count = await prisma.tariffComponent.count({ where: { providerId: req.params.id } });
    const component = await prisma.tariffComponent.create({
      data: { ...data, sortOrder: data.sortOrder ?? count, providerId: req.params.id },
    });
    res.status(201).json(component);
  })
);

router.put(
  "/:id/components/:componentId",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = componentSchema.partial().parse(req.body);
    const component = await prisma.tariffComponent.update({
      where: { id: req.params.componentId },
      data,
    });
    res.json(component);
  })
);

router.delete(
  "/:id/components/:componentId",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await prisma.tariffComponent.delete({ where: { id: req.params.componentId } });
    res.status(204).send();
  })
);

export default router;
