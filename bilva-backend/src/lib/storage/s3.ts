import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { serializeMediaValue } from "./mediaKey.js";

let client: S3Client | null = null;
let presignClient: S3Client | null = null;

/** Anonymous GetObject for browser <img> / public media URLs (MinIO local default). */
export const isS3PublicReadEnabled = (): boolean => {
  if (env.S3_PUBLIC_READ === "true") return true;
  if (env.S3_PUBLIC_READ === "false") return false;
  // Auto: MinIO / custom endpoint → public read; real AWS → private unless set.
  return Boolean(env.S3_ENDPOINT);
};

export const getS3 = (): S3Client => {
  if (client) return client;
  const base = {
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    // Browser PUT cannot send SDK checksum headers; keep presigned URLs simple.
    requestChecksumCalculation: "WHEN_REQUIRED" as const,
    responseChecksumValidation: "WHEN_REQUIRED" as const,
  };
  if (env.S3_ENDPOINT) {
    client = new S3Client({
      ...base,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
    });
  } else {
    client = new S3Client({ ...base, forcePathStyle: false });
  }
  return client;
};

/** Signing needs no network access, so this client may target a host only the browser can reach. */
const getPresignS3 = (): S3Client => {
  if (!env.S3_PRESIGN_ENDPOINT) return getS3();
  if (presignClient) return presignClient;
  presignClient = new S3Client({
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    endpoint: env.S3_PRESIGN_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  });
  return presignClient;
};

const s3UploadOrigins = (): string[] => {
  const origins = new Set<string>();
  const add = (url: string) => {
    try {
      origins.add(new URL(url).origin);
    } catch {
      /* ignore invalid */
    }
  };
  add(env.APP_PUBLIC_URL);
  add(env.LINKME_PUBLIC_URL);
  if (env.CORS_ORIGIN && env.CORS_ORIGIN !== "*") {
    for (const part of env.CORS_ORIGIN.split(",")) {
      const trimmed = part.trim();
      if (trimmed) add(trimmed.startsWith("http") ? trimmed : `http://${trimmed}`);
    }
  }
  if (env.NODE_ENV === "development") {
    origins.add("http://localhost:8080");
    origins.add("http://localhost:8090");
    origins.add("http://localhost:5173");
  }
  return [...origins];
};

export const ensureBucketCors = async () => {
  const origins = s3UploadOrigins();
  if (!origins.length) return;
  const s3 = getS3();
  try {
    await s3.send(
      new PutBucketCorsCommand({
        Bucket: env.S3_BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedHeaders: ["*"],
              AllowedMethods: ["GET", "PUT", "HEAD", "POST"],
              AllowedOrigins: origins,
              ExposeHeaders: ["ETag", "x-amz-request-id"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
    logger.info("s3 cors configured", { origins });
  } catch (e) {
    logger.warn("s3 cors setup failed", { err: (e as Error).message });
  }
};

/** Allow anonymous GET so `buildPublicUrl` works in <img src> without signed URLs. */
export const ensureBucketPublicRead = async () => {
  if (!isS3PublicReadEnabled()) {
    logger.info("s3 public read skipped", { reason: "S3_PUBLIC_READ disabled" });
    return;
  }
  const s3 = getS3();
  const policy = {
    Version: "2012-10-17",
    Statement: [
      {
        Sid: "PublicReadGetObject",
        Effect: "Allow",
        Principal: "*",
        Action: ["s3:GetObject"],
        Resource: [`arn:aws:s3:::${env.S3_BUCKET}/*`],
      },
    ],
  };
  try {
    await s3.send(
      new PutBucketPolicyCommand({
        Bucket: env.S3_BUCKET,
        Policy: JSON.stringify(policy),
      }),
    );
    logger.info("s3 public-read policy applied", { bucket: env.S3_BUCKET });
  } catch (e) {
    logger.warn("s3 public-read policy failed", { err: (e as Error).message });
  }
};

export const ensureBucket = async () => {
  const s3 = getS3();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
      logger.info("s3 bucket created", { bucket: env.S3_BUCKET });
    } catch (e) {
      logger.warn("s3 bucket ensure failed", { err: (e as Error).message });
    }
  }
  await ensureBucketCors();
  await ensureBucketPublicRead();
};

export interface PresignUploadInput {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}

export const presignPut = async (input: PresignUploadInput) => {
  const s3 = getPresignS3();
  const cmd = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: input.key,
    ContentType: input.contentType,
  });
  return getSignedUrl(s3, cmd, { expiresIn: input.expiresInSeconds ?? 600 });
};

export const putObject = async (key: string, body: Uint8Array, contentType: string) => {
  await getS3().send(
    new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
  );
};

/** Size and content type of a stored object, or null when it does not exist. */
export const headObject = async (key: string) => {
  try {
    const out = await getS3().send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    return { size: out.ContentLength ?? 0, contentType: out.ContentType ?? "" };
  } catch {
    return null;
  }
};

export const deleteObject = async (key: string) => {
  await getS3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
};

export const presignGet = async (key: string, expiresIn = 3600) => {
  const s3 = getS3();
  const cmd = new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key });
  return getSignedUrl(s3, cmd, { expiresIn });
};

export const buildPublicUrl = (key: string) => {
  const normalized = key.replace(/^\/+/, "");
  if (env.S3_PUBLIC_URL) {
    const base = env.S3_PUBLIC_URL.replace(/\/$/, "");
    // MinIO path-style: public base is often the endpoint root — include bucket.
    if (
      env.S3_ENDPOINT &&
      env.S3_FORCE_PATH_STYLE &&
      !base.endsWith(`/${env.S3_BUCKET}`)
    ) {
      try {
        const pub = new URL(base);
        const ep = new URL(env.S3_ENDPOINT);
        if (pub.host === ep.host) {
          return `${base}/${env.S3_BUCKET}/${normalized}`;
        }
      } catch {
        /* fall through */
      }
    }
    return `${base}/${normalized}`;
  }
  if (env.S3_ENDPOINT) {
    const base = env.S3_ENDPOINT.replace(/\/$/, "");
    if (env.S3_FORCE_PATH_STYLE) {
      return `${base}/${env.S3_BUCKET}/${normalized}`;
    }
    return `${base}/${normalized}`;
  }
  return `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${normalized}`;
};

/** Extract S3 object key from a stored public URL (bucket, CDN, or MinIO). */
export const extractObjectKey = (url: string): string | null => {
  try {
    const u = new URL(url);
    let path = decodeURIComponent(u.pathname.replace(/^\/+/, ""));
    if (!path) return null;

    if (env.S3_PUBLIC_URL) {
      try {
        if (u.host === new URL(env.S3_PUBLIC_URL).host) {
          const bucketPrefix = `${env.S3_BUCKET}/`;
          if (path.startsWith(bucketPrefix)) path = path.slice(bucketPrefix.length);
          return path || null;
        }
      } catch {
        /* ignore */
      }
    }

    const bucketPrefix = `${env.S3_BUCKET}/`;
    if (path.startsWith(bucketPrefix)) {
      path = path.slice(bucketPrefix.length);
    }

    return path || null;
  } catch {
    return null;
  }
};

/** Prefer CDN URL derived from key (updates when S3_PUBLIC_URL changes). */
export const resolvePublicUrl = (file: { key?: string | null; url?: string | null }) =>
  file.key ? buildPublicUrl(file.key) : serializeMediaValue(file.url) ?? "";
