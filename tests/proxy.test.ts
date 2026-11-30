import test from "node:test";
import assert from "node:assert/strict";
// The Pages entry is plain ESM so the same streaming handler is exercised here.
const { default: worker } = await import("../public/_worker.js");
test("static requests use the Pages ASSETS binding and missing upstream fails clearly", async () => {
  const asset = await worker.fetch(new Request("https://admin.example.com/"), {
    ASSETS: { fetch: async () => new Response("asset") },
  });
  assert.equal(await asset.text(), "asset");
  const response = await worker.fetch(
    new Request("https://admin.example.com/api/v2/test/plan/fetch"),
    {},
  );
  assert.equal(response.status, 503);
});
test("proxy streams mutation content and authorization, strips cookies and prevents caching", async () => {
  const original = globalThis.fetch;
  let captured: Request | undefined;
  globalThis.fetch = async (request) => {
    captured = request as Request;
    assert.equal(await captured.text(), '{"name":"test"}');
    return new Response("ok", { headers: { "set-cookie": "private=secret" } });
  };
  try {
    const response = await worker.fetch(
      new Request("https://admin.example.com/api/v2/manage/plan/save", {
        method: "POST",
        headers: { Authorization: "Bearer mock", Cookie: "unrelated=1" },
        body: '{"name":"test"}',
      }),
      { XBOARD_API_BASE: "https://backend.example.com" },
    );
    assert.equal(
      captured?.url,
      "https://backend.example.com/api/v2/manage/plan/save",
    );
    assert.equal(captured?.headers.get("Authorization"), "Bearer mock");
    assert.equal(captured?.headers.has("Cookie"), false);
    assert.equal(await response.text(), "ok");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.has("set-cookie"), false);
  } finally {
    globalThis.fetch = original;
  }
});
test("proxy blocks redirect credential forwarding and recursive origins", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(null, {
      status: 302,
      headers: { Location: "https://other.example.com" },
    });
  try {
    const redirected = await worker.fetch(
      new Request("https://admin.example.com/api/v2/manage/plan/fetch"),
      { XBOARD_API_BASE: "https://backend.example.com" },
    );
    assert.equal(redirected.status, 502);
    const recursive = await worker.fetch(
      new Request("https://admin.example.com/api/v2/manage/plan/fetch"),
      { XBOARD_API_BASE: "https://admin.example.com" },
    );
    assert.equal(recursive.status, 503);
  } finally {
    globalThis.fetch = original;
  }
});
