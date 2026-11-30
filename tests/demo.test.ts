import test from "node:test";
import assert from "node:assert/strict";
import { createDemoTransport } from "../src/core/demo-transport.ts";
import { record } from "../src/core/types.ts";
test("demo CRUD and sorting persist across reads within one session", async () => {
  const request = createDemoTransport();
  await request("POST", "/server/group/save", { name: "QA group" });
  let rows = record(await request("GET", "/server/group/fetch")).data as Record<
    string,
    unknown
  >[];
  const created = rows.find((r) => r.name === "QA group")!;
  assert.ok(created.id);
  await request("POST", "/server/group/save", {
    id: created.id,
    name: "QA edited",
  });
  rows = record(await request("GET", "/server/group/fetch")).data as Record<
    string,
    unknown
  >[];
  assert.ok(rows.some((r) => r.name === "QA edited"));
  await request("POST", "/server/group/drop", { id: created.id });
  rows = record(await request("GET", "/server/group/fetch")).data as Record<
    string,
    unknown
  >[];
  assert.equal(
    rows.some((r) => r.id === created.id),
    false,
  );
  await request("POST", "/plan/sort", { ids: [3, 2, 1] });
  const plans = record(await request("GET", "/plan/fetch")).data as Record<
    string,
    unknown
  >[];
  assert.deepEqual(
    plans.map((r) => r.id),
    [3, 2, 1],
  );
});
test("demo status filters follow boolean database semantics and scoped banning", async () => {
  const request = createDemoTransport();
  await request("POST", "/user/ban", { scope: "selected", user_ids: [1048] });
  const page = record(
    await request("POST", "/user/fetch", {
      current: 1,
      pageSize: 100,
      filter: [{ id: "banned", value: "eq:1" }],
    }),
  );
  const rows = page.data as Record<string, unknown>[];
  assert.ok(rows.some((r) => r.id === 1048));
  assert.ok(rows.every((r) => r.banned === true));
  await request("POST", "/user/update", { id: 1048, banned: false });
  const updated = record(
    await request("POST", "/user/fetch", {
      current: 1,
      pageSize: 100,
      filter: [{ id: "id", value: "eq:1048" }],
    }),
  ).data as Record<string, unknown>[];
  assert.equal(updated[0].banned, false);
});
test("each demo transport has isolated data and never invokes fetch", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("Unexpected live request");
  };
  try {
    const first = createDemoTransport(),
      second = createDemoTransport();
    await first("POST", "/server/group/save", { name: "Only first" });
    const rows = record(await second("GET", "/server/group/fetch"))
      .data as Record<string, unknown>[];
    assert.equal(
      rows.some((r) => r.name === "Only first"),
      false,
    );
  } finally {
    globalThis.fetch = original;
  }
});
