import { prisma } from "./prisma";
import { getNbuRateForDate } from "./nbuRates";
import { ApiError } from "../middleware/errorHandler";

function makeDocumentNumber(prefix: string, periodLabel: string | null, paymentId: string) {
  const period = (periodLabel ?? "").replace(/\s+/g, "-");
  return `${prefix}-${period}-${paymentId.slice(-6).toUpperCase()}`;
}

/**
 * Freezes the UAH conversion for a rent payment the first time an invoice
 * or act is generated for it — fetching the NBU rate on the exact
 * generation date and permanently storing it (and the resulting UAH
 * amount) on the payment. Once frozen, every later call reuses those same
 * numbers: a later swing in the market rate can never retroactively change
 * a historical invoice or the statistics built from it.
 */
export async function ensureInvoiceFrozen(paymentId: string) {
  const payment = await prisma.rentPayment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { lease: true },
  });

  if (payment.uahAmount != null && payment.exchangeRate != null) {
    return payment;
  }

  const now = new Date();
  let exchangeRate = 1;
  if (payment.lease.currency !== "UAH") {
    const rate = await getNbuRateForDate(payment.lease.currency, now);
    if (!rate) {
      throw new ApiError(
        503,
        "NBU exchange rate is unavailable right now — the invoice can't be frozen without a real rate. Try again shortly."
      );
    }
    exchangeRate = rate.rate;
  }

  const uahAmount = Math.round(payment.amount * exchangeRate * 100) / 100;
  const invoiceNumber = makeDocumentNumber("INV", payment.periodLabel, payment.id);

  return prisma.rentPayment.update({
    where: { id: paymentId },
    data: { exchangeRate, uahAmount, invoiceIssuedAt: now, invoiceNumber },
    include: { lease: true },
  });
}
