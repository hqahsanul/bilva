import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requireFromBackend = createRequire(path.join(ROOT, "bilva-backend", "package.json"));
const {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  ListObjectsV2Command,
} = requireFromBackend("@aws-sdk/client-s3");

const endpoint = process.env.S3_ENDPOINT || "http://72.60.200.42:8900";
const bucket = process.env.S3_BUCKET || "bilva";
const accessKeyId = process.env.S3_ACCESS_KEY_ID || "bilva";
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || "bilwa_minio_change_me";
const prefix = (process.env.S3_PREFIX || "media/sri-bilva-ecomm").replace(/\/$/, "");
const sourceRoot = process.env.UPLOAD_SRC || path.join(ROOT, "Sri Bilva - eComm");

const client = new S3Client({
  region: "us-east-1",
  endpoint,
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  return (
    {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".svg": "image/svg+xml",
      ".pdf": "application/pdf",
      ".json": "application/json",
    }[ext] || "application/octet-stream"
  );
}

async function ensureBucket() {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    console.log(`Created bucket: ${bucket}`);
  }
}

async function main() {
  if (!fs.existsSync(sourceRoot)) throw new Error(`Source missing: ${sourceRoot}`);
  await ensureBucket();
  const files = walk(sourceRoot);
  console.log(`Uploading ${files.length} files from ${sourceRoot}`);
  console.log(`Target: ${endpoint}/${bucket}/${prefix}/`);
  let ok = 0;
  for (const file of files) {
    const rel = path.relative(sourceRoot, file).split(path.sep).join("/");
    const Key = `${prefix}/${rel}`;
    const Body = fs.readFileSync(file);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key,
        Body,
        ContentType: contentType(file),
      }),
    );
    ok += 1;
    console.log(`[${ok}/${files.length}] ${Key} (${Body.length} bytes)`);
  }
  const listed = await client.send(
    new ListObjectsV2Command({ Bucket: bucket, Prefix: `${prefix}/` }),
  );
  console.log(`Done. Objects under ${prefix}/: ${(listed.Contents || []).length}`);
  console.log(`Public base: ${endpoint}/${bucket}/${prefix}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
