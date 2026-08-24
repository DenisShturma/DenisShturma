import { prisma } from "./prisma";
import { getSettings } from "./settings";
import { ApiError } from "../middleware/errorHandler";

export type PaymentKind = "rent" | "utility";

interface ConfirmArgs {
  kind: PaymentKind;
  id: string;
  userId: string;
  note?: string;
}

/**
 * Records one company account's sign-off on a submitted payment proof.
 *
 * A payment only flips to PAID once it has collected
 * `paymentConfirmationsRequired` confirmations from *distinct* accounts
 * (default 2), which is what makes this dual control rather than a single
 * click. The unique constraint on (payment, confirmedBy) stops one account
 * from confirming twice, and `allowSelfConfirmation` decides whether the
 * account that uploaded the proof may also count toward the total.
 */
export async function confirmPayment({ kind, id, userId, note }: ConfirmArgs) {
  const settings = await getSettings();
  const required = Math.max(1, settings.paymentConfirmationsRequired);

  const record =
    kind === "rent"
      ? await prisma.rentPayment.findUnique({
          where: { id },
          include: { proofs: { select: { id: true, uploadedById: true } }, confirmations: true },
        })
      : await prisma.utilityBill.findUnique({
          where: { id },
          include: { proofs: { select: { id: true, uploadedById: true } }, confirmations: true },
        });

  if (!record) throw new ApiError(404, "Payment not found");
  if (record.status === "PAID") throw new ApiError(409, "This payment is already confirmed as paid");

  if (settings.requireProofForPayment && record.proofs.length === 0) {
    throw new ApiError(400, "A proof of payment must be uploaded before it can be confirmed");
  }

  if (!settings.allowSelfConfirmation && record.proofs.some((p) => p.uploadedById === userId)) {
    throw new ApiError(
      403,
      "You uploaded the proof for this payment, so it must be confirmed by other accounts"
    );
  }

  if (record.confirmations.some((c) => c.confirmedById === userId)) {
    throw new ApiError(409, "You have already confirmed this payment");
  }

  await prisma.paymentConfirmation.create({
    data: {
      confirmedById: userId,
      note,
      ...(kind === "rent" ? { rentPaymentId: id } : { utilityBillId: id }),
    },
  });

  const confirmationCount = record.confirmations.length + 1;
  const fullyConfirmed = confirmationCount >= required;

  if (fullyConfirmed) {
    const data = { status: "PAID", paidDate: new Date() };
    if (kind === "rent") {
      await prisma.rentPayment.update({ where: { id }, data });
    } else {
      const bill = await prisma.utilityBill.update({ where: { id }, data });
      // A building bill is settled once every unit's share is paid — roll the
      // parent up so the shared-meter bill closes itself.
      if (bill.parentBillId) {
        const openSiblings = await prisma.utilityBill.count({
          where: { parentBillId: bill.parentBillId, status: { not: "PAID" } },
        });
        if (openSiblings === 0) {
          await prisma.utilityBill.update({
            where: { id: bill.parentBillId },
            data: { status: "PAID", paidDate: new Date() },
          });
        }
      }
    }
  }

  return { confirmationCount, required, fullyConfirmed };
}

/**
 * Withdraws all sign-offs and sends the payment back to unpaid so a corrected
 * proof can be submitted.
 */
export async function rejectPayment(kind: PaymentKind, id: string) {
  await prisma.paymentConfirmation.deleteMany({
    where: kind === "rent" ? { rentPaymentId: id } : { utilityBillId: id },
  });

  const data = { status: kind === "rent" ? "PENDING" : "UNPAID", paidDate: null, submittedAt: null };
  if (kind === "rent") {
    return prisma.rentPayment.update({ where: { id }, data });
  }
  return prisma.utilityBill.update({ where: { id }, data });
}

/** Marks a payment as awaiting confirmation once its first proof lands. */
export async function markAwaitingConfirmation(kind: PaymentKind, id: string) {
  const data = { status: "AWAITING_CONFIRMATION", submittedAt: new Date() };
  if (kind === "rent") {
    return prisma.rentPayment.update({ where: { id }, data });
  }
  return prisma.utilityBill.update({ where: { id }, data });
}
