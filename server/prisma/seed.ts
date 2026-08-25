import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { calculateBillLines, sumLines } from "../src/lib/tariff";
import { allocateBill } from "../src/lib/allocation";
import {
  DEFAULT_ACT_OF_ACCEPTANCE_TEMPLATE,
  DEFAULT_LEASE_AGREEMENT_TEMPLATE,
  DEFAULT_RENT_INVOICE_TEMPLATE,
  DEFAULT_UTILITY_INVOICE_TEMPLATE,
} from "../src/lib/docTemplate";

const prisma = new PrismaClient();

const CITY_CENTER = { lat: 50.4501, lng: 30.5234 }; // Kyiv, used as a realistic demo cluster
const STREETS = [
  "Khreshchatyk St",
  "Velyka Vasylkivska St",
  "Antonovycha St",
  "Saksahanskoho St",
  "Zhylianska St",
  "Bohdana Khmelnytskoho St",
  "Volodymyrska St",
  "Yaroslaviv Val St",
  "Baseina St",
  "Predslavynska St",
  "Sichovykh Striltsiv St",
  "Dorohozhytska St",
];

const STANDALONE_TYPES = [
  "SHOP",
  "RESTAURANT",
  "CAFE",
  "WAREHOUSE",
  "SALON",
  "MEDICAL",
  "GYM",
  "KIOSK",
  "OFFICE",
] as const;

function jitter(base: number, spread: number) {
  return base + (Math.random() - 0.5) * spread;
}

function pad(n: number, width = 4) {
  return String(n).padStart(width, "0");
}

function titleCase(type: string) {
  return type.charAt(0) + type.slice(1).toLowerCase();
}

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@crm.local" },
    update: {},
    create: { name: "Alex Morgan", email: "admin@crm.local", passwordHash, role: "ADMIN", avatarColor: "#7c3aed" },
  });

  const agent = await prisma.user.upsert({
    where: { email: "agent@crm.local" },
    update: {},
    create: { name: "Jamie Rivera", email: "agent@crm.local", passwordHash, role: "AGENT", avatarColor: "#059669" },
  });

  // A third account so dual confirmation (2 distinct sign-offs) is
  // demonstrable out of the box.
  const accountant = await prisma.user.upsert({
    where: { email: "accountant@crm.local" },
    update: {},
    create: { name: "Priya Shah", email: "accountant@crm.local", passwordHash, role: "AGENT", avatarColor: "#d97706" },
  });

  const agents = [admin, agent];

  // --- Internal companies: the CRM operator's own landlord entities --------
  // A current VAT-paying ТОВ that took over from an earlier, smaller ФОП —
  // demonstrates operating multiple legal entities over different periods.
  const legacyFrom = new Date();
  legacyFrom.setFullYear(legacyFrom.getFullYear() - 5);
  const legacyTo = new Date();
  legacyTo.setFullYear(legacyTo.getFullYear() - 2);
  const primaryFrom = new Date(legacyTo);

  const companyLegacy = await prisma.internalCompany.upsert({
    where: { id: "seed-company-legacy" },
    update: {},
    create: {
      id: "seed-company-legacy",
      name: "FOP Ivanenko (legacy)",
      legalName: "ФОП Іваненко Сергій Петрович",
      entityType: "FOP_GROUP_3",
      taxId: "2856301974",
      vatPayer: false,
      legalAddress: "14 Predslavynska St, Kyiv",
      bankAccount: "UA123052990000026007000000123",
      bankName: "PrivatBank",
      director: "Serhiy Ivanenko",
      active: false,
      activeFrom: legacyFrom,
      activeTo: legacyTo,
    },
  });

  const companyPrimary = await prisma.internalCompany.upsert({
    where: { id: "seed-company-primary" },
    update: {},
    create: {
      id: "seed-company-primary",
      name: "Realty Property Management",
      legalName: 'ТОВ "Реалті Проперті Менеджмент"',
      entityType: "TOV",
      taxId: "44127859",
      vatPayer: true,
      vatNumber: "200144127859",
      legalAddress: "12 Skovorody St, Kyiv, 04070",
      bankAccount: "UA903052990000026008000000456",
      bankName: "PrivatBank",
      director: "Alex Morgan",
      active: true,
      activeFrom: primaryFrom,
      activeTo: null,
    },
  });

  // A pool of tenant/landlord clients — many of these run chains that hold
  // several units, so tenants are deliberately reused across properties below.
  const tenantNames = [
    "Sam Carter", "Taylor Nguyen", "Olena Petrenko", "Ivan Kovalenko", "Maria Bondarenko",
    "Dmytro Shevchenko", "Anna Kovalchuk", "Pavlo Tkachenko", "Kateryna Melnyk", "Andriy Sydorenko",
    "Yulia Marchenko", "Oleksandr Boyko", "Natalia Kravets", "Serhiy Lysenko", "Iryna Savchenko",
  ];

  // Cycle tenant legal forms so the portfolio exercises every VAT/entity
  // combination: a ТОВ and a ФОП (group 3) are typically VAT payers, a ФОП
  // (group 2) and an individual typically are not.
  const TENANT_ENTITY_TYPES: { entityType: string; vatPayer: boolean }[] = [
    { entityType: "TOV", vatPayer: true },
    { entityType: "FOP_GROUP_2", vatPayer: false },
    { entityType: "FOP_GROUP_3", vatPayer: true },
    { entityType: "INDIVIDUAL", vatPayer: false },
  ];

  const clients = [];
  for (let i = 0; i < tenantNames.length; i++) {
    const legal = TENANT_ENTITY_TYPES[i % TENANT_ENTITY_TYPES.length];
    const client = await prisma.client.create({
      data: {
        name: tenantNames[i],
        email: `${tenantNames[i].toLowerCase().replace(/\s+/g, ".")}@example.com`,
        phone: `+380 67 ${100 + i}-${10 + i}-${20 + i}`,
        type: i % 4 === 0 ? "LANDLORD" : "RENTER",
        status: i % 3 === 0 ? "ACTIVE" : "LEAD",
        source: ["Website", "Referral", "OLX", "Instagram"][i % 4],
        agentId: agents[i % agents.length].id,
        entityType: legal.entityType,
        taxId: legal.entityType === "TOV" ? `3${7000000 + i * 137}` : `${2800000000 + i * 91}`,
        vatPayer: legal.vatPayer,
        vatNumber: legal.vatPayer ? `20${1000000 + i * 53}` : null,
      },
    });
    clients.push(client);
  }

  const tenants = clients.filter((c) => c.type === "RENTER");

  // --- Buildings: multi-tenant assets with one shared meter each -----------
  const buildingA = await prisma.building.create({
    data: {
      name: "Podil Business Center",
      address: "12 Skovorody St",
      city: "Kyiv",
      latitude: jitter(CITY_CENTER.lat, 0.02),
      longitude: jitter(CITY_CENTER.lng, 0.02),
      totalAreaSqm: 780,
      yearBuilt: 2011,
      description: "Multi-tenant office building on a single shared electricity meter.",
    },
  });

  const buildingB = await prisma.building.create({
    data: {
      name: "Khreshchatyk Retail Row",
      address: "45 Khreshchatyk St",
      city: "Kyiv",
      latitude: jitter(CITY_CENTER.lat, 0.02),
      longitude: jitter(CITY_CENTER.lng, 0.02),
      totalAreaSqm: 420,
      yearBuilt: 2005,
      description: "Ground-floor retail units on a single shared water meter.",
    },
  });

  const properties = [];

  const buildingAUnits = [
    { unit: "201", area: 42, type: "OFFICE" },
    { unit: "202", area: 58, type: "OFFICE" },
    { unit: "203", area: 35, type: "OFFICE" },
    { unit: "204", area: 71, type: "OFFICE" },
    { unit: "301", area: 44, type: "OFFICE" },
    { unit: "302", area: 63, type: "OFFICE" },
    { unit: "303", area: 39, type: "MEDICAL" },
    { unit: "304", area: 52, type: "OFFICE" }, // left vacant
  ];

  for (let i = 0; i < buildingAUnits.length; i++) {
    const u = buildingAUnits[i];
    const property = await prisma.property.create({
      data: {
        referenceCode: `PM-${pad(1000 + properties.length)}`,
        title: `${u.type === "MEDICAL" ? "Clinic" : "Office"} Suite ${u.unit}`,
        description: `Unit ${u.unit} inside Podil Business Center.`,
        address: buildingA.address,
        city: "Kyiv",
        state: "Kyiv Oblast",
        zipCode: "01001",
        latitude: buildingA.latitude,
        longitude: buildingA.longitude,
        price: Math.round(u.area * 18),
        type: u.type,
        listingType: "RENT",
        status: i === buildingAUnits.length - 1 ? "AVAILABLE" : "RENTED",
        areaSqm: u.area,
        yearBuilt: 2011,
        agentId: agents[i % agents.length].id,
        buildingId: buildingA.id,
        unitNumber: u.unit,
        companyId: companyPrimary.id,
      },
    });
    properties.push(property);
  }

  const buildingBUnits = [
    { unit: "A1", area: 38, type: "SHOP" },
    { unit: "A2", area: 52, type: "CAFE" },
    { unit: "A3", area: 29, type: "SHOP" },
    { unit: "B1", area: 64, type: "RESTAURANT" },
    { unit: "B2", area: 33, type: "SALON" },
    { unit: "B3", area: 45, type: "SHOP" },
  ];

  for (let i = 0; i < buildingBUnits.length; i++) {
    const u = buildingBUnits[i];
    const property = await prisma.property.create({
      data: {
        referenceCode: `PM-${pad(1000 + properties.length)}`,
        title: `${titleCase(u.type)} — Unit ${u.unit}`,
        description: `Ground-floor retail unit ${u.unit} in Khreshchatyk Retail Row.`,
        address: buildingB.address,
        city: "Kyiv",
        state: "Kyiv Oblast",
        zipCode: "01001",
        latitude: buildingB.latitude,
        longitude: buildingB.longitude,
        price: Math.round(u.area * 24),
        type: u.type,
        listingType: "RENT",
        status: "RENTED",
        areaSqm: u.area,
        yearBuilt: 2005,
        agentId: agents[i % agents.length].id,
        buildingId: buildingB.id,
        unitNumber: u.unit,
        companyId: companyPrimary.id,
      },
    });
    properties.push(property);
  }

  // --- Standalone commercial properties, each on its own meters ------------
  for (let i = 0; i < 18; i++) {
    const type = STANDALONE_TYPES[i % STANDALONE_TYPES.length];
    const area = 40 + (i % 6) * 25;
    const property = await prisma.property.create({
      data: {
        referenceCode: `PM-${pad(1000 + properties.length)}`,
        title: `${titleCase(type)} — ${STREETS[i % STREETS.length]} ${10 + i}`,
        description: "Standalone commercial property with its own utility meters.",
        address: `${10 + i} ${STREETS[i % STREETS.length]}`,
        city: "Kyiv",
        state: "Kyiv Oblast",
        zipCode: `010${10 + (i % 90)}`,
        latitude: jitter(CITY_CENTER.lat, 0.09),
        longitude: jitter(CITY_CENTER.lng, 0.14),
        price: Math.round(area * (14 + (i % 5) * 3)),
        type,
        listingType: "RENT",
        status: i % 6 === 0 ? "AVAILABLE" : "RENTED",
        areaSqm: area,
        yearBuilt: 1998 + (i % 25),
        featured: i % 8 === 0,
        agentId: agents[i % agents.length].id,
        // A few standalone units are still under the earlier legacy entity —
        // its leases predate the ТОВ taking over as the active company.
        companyId: i < 3 ? companyLegacy.id : companyPrimary.id,
      },
    });
    properties.push(property);
  }

  // --- Utility providers with multi-component tariff formulas -------------
  const electricity = await prisma.utilityProvider.create({
    data: {
      name: "CityPower Energy",
      type: "ELECTRICITY",
      accountNumber: "CP-88421",
      contactPhone: "+380 44 200-10-10",
      unitLabel: "kWh",
      components: {
        create: [
          { name: "Energy consumption", nameRu: "Потребление электроэнергии", calcType: "PER_UNIT", rate: 0.128, sortOrder: 0 },
          { name: "Grid delivery", nameRu: "Доставка (сети)", calcType: "PER_UNIT", rate: 0.042, sortOrder: 1 },
          { name: "Metering fee", nameRu: "Плата за учёт", calcType: "FIXED", rate: 3.5, sortOrder: 2 },
          { name: "Service commission", nameRu: "Сервисная комиссия", calcType: "PERCENT", rate: 2, sortOrder: 3 },
        ],
      },
    },
    include: { components: true },
  });

  const water = await prisma.utilityProvider.create({
    data: {
      name: "Kyiv Vodokanal",
      type: "WATER",
      accountNumber: "KV-3391",
      unitLabel: "m³",
      components: {
        create: [
          { name: "Water supply", nameRu: "Водоснабжение", calcType: "PER_UNIT", rate: 0.62, sortOrder: 0 },
          { name: "Wastewater", nameRu: "Водоотведение", calcType: "PER_UNIT", rate: 0.48, sortOrder: 1 },
          { name: "Standing charge", nameRu: "Абонплата", calcType: "FIXED", rate: 1.8, sortOrder: 2 },
        ],
      },
    },
    include: { components: true },
  });

  await prisma.utilityProvider.create({
    data: {
      name: "NetLine Broadband",
      type: "INTERNET",
      unitLabel: "month",
      components: { create: [{ name: "Monthly plan", nameRu: "Месячный тариф", calcType: "FIXED", rate: 14, sortOrder: 0 }] },
    },
  });

  await prisma.setting.createMany({
    data: [
      { key: "companyName", value: JSON.stringify("Realty Property Management") },
      { key: "paymentConfirmationsRequired", value: JSON.stringify(2) },
      { key: "requireProofForPayment", value: JSON.stringify(true) },
      { key: "allowSelfConfirmation", value: JSON.stringify(false) },
    ],
  });

  // --- Leases (with auto-generated rent payment schedules) -----------------
  const rentedProperties = properties.filter((p) => p.status === "RENTED");
  const monthNames = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const now = new Date();

  for (let i = 0; i < rentedProperties.length; i++) {
    const property = rentedProperties[i];
    // Deliberately reuse the first few tenants across several units so the
    // portfolio view has real multi-property tenants — including chains
    // holding units inside the same managed building.
    const tenant = i < 6 ? tenants[i % 2] : tenants[i % tenants.length];
    const start = new Date();
    start.setMonth(start.getMonth() - 3);
    start.setDate(1);
    const end = new Date(start);
    // The very first lease runs 3 years — long enough to trip the
    // notarization/state-registration guardrail; everything else is a
    // standard 12-month term.
    const isLongTerm = i === 0;
    end.setMonth(end.getMonth() + (isLongTerm ? 36 : 12));

    // Mix currencies: mostly USD-pegged (the regional norm for commercial
    // leases), a few EUR, and one UAH lease (no NBU conversion needed for it).
    const currency = i % 7 === 0 ? "UAH" : i % 5 === 0 ? "EUR" : "USD";
    const rentAmount = currency === "UAH" ? Math.round(property.price * 41.5) : property.price;

    const lease = await prisma.lease.create({
      data: {
        code: `L-${pad(2000 + i)}`,
        startDate: start,
        endDate: end,
        rentAmount,
        currency,
        depositAmount: rentAmount,
        paymentDay: 1 + (i % 5),
        frequency: "MONTHLY",
        status: "ACTIVE",
        terms: isLongTerm
          ? "Long-term 3-year commercial lease — subject to notarization and state registration."
          : "Standard 12-month commercial lease.",
        propertyId: property.id,
        tenantId: tenant.id,
        agentId: agents[i % agents.length].id,
        companyId: property.companyId,
      },
    });

    const cursor = new Date(start.getFullYear(), start.getMonth(), lease.paymentDay);
    const scheduleEnd = new Date();
    scheduleEnd.setMonth(scheduleEnd.getMonth() + 2);

    const payments = [];
    while (cursor <= scheduleEnd && cursor <= end) {
      const isPast = cursor < now;
      const overdue = isPast && i % 6 === 0 && payments.length === 0;
      payments.push({
        dueDate: new Date(cursor),
        amount: lease.rentAmount,
        periodLabel: monthNames(cursor),
        status: overdue ? "OVERDUE" : isPast ? "PAID" : "PENDING",
        paidDate: !overdue && isPast ? new Date(cursor) : null,
        method: !overdue && isPast ? "BANK_TRANSFER" : null,
        leaseId: lease.id,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    if (payments.length > 0) {
      await prisma.rentPayment.createMany({ data: payments });
    }

    // Standalone units carry their own meters and get individual bills.
    // Units inside a managed building share one meter instead — see below.
    if (!property.buildingId) {
      const period = now.toISOString().slice(0, 7);
      const dueDate = new Date(now.getFullYear(), now.getMonth(), 20);

      const elecPrevious = 4000 + i * 137;
      const elecUsage = 180 + (i % 7) * 45;
      const elecLines = calculateBillLines(electricity.components, elecUsage);
      await prisma.utilityBill.create({
        data: {
          type: "ELECTRICITY",
          period,
          dueDate,
          status: i % 7 === 0 ? "OVERDUE" : i % 3 === 0 ? "UNPAID" : "PAID",
          paidDate: i % 3 === 0 && i % 7 !== 0 ? new Date() : null,
          propertyId: property.id,
          providerId: electricity.id,
          previousReading: elecPrevious,
          currentReading: elecPrevious + elecUsage,
          consumption: elecUsage,
          amount: sumLines(elecLines),
          lines: { create: elecLines },
        },
      });

      const waterPrevious = 300 + i * 11;
      const waterUsage = 6 + (i % 5) * 2;
      const waterLines = calculateBillLines(water.components, waterUsage);
      await prisma.utilityBill.create({
        data: {
          type: "WATER",
          period,
          dueDate,
          status: i % 4 === 0 ? "UNPAID" : "PAID",
          paidDate: i % 4 !== 0 ? new Date() : null,
          propertyId: property.id,
          providerId: water.id,
          previousReading: waterPrevious,
          currentReading: waterPrevious + waterUsage,
          consumption: waterUsage,
          amount: sumLines(waterLines),
          lines: { create: waterLines },
        },
      });
    }
  }

  // --- Shared-meter building bills: one bill, split across occupied units --
  async function createBuildingBill(
    building: { id: string },
    provider: { id: string; components: any[] },
    type: string,
    method: "BY_AREA" | "EQUAL",
    usageEstimate: number
  ) {
    const occupiedUnits = await prisma.property.findMany({
      where: { buildingId: building.id, leases: { some: { status: "ACTIVE" } } },
      select: { id: true, title: true, unitNumber: true, areaSqm: true },
    });
    if (occupiedUnits.length === 0) return;

    const period = now.toISOString().slice(0, 7);
    const dueDate = new Date(now.getFullYear(), now.getMonth(), 20);
    const lines = calculateBillLines(provider.components, usageEstimate);
    const amount = sumLines(lines);
    const shares = allocateBill(
      amount,
      occupiedUnits.map((u) => ({ id: u.id, title: u.unitNumber ? `Unit ${u.unitNumber}` : u.title, areaSqm: u.areaSqm })),
      method
    );

    const parent = await prisma.utilityBill.create({
      data: {
        type,
        period,
        dueDate,
        status: "UNPAID",
        buildingId: building.id,
        allocationMethod: method,
        providerId: provider.id,
        consumption: usageEstimate,
        amount,
        lines: { create: lines },
      },
    });

    await prisma.utilityBill.createMany({
      data: shares.map((share, idx) => ({
        type,
        period,
        dueDate,
        status: idx % 3 === 0 ? "PAID" : idx % 5 === 0 ? "OVERDUE" : "UNPAID",
        paidDate: idx % 3 === 0 ? new Date() : null,
        propertyId: share.propertyId,
        buildingId: building.id,
        parentBillId: parent.id,
        shareInfo: share.shareInfo,
        providerId: provider.id,
        amount: share.amount,
      })),
    });
  }

  await createBuildingBill(buildingA, electricity, "ELECTRICITY", "BY_AREA", 2400);
  await createBuildingBill(buildingB, water, "WATER", "EQUAL", 48);

  // A couple of deals in the prospecting pipeline (independent of signed leases).
  const buyer = tenants[0];
  await prisma.deal.create({
    data: {
      title: `${buyer.name} — new lease inquiry`,
      stage: "NEGOTIATION",
      value: properties[0].price,
      commission: properties[0].price * 0.3,
      agentId: admin.id,
      clientId: buyer.id,
      propertyId: properties[0].id,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        title: "Follow up on overdue rent payment",
        priority: "HIGH",
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24),
        agentId: admin.id,
      },
      {
        title: "Schedule inspection for vacant unit",
        priority: "MEDIUM",
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        agentId: agent.id,
      },
    ],
  });

  await prisma.activity.create({
    data: {
      type: "NOTE",
      content: "Portfolio seeded with buildings, shared-meter bills, and tariff-computed utility charges.",
      agentId: admin.id,
      clientId: buyer.id,
    },
  });

  // Leave one bill mid-confirmation (proof submitted, one of two sign-offs in)
  // so the dual-control queue isn't empty on first load.
  const pendingBill = await prisma.utilityBill.findFirst({
    where: { status: "UNPAID", parentBillId: null },
    include: { property: { select: { companyId: true } } },
  });
  if (pendingBill) {
    await prisma.document.create({
      data: {
        title: "Bank transfer receipt",
        category: "PAYMENT_PROOF",
        fileName: "receipt-demo.txt",
        mimeType: "text/plain",
        fileData: Buffer.from("Demo payment receipt — seeded example."),
        size: 38,
        utilityBillId: pendingBill.id,
        uploadedById: agent.id,
        companyId: pendingBill.property?.companyId ?? companyPrimary.id,
      },
    });
    await prisma.utilityBill.update({
      where: { id: pendingBill.id },
      data: { status: "AWAITING_CONFIRMATION", submittedAt: new Date() },
    });
    await prisma.paymentConfirmation.create({
      data: { utilityBillId: pendingBill.id, confirmedById: admin.id, note: "Matched against bank statement." },
    });
  }

  const multiUnit = await prisma.client.findFirst({
    where: { id: tenants[0].id },
    include: { _count: { select: { leases: true } } },
  });

  await prisma.documentTemplate.upsert({
    where: { id: "seed-lease-agreement-default" },
    update: {},
    create: {
      id: "seed-lease-agreement-default",
      type: "LEASE_AGREEMENT",
      name: "Standard Commercial Lease Agreement",
      content: DEFAULT_LEASE_AGREEMENT_TEMPLATE,
      isDefault: true,
    },
  });
  await prisma.documentTemplate.upsert({
    where: { id: "seed-utility-invoice-default" },
    update: {},
    create: {
      id: "seed-utility-invoice-default",
      type: "UTILITY_INVOICE",
      name: "Standard Utility Invoice",
      content: DEFAULT_UTILITY_INVOICE_TEMPLATE,
      isDefault: true,
    },
  });
  await prisma.documentTemplate.upsert({
    where: { id: "seed-rent-invoice-default" },
    update: {},
    create: {
      id: "seed-rent-invoice-default",
      type: "RENT_INVOICE",
      name: "Standard Rent Invoice",
      content: DEFAULT_RENT_INVOICE_TEMPLATE,
      isDefault: true,
    },
  });
  await prisma.documentTemplate.upsert({
    where: { id: "seed-act-of-acceptance-default" },
    update: {},
    create: {
      id: "seed-act-of-acceptance-default",
      type: "ACT_OF_ACCEPTANCE",
      name: "Standard Act of Acceptance",
      content: DEFAULT_ACT_OF_ACCEPTANCE_TEMPLATE,
      isDefault: true,
    },
  });

  console.log(`Seed complete: ${properties.length} properties (2 buildings, ${properties.length - buildingAUnits.length - buildingBUnits.length} standalone), ${rentedProperties.length} active leases.`);
  console.log(`Utility providers: 3. Shared-meter bills: Podil Business Center (BY_AREA), Khreshchatyk Retail Row (EQUAL).`);
  console.log(`Multi-property tenant example: ${multiUnit?.name} holds ${multiUnit?._count.leases} leases.`);
  console.log(`Internal companies: ${companyPrimary.name} (active, VAT payer) and ${companyLegacy.name} (inactive, pre-dates it).`);
  console.log("Logins (all password123): admin@crm.local, agent@crm.local, accountant@crm.local");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
