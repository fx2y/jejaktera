import { S3Client } from "@aws-sdk/client-s3";
import { env } from "../config/env.js";

export const s3Client = new S3Client({
  endpoint: env.s3.endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.s3.accessKeyId,
    secretAccessKey: env.s3.secretAccessKey,
  },
});

export const BUCKETS = {
  blobs: env.s3.bucket,
  receipts: "receipts",
  tmp: "tmp",
};
