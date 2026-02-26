import { createHash } from "node:crypto";

export const computeSha256 = (buf: Buffer): string => {
  return createHash("sha256").update(buf).digest("hex");
};

export const getObjectKey = (sha256: string): string => {
  return `${sha256.slice(0, 2)}/${sha256}`;
};
