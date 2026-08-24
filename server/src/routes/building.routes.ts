import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const buildingSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  city: z.string().min(1),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  totalAreaSqm: z.number().positive().optional().nullable(),
  description: z.string().optional().nullable(),
  yearBuilt: z.number().int().optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const buildings = await prisma.building.findMany({
      include: {
        units: {
          select: {
            id: true,
            referenceCode: true,
            title: true,
            unitNumber: true,
            type: true,
            status: true,
            areaSqm: true,
            price: true,
            leases: {
              where: { status: "ACTIVE" },
              select: { id: true, rentAmount: true, tenant: { select: { id: true, name: true } } },
            },
          },
          orderBy: { unitNumber: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });

    // Roll up occupancy and rent per building so the list reads at a glance.
    const summarized = buildings.map((building) => {
      const occupied = building.units.filter((u) => u.leases.length > 0);
      return {
        ...building,
        unitCount: building.units.length,
        occupiedCount: occupied.length,
        monthlyRent: occupied.reduce(
          (sum, u) => sum + u.leases.reduce((s, l) => s + l.rentAmount, 0),
          0
        ),
        leasedAreaSqm: occupied.reduce((sum, u) => sum + (u.areaSqm ?? 0), 0),
      };
    });

    res.json(summarized);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const building = await prisma.building.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        units: {
          include: {
            leases: {
              where: { status: "ACTIVE" },
              include: { tenant: { select: { id: true, name: true } } },
            },
          },
          orderBy: { unitNumber: "asc" },
        },
        utilityBills: {
          where: { parentBillId: null },
          include: {
            provider: { select: { id: true, name: true, unitLabel: true } },
            children: {
              include: { property: { select: { id: true, title: true, unitNumber: true, referenceCode: true } } },
            },
          },
          orderBy: { dueDate: "desc" },
          take: 12,
        },
      },
    });

    // Same rollup the list endpoint computes, so the detail page's summary
    // tiles (monthly rent, leased area, occupancy) aren't left blank.
    const occupied = building.units.filter((u) => u.leases.length > 0);
    res.json({
      ...building,
      unitCount: building.units.length,
      occupiedCount: occupied.length,
      monthlyRent: occupied.reduce((sum, u) => sum + u.leases.reduce((s, l) => s + l.rentAmount, 0), 0),
      leasedAreaSqm: occupied.reduce((sum, u) => sum + (u.areaSqm ?? 0), 0),
    });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = buildingSchema.parse(req.body);
    const building = await prisma.building.create({ data });
    res.status(201).json(building);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = buildingSchema.partial().parse(req.body);
    const building = await prisma.building.update({ where: { id: req.params.id }, data });
    res.json(building);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    // Detach units instead of orphaning them behind a failed FK delete.
    await prisma.property.updateMany({ where: { buildingId: req.params.id }, data: { buildingId: null } });
    await prisma.building.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
