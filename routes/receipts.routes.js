// routes/receipts.routes.js

const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { addReceipt, deleteReceipt, listReceipts } = require("../services/receiptService");

const router = express.Router();

const uploadDir = path.resolve("./uploads/receipts");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ext && ext.length <= 6 ? ext : "";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const name = `receipt-${stamp}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
    cb(null, name);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype.startsWith("image/") ||
      file.mimetype === "application/pdf";
    cb(ok ? null : new Error("Only images or PDF files are allowed"), ok);
  }
});

router.post("/", requireAuth, requireRole(["OWNER", "ADMIN"]), upload.single("receipt"), async (req, res) => {
  if (!req.file) {
    return res.redirect("/dashboard?receiptError=missing");
  }

  const receipt = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    originalName: req.file.originalname,
    filePath: `/uploads/receipts/${req.file.filename}`,
    uploadedAt: new Date().toISOString()
  };

  addReceipt(receipt);
  res.redirect("/receipts?receipt=uploaded");
});

router.get("/", requireAuth, async (req, res) => {
  const receipts = listReceipts(100);
  res.render("receipts/list", {
    receipts,
    receipt: req.query.receipt,
    receiptError: req.query.receiptError
  });
});

router.post("/:id/delete", requireAuth, requireRole(["OWNER", "ADMIN"]), (req, res) => {
  const removed = deleteReceipt(req.params.id);
  if (removed && removed.filePath) {
    const diskPath = path.resolve(`.${removed.filePath}`);
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
  }
  res.redirect("/receipts?receipt=deleted");
});

module.exports = router;
