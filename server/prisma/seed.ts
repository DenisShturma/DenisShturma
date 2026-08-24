import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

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

  // Create active leases (with auto-generated rent payment schedules) for the rented units.
  const rentedProperties = properties.filter((p) => p.status === "RENTED");
  const monthNames = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  for (let i = 0; i < rentedProperties.length; i++) {
    const property = rentedProperties[i];
    const tenant = tenants[i % tenants.length];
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

    // A couple of monthly utility bills per rented unit.
    const period = now.toISOString().slice(0, 7);
    await prisma.utilityBill.createMany({
      data: [
        {
          type: "ELECTRICITY",
          period,
          amount: 35 + (i % 5) * 8,
          dueDate: new Date(now.getFullYear(), now.getMonth(), 20),
          status: i % 7 === 0 ? "OVERDUE" : i % 3 === 0 ? "UNPAID" : "PAID",
          paidDate: i % 3 === 0 && i % 7 !== 0 ? new Date() : null,
          propertyId: property.id,
        },
        {
          type: "WATER",
          period,
          amount: 12 + (i % 4) * 3,
          dueDate: new Date(now.getFullYear(), now.getMonth(), 20),
          status: i % 4 === 0 ? "UNPAID" : "PAID",
          paidDate: i % 4 !== 0 ? new Date() : null,
          propertyId: property.id,
        },
      ],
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

  console.log(`Seed complete: ${properties.length} properties, ${rentedProperties.length} active leases.`);
  console.log("Login with admin@crm.local / password123 or agent@crm.local / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
