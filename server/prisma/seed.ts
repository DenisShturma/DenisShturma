import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { calculateBillLines, sumLines } from "../src/lib/tariff";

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
const PROPERTY_TYPES = ["APARTMENT", "HOUSE", "CONDO", "COMMERCIAL"] as const;

function jitter(base: number, spread: number) {
  return base + (Math.random() - 0.5) * spread;
}

function pad(n: number, width = 4) {
  return String(n).padStart(width, "0");
}

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@crm.local" },
    update: {},
    create: {
      name: "Alex Morgan",
      email: "admin@crm.local",
      passwordHash,
      role: "ADMIN",
      avatarColor: "#7c3aed",
    },
  });

  const agent = await prisma.user.upsert({
    where: { email: "agent@crm.local" },
    update: {},
    create: {
      name: "Jamie Rivera",
      email: "agent@crm.local",
      passwordHash,
      role: "AGENT",
      avatarColor: "#059669",
    },
  });

  // A third account so dual confirmation (2 distinct sign-offs) is
  // demonstrable out of the box.
  const accountant = await prisma.user.upsert({
    where: { email: "accountant@crm.local" },
    update: {},
    create: {
      name: "Priya Shah",
      email: "accountant@crm.local",
      passwordHash,
      role: "AGENT",
      avatarColor: "#d97706",
    },
  });

  const agents = [admin, agent];

  // A pool of tenant/landlord clients.
  const tenantNames = [
    "Sam Carter", "Taylor Nguyen", "Olena Petrenko", "Ivan Kovalenko", "Maria Bondarenko",
    "Dmytro Shevchenko", "Anna Kovalchuk", "Pavlo Tkachenko", "Kateryna Melnyk", "Andriy Sydorenko",
    "Yulia Marchenko", "Oleksandr Boyko", "Natalia Kravets", "Serhiy Lysenko", "Iryna Savchenko",
  ];

  const clients = [];
  for (let i = 0; i < tenantNames.length; i++) {
    const client = await prisma.client.create({
      data: {
        name: tenantNames[i],
        email: `${tenantNames[i].toLowerCase().replace(/\s+/g, ".")}@example.com`,
        phone: `+380 67 ${100 + i}-${10 + i}-${20 + i}`,
        type: i % 4 === 0 ? "LANDLORD" : "RENTER",
        status: i % 3 === 0 ? "ACTIVE" : "LEAD",
        source: ["Website", "Referral", "OLX", "Instagram"][i % 4],
        agentId: agents[i % agents.length].id,
      },
    });
    clients.push(client);
  }

  const tenants = clients.filter((c) => c.type === "RENTER");

  // Generate a realistic portfolio of 32 rental properties across the demo city.
  const properties = [];
  for (let i = 0; i < 32; i++) {
    const type = PROPERTY_TYPES[i % PROPERTY_TYPES.length];
    const bedrooms = type === "COMMERCIAL" ? null : 1 + (i % 4);
    const rent = 400 + (i % 6) * 150 + (bedrooms ?? 2) * 80;

    const property = await prisma.property.create({
      data: {
        referenceCode: `PM-${pad(1000 + i)}`,
        title: `${type === "COMMERCIAL" ? "Retail Unit" : bedrooms + "BR Apartment"} — ${STREETS[i % STREETS.length]} ${10 + i}`,
        description: "Well-maintained rental unit, managed under a standard lease agreement.",
        address: `${10 + i} ${STREETS[i % STREETS.length]}`,
        city: "Kyiv",
        state: "Kyiv Oblast",
        zipCode: `010${10 + (i % 90)}`,
        latitude: jitter(CITY_CENTER.lat, 0.09),
        longitude: jitter(CITY_CENTER.lng, 0.14),
        price: rent,
        type,
        listingType: "RENT",
        status: i % 5 === 0 ? "AVAILABLE" : "RENTED",
        bedrooms,
        bathrooms: type === "COMMERCIAL" ? null : 1,
        areaSqft: 450 + (bedrooms ?? 3) * 220,
        yearBuilt: 1998 + (i % 25),
        featured: i % 8 === 0,
        agentId: agents[i % agents.length].id,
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

  // Create active leases (with auto-generated rent payment schedules) for the rented units.
  const rentedProperties = properties.filter((p) => p.status === "RENTED");
  const monthNames = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  for (let i = 0; i < rentedProperties.length; i++) {
    const property = rentedProperties[i];
    // Deliberately reuse the first few tenants across several units so the
    // portfolio view has real multi-property tenants to show.
    const tenant = i < 6 ? tenants[i % 2] : tenants[i % tenants.length];
    const start = new Date();
    start.setMonth(start.getMonth() - 3);
    start.setDate(1);
    const end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);

    const lease = await prisma.lease.create({
      data: {
        code: `L-${pad(2000 + i)}`,
        startDate: start,
        endDate: end,
        rentAmount: property.price,
        depositAmount: property.price,
        paymentDay: 1 + (i % 5),
        frequency: "MONTHLY",
        status: "ACTIVE",
        terms: "Standard 12-month residential lease. Tenant responsible for utilities.",
        propertyId: property.id,
        tenantId: tenant.id,
        agentId: agents[i % agents.length].id,
      },
    });

    // Build a monthly payment schedule from lease start through 2 months from now.
    const cursor = new Date(start.getFullYear(), start.getMonth(), lease.paymentDay);
    const scheduleEnd = new Date();
    scheduleEnd.setMonth(scheduleEnd.getMonth() + 2);
    const now = new Date();

    const payments = [];
    while (cursor <= scheduleEnd && cursor <= end) {
      const isPast = cursor < now;
      // Most past payments are paid; a few are left overdue to populate the dashboard.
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

    // Utility bills computed through each provider's tariff formula, so the
    // stored line breakdown matches what the calculator produces at runtime.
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
      content: "Portfolio seeded with demo leases, rent schedules, and utility bills.",
      agentId: admin.id,
      clientId: buyer.id,
    },
  });

  // Leave one bill mid-confirmation (proof submitted, one of two sign-offs in)
  // so the dual-control queue isn't empty on first load.
  const pendingBill = await prisma.utilityBill.findFirst({ where: { status: "UNPAID" } });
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

  console.log(`Seed complete: ${properties.length} properties, ${rentedProperties.length} active leases.`);
  console.log(`Utility providers: 3 (with per-unit / fixed / percent tariff components).`);
  console.log(`Multi-property tenant example: ${multiUnit?.name} holds ${multiUnit?._count.leases} leases.`);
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
