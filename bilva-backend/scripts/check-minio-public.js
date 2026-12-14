import { ensureBucket, buildPublicUrl, getS3, isS3PublicReadEnabled } from "../src/lib/storage/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../src/lib/config/env.js";
async function main() {
    console.log("endpoint", env.S3_ENDPOINT, "bucket", env.S3_BUCKET, "publicRead", isS3PublicReadEnabled());
    await ensureBucket();
    const key = "usr_test/fil_test/healthcheck.txt";
    const s3 = getS3();
    await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: "ok", ContentType: "text/plain" }));
    const url = buildPublicUrl(key);
    console.log("publicUrl", url);
    const res = await fetch(url);
    console.log("GET status", res.status, "body", (await res.text()).slice(0, 50));
    const userKey = "usr_yxPRVh7Fg2pemKVC/fil_VRX8u54cwvbgk8rE/HK7Svk1bYAAGIV7.jfif";
    const userUrl = buildPublicUrl(userKey);
    console.log("userUrl", userUrl);
    const res2 = await fetch(userUrl);
    console.log("user image GET", res2.status, res2.headers.get("content-type"));
    // Presigned PUT → public GET round-trip
    const { presignPut } = await import("../src/lib/storage/s3.js");
    const uploadKey = "usr_test/fil_uploadcheck/ping.txt";
    const putUrl = await presignPut({ key: uploadKey, contentType: "text/plain" });
    const put = await fetch(putUrl, {
        method: "PUT",
        body: "ping",
        headers: { "Content-Type": "text/plain" },
    });
    console.log("presigned PUT", put.status);
    const getAfterPut = await fetch(buildPublicUrl(uploadKey));
    console.log("GET after PUT", getAfterPut.status, await getAfterPut.text());
}
main().catch((e) => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=check-minio-public.js.map