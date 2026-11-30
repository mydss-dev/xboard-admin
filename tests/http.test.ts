import test from "node:test";
import assert from "node:assert/strict";
import { createHttp, ApiError } from "../src/core/http.ts";
test("live client keeps authorization exact and encodes list filters in GET requests", async () => {
  const original = globalThis.fetch;
  let target = "",
    request: RequestInit | undefined;
  globalThis.fetch = async (url, init) => {
    target = String(url);
    request = init;
    return Response.json({ data: [] });
  };
  try {
    await createHttp({
      base: "https://api.example.com",
      securePath: "manage",
      token: () => "Bearer mock",
    })("GET", "/plan/fetch", { filter: [{ id: "name", value: "a&b" }] });
    assert.equal(new URL(target).pathname, "/api/v2/manage/plan/fetch");
    assert.equal(
      new Headers(request?.headers).get("Authorization"),
      "Bearer mock",
    );
    assert.deepEqual(JSON.parse(new URL(target).searchParams.get("filter")!), [
      { id: "name", value: "a&b" },
    ]);
    assert.equal(request?.cache, "no-store");
  } finally {
    globalThis.fetch = original;
  }
});
test("public login does not attach a previous account authorization", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_, init) => {
    assert.equal(new Headers(init?.headers).has("Authorization"), false);
    return Response.json({ data: { auth_data: "Bearer test" } });
  };
  try {
    await createHttp({
      base: "https://api.example.com",
      securePath: "manage",
      token: () => "old",
    })(
      "POST",
      "/passport/auth/login",
      { email: "demo@example.com", password: "TEST-ONLY" },
      { public: true },
    );
  } finally {
    globalThis.fetch = original;
  }
});
test("401 and 403 clear auth; validation failures preserve the session", async () => {
  const original = globalThis.fetch;
  let cleared = 0;
  const request = createHttp({
    base: "https://api.example.com",
    securePath: "manage",
    token: () => "mock",
    onUnauthorized: () => cleared++,
  });
  try {
    for (const status of [401, 403]) {
      globalThis.fetch = async () =>
        Response.json({ message: "no" }, { status });
      await assert.rejects(request("GET", "/plan/fetch"), ApiError);
    }
    assert.equal(cleared, 2);
    globalThis.fetch = async () =>
      Response.json({ errors: { email: ["邮箱已存在"] } }, { status: 422 });
    await assert.rejects(request("POST", "/user/update", {}), /邮箱已存在/);
    assert.equal(cleared, 2);
  } finally {
    globalThis.fetch = original;
  }
});
test("network mutations are never automatically retried and report an uncertain result", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error("network");
  };
  try {
    await assert.rejects(
      createHttp({
        base: "https://api.example.com",
        securePath: "manage",
        token: () => "mock",
      })("POST", "/user/generate", {}),
      (e) => e instanceof ApiError && e.uncertain,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("HTML fallback and explicit business failures do not count as success", async () => {
  const original = globalThis.fetch;
  const request = createHttp({
    base: "https://api.example.com",
    securePath: "manage",
    token: () => "mock",
  });
  try {
    globalThis.fetch = async () => new Response("<html>login</html>");
    await assert.rejects(request("GET", "/plan/fetch"), /非 JSON/);
    globalThis.fetch = async () =>
      Response.json({ status: "fail", message: "失败" });
    await assert.rejects(request("POST", "/plan/save", {}), /失败/);
  } finally {
    globalThis.fetch = original;
  }
});
