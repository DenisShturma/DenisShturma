import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

const billSchema = z.object({
  type: z.enum(["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"]).optional(),
  period: z.string().min(1),
  amount: z.number().positive(),
  dueDate: z.string().datetime(),
  status: z.enum(["UNPAID", "PAID", "OVERDUE"]).optional(),
  notes: z.string().optional(),
  propertyId: z.string(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { propertyId, status, type, period } = req.query as Record<string, string | undefined>;

    const bills = await prisma.utilityBill.findMany({
      where: {
        AND: [
          propertyId ? { propertyId } : {},
          status ? { status } : {},
          type ? { type } : {},
          period ? { period } : {},
        ],
      },
      include: {
        property: { select: { id: true, title: true, address: true, referenceCode: true } },
      },
      orderBy: { dueDate: "desc" },
    });

    res.json(bills);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = billSchema.parse(req.body);
    const bill = await prisma.utilityBill.create({
      data: { ...data, dueDate: new Date(data.dueDate) },
    });
    res.status(201).json(bill);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = billSchema.partial().parse(req.body);
    const bill = await prisma.utilityBill.update({
      where: { id: req.params.id },
      data: { ...data, dueDate: data.dueDate ? new Date(data.dueDate) : undefined },
    });
    res.json(bill);
  })
);

router.patch(
  "/:id/pay",
  asyncHandler(async (req, res) => {
    const bill = await prisma.utilityBill.update({
      where: { id: req.params.id },
      data: { status: "PAID", paidDate: new Date() },
    });
    res.json(bill);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.utilityBill.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
