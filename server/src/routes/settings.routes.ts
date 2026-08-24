import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { getSettings, updateSettings } from "../lib/settings";

const router = Router();
router.use(requireAuth);

const settingsSchema = z.object({
  companyName: z.string().min(1).optional(),
  companyEmail: z.string().email().or(z.literal("")).optional(),
  companyPhone: z.string().optional(),
  currency: z.enum(["USD", "EUR", "UAH", "GBP", "PLN"]).optional(),
  defaultLanguage: z.enum(["en", "ru"]).optional(),
  paymentConfirmationsRequired: z.number().int().min(1).max(5).optional(),
  requireProofForPayment: z.boolean().optional(),
  allowSelfConfirmation: z.boolean().optional(),
  defaultPaymentDay: z.number().int().min(1).max(28).optional(),
  lateFeePercent: z.number().min(0).max(100).optional(),
  leaseExpiryWarningDays: z.number().int().min(1).max(365).optional(),
});

// Readable by any signed-in user — the client needs currency and the
// confirmation threshold to render payment UI correctly.
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await getSettings());
  })
);

router.put(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const patch = settingsSchema.parse(req.body);
    res.json(await updateSettings(patch));
  })
);

export default router;
