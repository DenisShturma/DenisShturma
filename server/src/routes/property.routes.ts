import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const propertySchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  price: z.number().nonnegative(),
  type: z.enum(["HOUSE", "APARTMENT", "CONDO", "TOWNHOUSE", "LAND", "COMMERCIAL"]).optional(),
  listingType: z.enum(["SALE", "RENT"]).optional(),
  status: z.enum(["AVAILABLE", "PENDING", "SOLD", "RENTED", "OFF_MARKET"]).optional(),
  bedrooms: z.number().int().nonnegative().optional().nullable(),
  bathrooms: z.number().nonnegative().optional().nullable(),
  areaSqft: z.number().nonnegative().optional().nullable(),
  yearBuilt: z.number().int().optional().nullable(),
  images: z.array(z.string()).optional(),
  featured: z.boolean().optional(),
  agentId: z.string().optional(),
  ownerId: z.string().optional().nullable(),
});

function serialize(property: any) {
  return { ...property, images: property.images ? JSON.parse(property.images) : [] };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search, status, type, listingType, minPrice, maxPrice, agentId } = req.query as Record<
      string,
      string | undefined
    >;

    const properties = await prisma.property.findMany({
      where: {
        AND: [
          search
            ? {
                OR: [
                  { title: { contains: search } },
                  { address: { contains: search } },
                  { city: { contains: search } },
                ],
              }
            : {},
          status ? { status: status as any } : {},
          type ? { type: type as any } : {},
          listingType ? { listingType: listingType as any } : {},
          agentId ? { agentId } : {},
          minPrice ? { price: { gte: Number(minPrice) } } : {},
          maxPrice ? { price: { lte: Number(maxPrice) } } : {},
        ],
      },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        owner: { select: { id: true, name: true } },
        _count: { select: { deals: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(properties.map(serialize));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const property = await prisma.property.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        agent: { select: { id: true, name: true, avatarColor: true } },
        owner: { select: { id: true, name: true } },
        deals: { include: { client: true } },
      },
    });
    res.json(serialize(property));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = propertySchema.parse(req.body);
    const property = await prisma.property.create({
      data: {
        ...data,
        images: data.images ? JSON.stringify(data.images) : null,
        agentId: data.agentId || req.user!.userId,
      },
    });
    res.status(201).json(serialize(property));
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = propertySchema.partial().parse(req.body);
    const property = await prisma.property.update({
      where: { id: req.params.id },
      data: {
        ...data,
        images: data.images ? JSON.stringify(data.images) : undefined,
      },
    });
    res.json(serialize(property));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.property.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
