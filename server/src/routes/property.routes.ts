import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";
import { getDefaultCompanyId } from "../lib/company";

const router = Router();
router.use(requireAuth);

const PROPERTY_TYPES = [
  "OFFICE",
  "SHOP",
  "RESTAURANT",
  "CAFE",
  "WAREHOUSE",
  "SALON",
  "MEDICAL",
  "GYM",
  "KIOSK",
  "OTHER",
] as const;

const propertySchema = z.object({
  referenceCode: z.string().optional().nullable(),
  title: z.string().min(1),
  description: z.string().optional(),
  address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  price: z.number().nonnegative(),
  type: z.enum(PROPERTY_TYPES).optional(),
  listingType: z.enum(["SALE", "RENT"]).optional(),
  status: z.enum(["AVAILABLE", "PENDING", "SOLD", "RENTED", "OFF_MARKET"]).optional(),
  areaSqm: z.number().nonnegative().optional().nullable(),
  yearBuilt: z.number().int().optional().nullable(),
  images: z.array(z.string()).optional(),
  featured: z.boolean().optional(),
  agentId: z.string().optional(),
  ownerId: z.string().optional().nullable(),
  buildingId: z.string().optional().nullable(),
  unitNumber: z.string().optional().nullable(),
  companyId: z.string().optional(),
});

function serialize(property: any) {
  return { ...property, images: property.images ? JSON.parse(property.images) : [] };
}

function buildWhere(query: Record<string, string | undefined>) {
  const { search, status, type, listingType, minPrice, maxPrice, agentId, buildingId, unassigned, companyId } = query;
  return {
    AND: [
      search
        ? {
            OR: [
              { title: { contains: search } },
              { address: { contains: search } },
              { city: { contains: search } },
              { referenceCode: { contains: search } },
            ],
          }
        : {},
      status ? { status: status as any } : {},
      type ? { type: type as any } : {},
      listingType ? { listingType: listingType as any } : {},
      agentId ? { agentId } : {},
      buildingId ? { buildingId } : {},
      unassigned === "true" ? { buildingId: null } : {},
      companyId ? { companyId } : {},
      minPrice ? { price: { gte: Number(minPrice) } } : {},
      maxPrice ? { price: { lte: Number(maxPrice) } } : {},
    ],
  };
}

// Lightweight, unpaginated feed for the interactive map — only the fields needed to plot a pin.
router.get(
  "/map",
  asyncHandler(async (req, res) => {
    const where = buildWhere(req.query as Record<string, string | undefined>);
    const properties = await prisma.property.findMany({
      where,
      select: {
        id: true,
        referenceCode: true,
        title: true,
        address: true,
        city: true,
        latitude: true,
        longitude: true,
        status: true,
        listingType: true,
        price: true,
        building: { select: { id: true, name: true } },
      },
    });
    res.json(properties.filter((p) => p.latitude != null && p.longitude != null));
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = req.query as Record<string, string | undefined>;
    const where = buildWhere(query);
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));

    const [total, properties] = await Promise.all([
      prisma.property.count({ where }),
      prisma.property.findMany({
        where,
        include: {
          agent: { select: { id: true, name: true, avatarColor: true } },
          owner: { select: { id: true, name: true } },
          building: { select: { id: true, name: true } },
          company: { select: { id: true, name: true, vatPayer: true } },
          _count: { select: { deals: true, leases: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      data: properties.map(serialize),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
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
        company: true,
        building: {
          select: {
            id: true,
            name: true,
            address: true,
            totalAreaSqm: true,
            units: { select: { id: true, unitNumber: true, title: true } },
          },
        },
        deals: { include: { client: true } },
        leases: {
          include: { tenant: { select: { id: true, name: true } } },
          orderBy: { startDate: "desc" },
        },
        utilityBills: { where: { parentBillId: null }, orderBy: { dueDate: "desc" } },
        documents: {
          select: { id: true, title: true, category: true, fileName: true, size: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    res.json(serialize(property));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = propertySchema.parse(req.body);
    const companyId = data.companyId || (await getDefaultCompanyId());
    if (!companyId) {
      throw new ApiError(409, "No active internal company exists yet — add one under Companies first.");
    }
    const property = await prisma.property.create({
      data: {
        ...data,
        companyId,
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
