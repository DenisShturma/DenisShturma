import { prisma } from "./prisma";

/**
 * The company a new Property/Lease/Document defaults to when the caller
 * doesn't pick one explicitly: the currently active entity with the most
 * recent activeFrom date (i.e. the newest one operating right now).
 */
export async function getDefaultCompanyId(): Promise<string | null> {
  const company = await prisma.internalCompany.findFirst({
    where: { active: true },
    orderBy: { activeFrom: "desc" },
  });
  return company?.id ?? null;
}
