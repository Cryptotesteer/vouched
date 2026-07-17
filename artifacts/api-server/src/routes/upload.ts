import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import { supabase } from "../lib/supabase.js";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

const ALLOWED_BUCKETS = ["avatars", "logos"] as const;
type Bucket = (typeof ALLOWED_BUCKETS)[number];

router.post("/upload", upload.single("file"), async (req, res): Promise<void> => {
  const bucket = req.query.bucket as string;

  if (!ALLOWED_BUCKETS.includes(bucket as Bucket)) {
    res.status(400).json({ error: "Invalid bucket. Use 'avatars' or 'logos'" });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  const { mimetype, buffer, originalname } = req.file;

  if (!mimetype.startsWith("image/")) {
    res.status(400).json({ error: "Only image files are allowed" });
    return;
  }

  // Ensure bucket exists and is public.
  // createBucket fails silently if the bucket already exists, so we also call
  // updateBucket to guarantee public access even if the bucket was created private.
  const { error: createErr } = await supabase.storage.createBucket(bucket, { public: true });
  if (createErr) {
    // Bucket likely already exists — make sure it is public regardless.
    await supabase.storage.updateBucket(bucket, { public: true }).catch(() => {});
  }

  const ext = path.extname(originalname) || ".jpg";
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(filename, buffer, { contentType: mimetype, upsert: false });

  if (error) {
    req.log.error({ error }, "Failed to upload to Supabase Storage");
    res.status(500).json({ error: "Failed to store file" });
    return;
  }

  const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filename);
  res.json({ url: publicUrl });
});

export default router;
