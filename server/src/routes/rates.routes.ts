import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { getNbuRates } from "../lib/nbuRates";

const router = Router();
router.use(requireAuth);

// Today's official NBU exchange rates (UAH per USD/EUR/PLN), cached server-side.
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await getNbuRates());
  })
);

export default router;
