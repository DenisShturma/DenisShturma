import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const months = Math.min(24, Math.max(3, Number((req.query as Record<string, string>).months) || 12));
    const since = new Date();
    since.setMonth(since.getMonth() - (months - 1));
    since.setDate(1);
    since.setHours(0, 0, 0, 0);

    const [properties, leases, payments, bills, clients] = await Promise.all([
      prisma.property.findMany({ select: { id: true, status: true, type: true, city: true, price: true } }),
      prisma.lease.findMany({ select: { id: true, status: true, rentAmount: true, endDate: true, tenantId: true } }),
      prisma.rentPayment.findMany({
        where: { dueDate: { gte: since } },
        select: { amount: true, status: true, dueDate: true, paidDate: true },
      }),
      // Exclude building-level parent bills — their totals live entirely in
      // their per-unit children, so counting both would double the spend.
      prisma.utilityBill.findMany({
        where: { dueDate: { gte: since }, NOT: { children: { some: {} } } },
        select: { amount: true, status: true, type: true, dueDate: true, providerId: true },
      }),
      prisma.client.findMany({ select: { id: true, type: true, status: true, source: true } }),
    ]);

    // --- Occupancy -----------------------------------------------------
    const rentable = properties.filter((p) => p.status !== "OFF_MARKET" && p.status !== "SOLD");
    const occupied = rentable.filter((p) => p.status === "RENTED");
    const occupancyRate = rentable.length ? (occupied.length / rentable.length) * 100 : 0;

    // --- Monthly rent billed vs collected -------------------------------
    const monthly = new Map<string, { month: string; billed: number; collected: number; outstanding: number }>();
    for (let i = 0; i < months; i++) {
      const d = new Date(since);
      d.setMonth(d.getMonth() + i);
      const key = monthKey(d);
      monthly.set(key, { month: key, billed: 0, collected: 0, outstanding: 0 });
    }
    for (const payment of payments) {
      const bucket = monthly.get(monthKey(payment.dueDate));
      if (!bucket) continue;
      bucket.billed += payment.amount;
      if (payment.status === "PAID") bucket.collected += payment.amount;
      else bucket.outstanding += payment.amount;
    }

    const totalBilled = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalCollected = payments.filter((p) => p.status === "PAID").reduce((sum, p) => sum + p.amount, 0);
    const collectionRate = totalBilled ? (totalCollected / totalBilled) * 100 : 0;

    // --- Aging of unpaid rent -------------------------------------------
    const now = new Date();
    const aging = { current: 0, days1to30: 0, days31to60: 0, days60plus: 0 };
    for (const payment of payments) {
      if (payment.status === "PAID") continue;
      const daysLate = Math.floor((now.getTime() - payment.dueDate.getTime()) / 86_400_000);
      if (daysLate <= 0) aging.current += payment.amount;
      else if (daysLate <= 30) aging.days1to30 += payment.amount;
      else if (daysLate <= 60) aging.days31to60 += payment.amount;
      else aging.days60plus += payment.amount;
    }

    // --- Utility spend by type ------------------------------------------
    const utilityByType = new Map<string, { type: string; total: number; unpaid: number; count: number }>();
    for (const bill of bills) {
      const entry = utilityByType.get(bill.type) ?? { type: bill.type, total: 0, unpaid: 0, count: 0 };
      entry.total += bill.amount;
      entry.count += 1;
      if (bill.status !== "PAID") entry.unpaid += bill.amount;
      utilityByType.set(bill.type, entry);
    }

    // --- Portfolio composition -------------------------------------------
    const byType = new Map<string, { type: string; count: number; rentTotal: number }>();
    for (const property of properties) {
      const entry = byType.get(property.type) ?? { type: property.type, count: 0, rentTotal: 0 };
      entry.count += 1;
      entry.rentTotal += property.price;
      byType.set(property.type, entry);
    }

    const byStatus = new Map<string, number>();
    for (const property of properties) {
      byStatus.set(property.status, (byStatus.get(property.status) ?? 0) + 1);
    }

    // --- Tenants holding more than one unit ------------------------------
    const leasesByTenant = new Map<string, number>();
    for (const lease of leases.filter((l) => l.status === "ACTIVE")) {
      leasesByTenant.set(lease.tenantId, (leasesByTenant.get(lease.tenantId) ?? 0) + 1);
    }
    const multiUnitTenants = [...leasesByTenant.values()].filter((count) => count > 1).length;

    // --- Lead sources -----------------------------------------------------
    const bySource = new Map<string, number>();
    for (const client of clients) {
      const key = client.source || "Unknown";
      bySource.set(key, (bySource.get(key) ?? 0) + 1);
    }

    const activeLeases = leases.filter((l) => l.status === "ACTIVE");
    const in30 = new Date(now.getTime() + 30 * 86_400_000);

    res.json({
      occupancy: {
        rate: occupancyRate,
        occupied: occupied.length,
        vacant: rentable.length - occupied.length,
        totalRentable: rentable.length,
        totalProperties: properties.length,
      },
      revenue: {
        monthly: [...monthly.values()],
        totalBilled,
        totalCollected,
        collectionRate,
        contractedMonthlyRent: activeLeases.reduce((sum, l) => sum + l.rentAmount, 0),
        averageRent: activeLeases.length
          ? activeLeases.reduce((sum, l) => sum + l.rentAmount, 0) / activeLeases.length
          : 0,
      },
      aging,
      utilityByType: [...utilityByType.values()].sort((a, b) => b.total - a.total),
      portfolio: {
        byType: [...byType.values()].sort((a, b) => b.count - a.count),
        byStatus: [...byStatus.entries()].map(([status, count]) => ({ status, count })),
      },
      tenants: {
        total: clients.length,
        activeLeases: activeLeases.length,
        multiUnitTenants,
        expiringIn30Days: activeLeases.filter((l) => l.endDate >= now && l.endDate <= in30).length,
        bySource: [...bySource.entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count),
      },
    });
  })
);

export default router;
