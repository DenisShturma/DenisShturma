import { NextFunction, Request, Response } from "express";
import { verifyToken } from "../utils/jwt";
import { ApiError } from "./errorHandler";
import { prisma } from "../lib/prisma";

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new ApiError(401, "Missing or invalid authorization header"));
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = verifyToken(token);

    // Re-read role/active from the database on every request rather than
    // trusting the token's embedded claims, so an admin revoking access or
    // changing a role takes effect immediately instead of waiting for the
    // token to expire.
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, role: true, active: true },
    });

    if (!user || !user.active) {
      return next(new ApiError(401, "Invalid or expired token"));
    }

    req.user = { userId: user.id, role: user.role as "ADMIN" | "AGENT" };
    next();
  } catch {
    next(new ApiError(401, "Invalid or expired token"));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") {
    return next(new ApiError(403, "Admin access required"));
  }
  next();
}
