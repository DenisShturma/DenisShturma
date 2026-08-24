import { Response, Router } from "express";
import ExcelJS, { Worksheet } from "exceljs";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";

const router = Router();
router.use(requireAuth);

function styleHeader(sheet: Worksheet) {
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FF1E293B" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
  header.alignment = { vertical: "middle" };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: sheet.columns?.length ?? 1 },
  };
}

async function sendWorkbook(res: Response, workbook: ExcelJS.Workbook, filenameBase: string) {
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}-${date}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
}

function fmtDate(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "";
}

router.get(
  "/xlsx/properties",
  asyncHandler(async (req, res) => {
    const { search, status, type, listingType, buildingId } = req.query as Record<string, string | undefined>;
    const properties = await prisma.property.findMany({
      where: {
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
          status ? { status } : {},
          type ? { type } : {},
          listingType ? { listingType } : {},
          buildingId ? { buildingId } : {},
        ],
      },
      include: {
        agent: { select: { name: true } },
        owner: { select: { name: true } },
        building: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Properties");
    sheet.columns = [
      { header: "Reference Code", key: "referenceCode", width: 16 },
      { header: "Title", key: "title", width: 28 },
      { header: "Type", key: "type", width: 14 },
      { header: "Listing Type", key: "listingType", width: 14 },
      { header: "Status", key: "status", width: 14 },
      { header: "Address", key: "address", width: 30 },
      { header: "City", key: "city", width: 16 },
      { header: "Area (m²)", key: "areaSqm", width: 12 },
      { header: "Price", key: "price", width: 14 },
      { header: "Building", key: "building", width: 22 },
      { header: "Unit No.", key: "unitNumber", width: 10 },
      { header: "Agent", key: "agent", width: 18 },
      { header: "Owner", key: "owner", width: 18 },
      { header: "Created", key: "createdAt", width: 14 },
    ];
    for (const p of properties) {
      sheet.addRow({
        referenceCode: p.referenceCode ?? "",
        title: p.title,
        type: p.type,
        listingType: p.listingType,
        status: p.status,
        address: p.address,
        city: p.city,
        areaSqm: p.areaSqm ?? "",
        price: p.price,
        building: p.building?.name ?? "",
        unitNumber: p.unitNumber ?? "",
        agent: p.agent?.name ?? "",
        owner: p.owner?.name ?? "",
        createdAt: fmtDate(p.createdAt),
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "properties");
  })
);

router.get(
  "/xlsx/clients",
  asyncHandler(async (req, res) => {
    const { search, status, type } = req.query as Record<string, string | undefined>;
    const clients = await prisma.client.findMany({
      where: {
        AND: [
          search
            ? { OR: [{ name: { contains: search } }, { email: { contains: search } }, { phone: { contains: search } }] }
            : {},
          status ? { status } : {},
          type ? { type } : {},
        ],
      },
      include: { agent: { select: { name: true } }, _count: { select: { leases: true, deals: true } } },
      orderBy: { createdAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Clients");
    sheet.columns = [
      { header: "Name", key: "name", width: 24 },
      { header: "Email", key: "email", width: 26 },
      { header: "Phone", key: "phone", width: 16 },
      { header: "Type", key: "type", width: 12 },
      { header: "Status", key: "status", width: 12 },
      { header: "Budget Min", key: "budgetMin", width: 12 },
      { header: "Budget Max", key: "budgetMax", width: 12 },
      { header: "Source", key: "source", width: 16 },
      { header: "Leases", key: "leases", width: 10 },
      { header: "Deals", key: "deals", width: 10 },
      { header: "Agent", key: "agent", width: 18 },
      { header: "Created", key: "createdAt", width: 14 },
    ];
    for (const c of clients) {
      sheet.addRow({
        name: c.name,
        email: c.email ?? "",
        phone: c.phone ?? "",
        type: c.type,
        status: c.status,
        budgetMin: c.budgetMin ?? "",
        budgetMax: c.budgetMax ?? "",
        source: c.source ?? "",
        leases: c._count.leases,
        deals: c._count.deals,
        agent: c.agent?.name ?? "",
        createdAt: fmtDate(c.createdAt),
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "clients");
  })
);

router.get(
  "/xlsx/leases",
  asyncHandler(async (req, res) => {
    const { status, propertyId, tenantId } = req.query as Record<string, string | undefined>;
    const leases = await prisma.lease.findMany({
      where: {
        AND: [status ? { status } : {}, propertyId ? { propertyId } : {}, tenantId ? { tenantId } : {}],
      },
      include: {
        property: { select: { title: true, address: true, referenceCode: true } },
        tenant: { select: { name: true } },
        agent: { select: { name: true } },
        _count: { select: { payments: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Leases");
    sheet.columns = [
      { header: "Contract No.", key: "code", width: 14 },
      { header: "Property", key: "property", width: 26 },
      { header: "Reference Code", key: "referenceCode", width: 16 },
      { header: "Tenant", key: "tenant", width: 22 },
      { header: "Start Date", key: "startDate", width: 12 },
      { header: "End Date", key: "endDate", width: 12 },
      { header: "Rent Amount", key: "rentAmount", width: 14 },
      { header: "Deposit", key: "depositAmount", width: 12 },
      { header: "Frequency", key: "frequency", width: 12 },
      { header: "Payment Day", key: "paymentDay", width: 12 },
      { header: "Status", key: "status", width: 14 },
      { header: "Payments", key: "payments", width: 10 },
      { header: "Agent", key: "agent", width: 18 },
    ];
    for (const l of leases) {
      sheet.addRow({
        code: l.code ?? "",
        property: l.property?.title ?? "",
        referenceCode: l.property?.referenceCode ?? "",
        tenant: l.tenant?.name ?? "",
        startDate: fmtDate(l.startDate),
        endDate: fmtDate(l.endDate),
        rentAmount: l.rentAmount,
        depositAmount: l.depositAmount ?? "",
        frequency: l.frequency,
        paymentDay: l.paymentDay,
        status: l.status,
        payments: l._count.payments,
        agent: l.agent?.name ?? "",
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "leases");
  })
);

router.get(
  "/xlsx/utility-bills",
  asyncHandler(async (req, res) => {
    const { status, type, period, providerId, propertyId, buildingId } = req.query as Record<string, string | undefined>;
    const bills = await prisma.utilityBill.findMany({
      where: {
        AND: [
          status ? { status } : {},
          type ? { type } : {},
          period ? { period } : {},
          providerId ? { providerId } : {},
          propertyId ? { propertyId } : {},
          buildingId ? { buildingId } : {},
        ],
      },
      include: {
        property: { select: { title: true, referenceCode: true, unitNumber: true } },
        building: { select: { name: true } },
        provider: { select: { name: true, unitLabel: true } },
      },
      orderBy: { dueDate: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Utility Bills");
    sheet.columns = [
      { header: "Target", key: "target", width: 26 },
      { header: "Kind", key: "kind", width: 20 },
      { header: "Type", key: "type", width: 14 },
      { header: "Period", key: "period", width: 10 },
      { header: "Due Date", key: "dueDate", width: 12 },
      { header: "Provider", key: "provider", width: 20 },
      { header: "Consumption", key: "consumption", width: 12 },
      { header: "Unit", key: "unit", width: 8 },
      { header: "Amount", key: "amount", width: 12 },
      { header: "Status", key: "status", width: 20 },
    ];
    for (const b of bills) {
      const kind = b.buildingId && !b.parentBillId ? "Shared building total" : b.parentBillId ? "Unit share" : "Standalone";
      const target = b.property
        ? `${b.property.unitNumber ? `#${b.property.unitNumber} ` : ""}${b.property.title}`
        : b.building?.name ?? "";
      sheet.addRow({
        target,
        kind,
        type: b.type,
        period: b.period,
        dueDate: fmtDate(b.dueDate),
        provider: b.provider?.name ?? "",
        consumption: b.consumption ?? "",
        unit: b.provider?.unitLabel ?? "",
        amount: b.amount,
        status: b.status,
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "utility-bills");
  })
);

router.get(
  "/xlsx/deals",
  asyncHandler(async (req, res) => {
    const { stage } = req.query as Record<string, string | undefined>;
    const deals = await prisma.deal.findMany({
      where: stage ? { stage } : {},
      include: {
        client: { select: { name: true } },
        property: { select: { title: true } },
        agent: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Deals");
    sheet.columns = [
      { header: "Title", key: "title", width: 26 },
      { header: "Stage", key: "stage", width: 16 },
      { header: "Value", key: "value", width: 14 },
      { header: "Commission", key: "commission", width: 14 },
      { header: "Client", key: "client", width: 20 },
      { header: "Property", key: "property", width: 24 },
      { header: "Close Date", key: "closeDate", width: 12 },
      { header: "Agent", key: "agent", width: 18 },
      { header: "Created", key: "createdAt", width: 14 },
    ];
    for (const d of deals) {
      sheet.addRow({
        title: d.title,
        stage: d.stage,
        value: d.value,
        commission: d.commission ?? "",
        client: d.client?.name ?? "",
        property: d.property?.title ?? "",
        closeDate: fmtDate(d.closeDate),
        agent: d.agent?.name ?? "",
        createdAt: fmtDate(d.createdAt),
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "deals");
  })
);

router.get(
  "/xlsx/tasks",
  asyncHandler(async (req, res) => {
    const { completed, priority } = req.query as Record<string, string | undefined>;
    const tasks = await prisma.task.findMany({
      where: {
        AND: [completed !== undefined ? { completed: completed === "true" } : {}, priority ? { priority } : {}],
      },
      include: { client: { select: { name: true } }, agent: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Tasks");
    sheet.columns = [
      { header: "Title", key: "title", width: 28 },
      { header: "Description", key: "description", width: 32 },
      { header: "Due Date", key: "dueDate", width: 12 },
      { header: "Priority", key: "priority", width: 10 },
      { header: "Completed", key: "completed", width: 10 },
      { header: "Client", key: "client", width: 20 },
      { header: "Agent", key: "agent", width: 18 },
      { header: "Created", key: "createdAt", width: 14 },
    ];
    for (const t of tasks) {
      sheet.addRow({
        title: t.title,
        description: t.description ?? "",
        dueDate: fmtDate(t.dueDate),
        priority: t.priority,
        completed: t.completed ? "Yes" : "No",
        client: t.client?.name ?? "",
        agent: t.agent?.name ?? "",
        createdAt: fmtDate(t.createdAt),
      });
    }
    styleHeader(sheet);
    await sendWorkbook(res, workbook, "tasks");
  })
);

router.get(
  "/xlsx/:entity",
  asyncHandler(async (req) => {
    throw new ApiError(404, `Unknown export entity: ${req.params.entity}`);
  })
);

export default router;
