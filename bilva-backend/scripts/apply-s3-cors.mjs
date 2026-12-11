import { S3Client, PutBucketCorsCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.S3_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});

const origins = [
  "http://localhost:8080",
  "http://localhost:8090",
  "http://localhost:5173",
];

await s3.send(
  new PutBucketCorsCommand({
    Bucket: process.env.S3_BUCKET,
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

console.log("S3 CORS applied for:", origins.join(", "));
