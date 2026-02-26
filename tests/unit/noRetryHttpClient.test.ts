import { NoRetryHttpClient } from "../../apps/api/src/services/noRetryHttpClient.js";

describe("NoRetryHttpClient", () => {
  it("issues a single request and returns parsed JSON", async () => {
    let calls = 0;
    const fakeFetch: typeof fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const client = new NoRetryHttpClient(fakeFetch);
    const result = await client.getJson<{ ok: boolean }>("http://localhost/test");

    expect(result.ok).toBe(true);
    expect(calls).toBe(1);
  });
});
