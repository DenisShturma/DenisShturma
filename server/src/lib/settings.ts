import { prisma } from "./prisma";

// Application settings, stored as JSON-encoded values in the Setting table.
// Anything not present in the DB falls back to the default below.
export const DEFAULT_SETTINGS = {
  companyName: "Realty Property Management",
  companyEmail: "",
  companyPhone: "",
  currency: "USD",
  defaultLanguage: "en",
  // How many distinct company accounts must confirm a payment proof before
  // the payment flips to PAID. The core dual-control rule.
  paymentConfirmationsRequired: 2,
  // Whether a proof file must be attached before confirmations can start.
  requireProofForPayment: true,
  // Allow the account that uploaded the proof to also confirm it.
  allowSelfConfirmation: false,
  defaultPaymentDay: 1,
  lateFeePercent: 0,
  leaseExpiryWarningDays: 30,
} as const;

export type SettingsShape = {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  currency: string;
  defaultLanguage: string;
  paymentConfirmationsRequired: number;
  requireProofForPayment: boolean;
  allowSelfConfirmation: boolean;
  defaultPaymentDay: number;
  lateFeePercent: number;
  leaseExpiryWarningDays: number;
};

export async function getSettings(): Promise<SettingsShape> {
  const rows = await prisma.setting.findMany();
  const stored: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      stored[row.key] = JSON.parse(row.value);
    } catch {
      stored[row.key] = row.value;
    }
  }
  return { ...DEFAULT_SETTINGS, ...stored } as SettingsShape;
}

export async function updateSettings(patch: Record<string, unknown>) {
  const entries = Object.entries(patch);
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: JSON.stringify(value) },
        create: { key, value: JSON.stringify(value) },
      })
    )
  );
  return getSettings();
}
