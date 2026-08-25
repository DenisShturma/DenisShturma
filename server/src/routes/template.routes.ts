import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const TEMPLATE_TYPES = ["LEASE_AGREEMENT", "UTILITY_INVOICE", "RENT_INVOICE", "ACT_OF_ACCEPTANCE"] as const;

const templateSchema = z.object({
  type: z.enum(TEMPLATE_TYPES),
  name: z.string().min(1),
  content: z.string().min(1),
  isDefault: z.boolean().optional(),
});

// Any authenticated user can read templates (needed to generate a lease
// agreement or invoice); only admins can author or edit the standard text.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { type } = req.query as Record<string, string | undefined>;
    const templates = await prisma.documentTemplate.findMany({
      where: type ? { type } : {},
      orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
    });
    res.json(templates);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const template = await prisma.documentTemplate.findUniqueOrThrow({ where: { id: req.params.id } });
    res.json(template);
  })
);

// Only one default template per type — clearing the others keeps that
// invariant true whenever a template is created or edited as the default.
async function clearOtherDefaults(type: string, excludeId?: string) {
  await prisma.documentTemplate.updateMany({
    where: { type, isDefault: true, id: excludeId ? { not: excludeId } : undefined },
    data: { isDefault: false },
  });
}

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = templateSchema.parse(req.body);
    const existingCount = await prisma.documentTemplate.count({ where: { type: data.type } });
    const isDefault = data.isDefault ?? existingCount === 0;

    const template = await prisma.documentTemplate.create({
      data: { ...data, isDefault },
    });
    if (isDefault) await clearOtherDefaults(data.type, template.id);

    res.status(201).json(template);
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = templateSchema.partial().parse(req.body);
    const template = await prisma.documentTemplate.update({
      where: { id: req.params.id },
      data,
    });
    if (data.isDefault) await clearOtherDefaults(template.type, template.id);
    res.json(template);
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await prisma.documentTemplate.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
