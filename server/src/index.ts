import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import clientRoutes from "./routes/client.routes";
import propertyRoutes from "./routes/property.routes";
import dealRoutes from "./routes/deal.routes";
import taskRoutes from "./routes/task.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import leaseRoutes from "./routes/lease.routes";
import utilityBillRoutes from "./routes/utilityBill.routes";
import documentRoutes from "./routes/document.routes";
import providerRoutes from "./routes/provider.routes";
import settingsRoutes from "./routes/settings.routes";
import statsRoutes from "./routes/stats.routes";
import buildingRoutes from "./routes/building.routes";
import ratesRoutes from "./routes/rates.routes";
import exportRoutes from "./routes/export.routes";
import templateRoutes from "./routes/template.routes";
import companyRoutes from "./routes/company.routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    exposedHeaders: ["Content-Disposition"],
  })
);
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/deals", dealRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/leases", leaseRoutes);
app.use("/api/utility-bills", utilityBillRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/buildings", buildingRoutes);
app.use("/api/rates", ratesRoutes);
app.use("/api/export", exportRoutes);
app.use("/api/templates", templateRoutes);
app.use("/api/companies", companyRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CRM API listening on http://localhost:${PORT}`);
});
