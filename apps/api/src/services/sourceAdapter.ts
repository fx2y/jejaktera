export interface SourceContent {
  bytes: Buffer;
  mime: string;
  filename: string;
}

export const resolveSource = async (receiptId: string): Promise<SourceContent> => {
  // Simple deterministic source adapter for Cycle 2
  // Supports:
  // 1. base64:<data>
  // 2. text:<data>
  // 3. Default: treat receiptId as text content

  if (receiptId.startsWith("base64:")) {
    const data = receiptId.slice(7);
    const bytes = Buffer.from(data, "base64");
    return {
      bytes,
      mime: "application/octet-stream",
      filename: `upload-${Date.now()}.bin`,
    };
  }

  if (receiptId.startsWith("text:")) {
    const data = receiptId.slice(5);
    const bytes = Buffer.from(data, "utf8");
    return {
      bytes,
      mime: "text/plain",
      filename: `text-${Date.now()}.txt`,
    };
  }

  // Default fallback for legacy compatibility and simple tests
  const bytes = Buffer.from(receiptId, "utf8");
  return {
    bytes,
    mime: "text/plain",
    filename: `ingest-${Date.now()}.txt`,
  };
};
