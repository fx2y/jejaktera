import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getAppPool } from "../db/pools.js";
import { requireProvenance } from "../repositories/repoUtils.js";
import { computeSha256, getObjectKey } from "./hashUtils.js";
import { BUCKETS, s3Client } from "./s3Client.js";

export interface BlobRef {
  sha256: string;
  bytes: number;
  mime: string;
}

export const putBlob = async (
  buf: Buffer,
  mime: string,
  wfUuid: string,
  functionId: number,
): Promise<BlobRef> => {
  const sha256 = computeSha256(buf);
  const key = getObjectKey(sha256);
  const bucket = BUCKETS.blobs;

  // Idempotent S3 put: HEAD then PUT if missing
  try {
    await s3Client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  } catch (error: any) {
    if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
      await s3Client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buf,
          ContentType: mime,
        }),
      );
    } else {
      throw error;
    }
  }

  // App-layer provenance guard: before metadata insert, ensure row exists in dbos.operation_outputs
  await requireProvenance(wfUuid, functionId, {
    allowPendingStep: true,
    pendingFunctionId: functionId,
  });

  // Idempotent DB insert
  await getAppPool().query(
    `insert into blob_ref(sha256, bytes, mime, bucket, object_key, wf_uuid, function_id)
     values($1, $2, $3, $4, $5, $6, $7)
     on conflict (sha256) do nothing`,
    [sha256, buf.length, mime, bucket, key, wfUuid, functionId],
  );

  return {
    sha256,
    bytes: buf.length,
    mime,
  };
};

export const getBlob = async (sha256: string): Promise<Buffer> => {
  const key = getObjectKey(sha256);
  const bucket = BUCKETS.blobs;

  const response = await s3Client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  if (!response.Body) {
    throw new Error(`Blob ${sha256} has no body`);
  }

  return Buffer.from(await response.Body.transformToByteArray());
};
