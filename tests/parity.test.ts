import test from "node:test";
import assert from "node:assert/strict";
import {
  pluginApiPath,
  pluginMenuPath,
  pluginResource,
} from "../src/core/plugin-resource.ts";
import { userExportParams } from "../src/core/user-export.ts";
import { queryParams } from "../src/core/list-params.ts";
import { createDemoTransport } from "../src/core/demo-transport.ts";
import { record } from "../src/core/types.ts";
import { getLanguage, setLanguage, t } from "../src/core/i18n.ts";
import { createHttp, ApiError } from "../src/core/http.ts";
import { checkedDownload } from "../src/core/download.ts";
test("CSV scopes cannot accidentally expand a selection; filter sorting keeps the controller array contract", () => {
  const input = {
    current: 2,
    pageSize: 20,
    filter: [{ id: "banned", value: "eq:0" }],
    sort: [{ id: "balance", desc: true }],
  };
  assert.deepEqual(userExportParams("selected", input, [3, 8]), {
    scope: "selected",
    user_ids: [3, 8],
  });
  assert.throws(() => userExportParams("selected", input, []));
  assert.deepEqual(userExportParams("all", input, [3]), { scope: "all" });
  assert.deepEqual(userExportParams("filtered", input, []), {
    scope: "filtered",
    filter: input.filter,
    sort: input.sort,
  });
  assert.throws(() => userExportParams("unknown", input, []));
});
test("plugin descriptors cannot forward administrator credentials outside their own endpoint namespace", () => {
  for (const path of [
    "https://example.com/",
    "//evil.test/",
    "/plugin/other/list",
    "/plugin/example/../user/update",
    "/plugin/example/%2e%2e/foo",
    "/plugin/example/list?x=1",
    "/plugin/example//list",
  ])
    assert.throws(() => pluginApiPath("example", path));
  assert.equal(
    pluginApiPath("example", "/plugin/example/records/fetch"),
    "/plugin/example/records/fetch",
  );
  assert.throws(() => pluginMenuPath("../../users"));
});
test("plugin schema respects action permissions, record identity and controller pagination", () => {
  const spec = pluginResource("example", "records", {
    title: "Records",
    id_field: "record_id",
    api: { list: "/plugin/example/fetch", save: "/plugin/example/save" },
    columns: [{ key: "record_id", title: "ID" }],
    form: { name: { label: "Name", type: "string", required: true } },
    actions: { create: true, edit: false, delete: false },
  });
  assert.equal(spec.identity, "record_id");
  assert.equal(spec.create, "/plugin/example/save");
  assert.equal(spec.save, undefined);
  assert.equal(spec.drop, undefined);
  assert.deepEqual(
    queryParams(
      { ...spec, params: { sort_field: "record_id", sort_order: "desc" } },
      2,
      20,
      "abc",
      "",
      "",
    ),
    {
      sort_field: "record_id",
      sort_order: "desc",
      current: 2,
      pageSize: 20,
      search: "abc",
    },
  );
});
test("generated CSV comes from the same successful creation; isolated plugin writes round trip", async () => {
  const api = createDemoTransport();
  const csv = await api(
    "POST",
    "/user/generate",
    {
      email_prefix: "parity",
      email_suffix: "example.com",
      password: "test-only-password",
      generate_count: 2,
      download_csv: true,
    },
    { blob: true },
  );
  assert.ok(csv instanceof Blob);
  assert.match(await csv.text(), /parity1@example.com/);
  await api("POST", "/plugin/example/records/save", {
    domain: "created.example",
    requests: 3,
  });
  let result = record(
    await api("GET", "/plugin/example/records/fetch", { search: "created" }),
  );
  assert.equal(result.total, 1);
  const row = record((result.data as unknown[])[0]);
  await api("POST", "/plugin/example/records/save", { ...row, requests: 9 });
  result = record(
    await api("GET", "/plugin/example/records/fetch", { search: "created" }),
  );
  assert.equal(record((result.data as unknown[])[0]).requests, 9);
  await api("POST", "/plugin/example/records/delete", { id: row.id });
  assert.equal(
    record(
      await api("GET", "/plugin/example/records/fetch", { search: "created" }),
    ).total,
    0,
  );
  assert.equal(
    record(await createDemoTransport()("GET", "/plugin/example/records/fetch"))
      .total,
    1,
  );
});
test("language switches translate UI labels without changing source labels and update locale state", () => {
  try {
    setLanguage("en-US");
    assert.equal(getLanguage(), "en-US");
    assert.notEqual(t("用户管理"), "用户管理");
    setLanguage("ru-RU");
    assert.notEqual(t("用户管理"), "用户管理");
    assert.equal(t("user-defined-value"), "user-defined-value");
  } finally {
    setLanguage("zh-CN");
  }
});
test("download checks reject JSON/HTML disguised as CSV and preserve valid BOM CSV", async () => {
  for (const value of [
    '{"message":"failed"}',
    "<!DOCTYPE html><html>error</html>",
    '[{"error":true}]',
  ])
    await assert.rejects(() =>
      checkedDownload(new Blob([value], { type: "application/octet-stream" })),
    );
  const csv = new Blob(["\uFEFFemail,id\na@example.com,1"], {
    type: "text/csv",
  });
  assert.equal(await checkedDownload(csv), csv);
});
test("successful create without a CSV is uncertain, never automatically retried, and uses selected locale", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    setLanguage("en-US");
    globalThis.fetch = async (_url, init) => {
      calls++;
      assert.equal(new Headers(init?.headers).get("Content-Language"), "en-US");
      return new Response('{"data":true}', {
        headers: { "content-type": "application/json" },
      });
    };
    const api = createHttp({
      base: "https://backend.example",
      securePath: "admin",
      token: () => "test",
    });
    await assert.rejects(
      () =>
        api("POST", "/user/generate", { download_csv: true }, { blob: true }),
      (e) => e instanceof ApiError && e.uncertain,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    setLanguage("zh-CN");
  }
});
test("forced plan synchronization only changes users subscribed to that plan", async () => {
  const api = createDemoTransport();
  const users = record(
    await api("POST", "/user/fetch", { current: 1, pageSize: 100 }),
  ).data as Record<string, unknown>[];
  const before = structuredClone(users);
  const planId = users[0].plan_id;
  await api("POST", "/plan/save", {
    id: planId,
    force_update: true,
    transfer_enable: 7,
    group_id: 99,
    speed_limit: 10,
    device_limit: 2,
  });
  const after = record(
    await api("POST", "/user/fetch", { current: 1, pageSize: 100 }),
  ).data as Record<string, unknown>[];
  for (const row of after) {
    const old = before.find((u) => u.id === row.id)!;
    assert.equal(
      row.transfer_enable,
      old.plan_id === planId ? 7 * 1073741824 : old.transfer_enable,
    );
    assert.deepEqual(row.invite_user, old.invite_user);
  }
});
