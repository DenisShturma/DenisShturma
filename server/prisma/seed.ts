import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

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

  const buyer = await prisma.client.create({
    data: {
      name: "Sam Carter",
      email: "sam.carter@example.com",
      phone: "555-0101",
      type: "BUYER",
      status: "ACTIVE",
      budgetMin: 250000,
      budgetMax: 400000,
      source: "Website",
      agentId: agent.id,
    },
  });

  const seller = await prisma.client.create({
    data: {
      name: "Taylor Nguyen",
      email: "taylor.nguyen@example.com",
      phone: "555-0102",
      type: "SELLER",
      status: "LEAD",
      source: "Referral",
      agentId: admin.id,
    },
  });

  const property1 = await prisma.property.create({
    data: {
      title: "Sunny 3BR Family Home",
      description: "Bright, renovated home near downtown with a large backyard.",
      address: "128 Maple Street",
      city: "Springfield",
      state: "IL",
      zipCode: "62701",
      price: 349900,
      type: "HOUSE",
      listingType: "SALE",
      status: "AVAILABLE",
      bedrooms: 3,
      bathrooms: 2,
      areaSqft: 1850,
      yearBuilt: 2005,
      featured: true,
      agentId: admin.id,
      ownerId: seller.id,
    },
  });

  const property2 = await prisma.property.create({
    data: {
      title: "Modern Downtown Loft",
      description: "Open-concept loft with skyline views, walking distance to transit.",
      address: "500 Riverside Ave, Unit 12B",
      city: "Springfield",
      state: "IL",
      zipCode: "62704",
      price: 2100,
      type: "APARTMENT",
      listingType: "RENT",
      status: "AVAILABLE",
      bedrooms: 1,
      bathrooms: 1,
      areaSqft: 720,
      yearBuilt: 2018,
      agentId: agent.id,
    },
  });

  await prisma.deal.create({
    data: {
      title: "Sam Carter — Maple Street purchase",
      stage: "NEGOTIATION",
      value: 349900,
      commission: 10497,
      agentId: admin.id,
      clientId: buyer.id,
      propertyId: property1.id,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        title: "Follow up with Sam Carter about financing",
        priority: "HIGH",
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24),
        agentId: admin.id,
        clientId: buyer.id,
      },
      {
        title: "Schedule listing photos for downtown loft",
        priority: "MEDIUM",
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        agentId: agent.id,
      },
    ],
  });

  await prisma.activity.create({
    data: {
      type: "NOTE",
      content: "Initial consultation completed. Client is pre-approved up to $400k.",
      agentId: admin.id,
      clientId: buyer.id,
    },
  });

  console.log("Seed complete.");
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
