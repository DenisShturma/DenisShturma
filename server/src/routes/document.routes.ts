import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { ApiError } from "../middleware/errorHandler";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { propertyId, leaseId } = req.query as Record<string, string | undefined>;

    const documents = await prisma.document.findMany({
      where: { AND: [propertyId ? { propertyId } : {}, leaseId ? { leaseId } : {}] },
      select: {
        id: true,
        title: true,
        category: true,
        fileName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        propertyId: true,
        leaseId: true,
        uploadedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(documents);
  })
);

router.post(
  "/",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, "No file uploaded");

    const schema = z.object({
      title: z.string().min(1),
      category: z.enum(["CONTRACT", "ID", "INSURANCE", "INSPECTION", "INVOICE", "OTHER"]).optional(),
      propertyId: z.string().optional(),
      leaseId: z.string().optional(),
    });
    const data = schema.parse(req.body);

    if (!data.propertyId && !data.leaseId) {
      throw new ApiError(400, "A document must be attached to a property or a lease");
    }

    const doc = await prisma.document.create({
      data: {
        title: data.title,
        category: data.category ?? "OTHER",
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileData: req.file.buffer,
        size: req.file.size,
        propertyId: data.propertyId,
        leaseId: data.leaseId,
        uploadedById: req.user!.userId,
      },
      select: {
        id: true,
        title: true,
        category: true,
        fileName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        propertyId: true,
        leaseId: true,
      },
    });

    res.status(201).json(doc);
  })
);

router.get(
  "/:id/file",
  asyncHandler(async (req, res) => {
    const doc = await prisma.document.findUniqueOrThrow({ where: { id: req.params.id } });
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(doc.fileName)}"`);
    res.send(Buffer.from(doc.fileData));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.document.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export default router;
