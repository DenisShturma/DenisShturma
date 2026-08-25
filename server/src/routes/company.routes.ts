import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";

const router = Router();
router.use(requireAuth);

const ENTITY_TYPES = ["TOV", "FOP_GROUP_2", "FOP_GROUP_3", "INDIVIDUAL"] as const;

const companySchema = z.object({
  name: z.string().min(1),
  legalName: z.string().min(1),
  entityType: z.enum(ENTITY_TYPES).optional(),
  taxId: z.string().optional().nullable(),
  vatPayer: z.boolean().optional(),
  vatNumber: z.string().optional().nullable(),
  legalAddress: z.string().optional().nullable(),
  bankAccount: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  director: z.string().optional().nullable(),
  active: z.boolean().optional(),
  activeFrom: z.string().datetime().optional(),
  activeTo: z.string().datetime().optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const companies = await prisma.internalCompany.findMany({
      include: { _count: { select: { properties: true, leases: true, documents: true } } },
      orderBy: [{ active: "desc" }, { activeFrom: "desc" }],
    });
    res.json(companies);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const company = await prisma.internalCompany.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { _count: { select: { properties: true, leases: true, documents: true } } },
    });
    res.json(company);
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = companySchema.parse(req.body);
    const company = await prisma.internalCompany.create({
      data: {
        ...data,
        activeFrom: data.activeFrom ? new Date(data.activeFrom) : undefined,
        activeTo: data.activeTo ? new Date(data.activeTo) : undefined,
      },
    });
    res.status(201).json(company);
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = companySchema.partial().parse(req.body);
    const company = await prisma.internalCompany.update({
      where: { id: req.params.id },
      data: {
        ...data,
        activeFrom: data.activeFrom ? new Date(data.activeFrom) : undefined,
        activeTo: data.activeTo === null ? null : data.activeTo ? new Date(data.activeTo) : undefined,
      },
    });
    res.json(company);
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    try {
      await prisma.internalCompany.delete({ where: { id: req.params.id } });
    } catch (err: any) {
      if (err?.code === "P2003") {
        throw new ApiError(
          409,
          "This entity still owns properties, leases, or documents. Deactivate it (set an end date) instead of deleting it."
        );
      }
      throw err;
    }
    res.status(204).send();
  })
);

export default router;
