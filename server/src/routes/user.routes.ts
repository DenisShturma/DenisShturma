import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";

const router = Router();
router.use(requireAuth);

const ROLES = ["ADMIN", "AGENT"] as const;

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(ROLES).optional(),
  phone: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(ROLES).optional(),
  phone: z.string().optional().nullable(),
  avatarColor: z.string().optional(),
  active: z.boolean().optional(),
});

const resetPasswordSchema = z.object({
  password: z.string().min(8),
});

const AVATAR_COLORS = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#db2777", "#0891b2", "#65a30d"];

function pickAvatarColor(index: number) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

async function countActiveAdmins(excludeUserId?: string) {
  return prisma.user.count({
    where: { role: "ADMIN", active: true, id: excludeUserId ? { not: excludeUserId } : undefined },
  });
}

// Any authenticated user can see the team roster (needed for assignment
// context); only admins get the fields relevant to managing access.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === "ADMIN";
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarColor: true,
        createdAt: true,
        phone: isAdmin,
        active: isAdmin,
        _count: isAdmin
          ? { select: { clients: true, properties: true, leases: true, deals: true } }
          : undefined,
      },
      orderBy: { name: "asc" },
    });
    res.json(users);
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists");
    }

    const userCount = await prisma.user.count();
    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role ?? "AGENT",
        phone: data.phone,
        avatarColor: pickAvatarColor(userCount),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        avatarColor: true,
        active: true,
        createdAt: true,
      },
    });

    res.status(201).json(user);
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = updateUserSchema.parse(req.body);
    const target = await prisma.user.findUniqueOrThrow({ where: { id: req.params.id } });

    // Guard against locking everyone out: don't let the last active admin
    // demote or deactivate themselves (or anyone else remove the last one).
    const losesAdmin = target.role === "ADMIN" && (data.role === "AGENT" || data.active === false);
    if (losesAdmin) {
      const remaining = await countActiveAdmins(target.id);
      if (remaining === 0) {
        throw new ApiError(409, "At least one active administrator must remain.");
      }
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        avatarColor: true,
        active: true,
        createdAt: true,
      },
    });

    res.json(user);
  })
);

router.post(
  "/:id/reset-password",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { password } = resetPasswordSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id: req.params.id }, data: { passwordHash } });
    res.status(204).send();
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.userId) {
      throw new ApiError(400, "You cannot delete your own account.");
    }

    const target = await prisma.user.findUniqueOrThrow({ where: { id: req.params.id } });
    if (target.role === "ADMIN") {
      const remaining = await countActiveAdmins(target.id);
      if (remaining === 0) {
        throw new ApiError(409, "At least one active administrator must remain.");
      }
    }

    try {
      await prisma.user.delete({ where: { id: req.params.id } });
    } catch (err: any) {
      // Foreign key violation: this user still owns clients, properties,
      // leases, etc. Deactivating (not deleting) is the right move then.
      if (err?.code === "P2003") {
        throw new ApiError(
          409,
          "This user still owns records (clients, properties, leases, or deals). Deactivate the account instead of deleting it."
        );
      }
      throw err;
    }

    res.status(204).send();
  })
);

export default router;
