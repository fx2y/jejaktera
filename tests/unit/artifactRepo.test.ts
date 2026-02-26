import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.fn();

vi.mock("../../apps/api/src/db/pools.js", () => ({
  getAppPool: () => ({
    query: queryMock,
  }),
}));

import { getArtifactById } from "../../apps/api/src/repositories/artifactRepo.js";

describe("artifact repository", () => {
  beforeEach(() => {
    queryMock.mockReset();
  });

  it("prefers v2 artifact rows over legacy rows for the same numeric id", async () => {
    queryMock.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "7", receipt_id: "receipt-v2", root_sha256: "sha-v2" }],
    });

    const artifact = await getArtifactById(7);

    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(queryMock.mock.calls[0]?.[0]).toContain("from artifact");
    expect(artifact).toEqual({
      id: 7,
      receipt_id: "receipt-v2",
      root_sha256: "sha-v2",
      type: undefined,
      title: undefined,
      scope: undefined,
      owner_id: undefined,
      wf_uuid: undefined,
      function_id: Number.NaN,
      doc_id: Number.NaN,
      root_deriv_id: Number.NaN,
    });
  });

  it("falls back to legacy rows when v2 artifact is missing", async () => {
    queryMock.mockResolvedValueOnce({
      rowCount: 0,
      rows: [],
    });
    queryMock.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: "11", receipt_id: "receipt-legacy", receipts_blob_hash: "sha-legacy" }],
    });

    const artifact = await getArtifactById(11);

    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(queryMock.mock.calls[0]?.[0]).toContain("from artifact");
    expect(queryMock.mock.calls[1]?.[0]).toContain("from artifact_legacy");
    expect(artifact).toEqual({
      id: 11,
      receipt_id: "receipt-legacy",
      receipts_blob_hash: "sha-legacy",
      root_sha256: "sha-legacy",
    });
  });

  it("returns null when neither artifact table has the row", async () => {
    queryMock.mockResolvedValueOnce({
      rowCount: 0,
      rows: [],
    });
    queryMock.mockResolvedValueOnce({
      rowCount: 0,
      rows: [],
    });

    await expect(getArtifactById(999)).resolves.toBeNull();
  });
});
