import test from "node:test";
import assert from "node:assert/strict";
import { dynamicFields } from "../src/core/dynamic-fields.ts";
import { booleanValue, fieldValue } from "../src/core/form-values.ts";
import { formPayload } from "../src/core/form-values.ts";
import { findResource } from "../src/modules/registry.ts";
import { creationDownload } from "../src/core/creation-download.ts";
import { createDemoTransport } from "../src/core/demo-transport.ts";
import { record } from "../src/core/types.ts";
import { checkedDownload } from "../src/core/download.ts";

test("gateway and plugin schemas honor explicit password fields regardless of their name", () => {
  const [field] = dynamicFields({
    credential: { type: "password", label: "Credential" },
  });
  assert.equal(field.kind, "password");
  assert.equal(
    dynamicFields([{ field_name: "credential", field_type: "password" }])[0]
      .kind,
    "password",
  );
});

test("nested gateway switches agree with top-level forms for persisted string and numeric flags", () => {
  for (const value of [false, 0, "0", "false", "", null, undefined]) {
    assert.equal(booleanValue(value), false);
    assert.equal(
      fieldValue(
        { key: "enabled", label: "Enabled", kind: "boolean" },
        { enabled: value },
      ),
      false,
    );
  }
  for (const value of [true, 1, "1", "true"])
    assert.equal(booleanValue(value), true);
});

test("gift code edit rejects usage counts beyond the backend limit before a mutation", () => {
  const field = findResource("gift-codes")!.fields!.find(
    (f) => f.key === "max_usage",
  )!;
  assert.throws(() => formPayload([field], { max_usage: 1001 }, {}));
  assert.deepEqual(formPayload([field], { max_usage: 1000 }, {}), {
    max_usage: 1000,
  });
});

test("coupon and gift creation downloads contain exactly the newly generated batch and persist once", async () => {
  await assert.rejects(() =>
    checkedDownload(new Blob([], { type: "text/csv" })),
  );
  assert.equal(
    creationDownload("coupons", { generate_count: null }),
    undefined,
  );
  assert.equal(
    creationDownload("coupons", { generate_count: 2 }),
    "generated-coupons.csv",
  );
  assert.equal(
    creationDownload("gift-codes", { download_csv: true }),
    "generated-gift-codes.csv",
  );
  const api = createDemoTransport();
  for (const [path, listPath, body, field] of [
    [
      "/coupon/generate",
      "/coupon/fetch",
      { name: "Audit batch", generate_count: 2 },
      "generate_count",
    ],
    [
      "/gift-card/generate-codes",
      "/gift-card/codes",
      { template_id: 1, count: 3, download_csv: true },
      "count",
    ],
  ] as const) {
    const before = record(
      await api("POST", listPath, { current: 1, pageSize: 100, per_page: 100 }),
    );
    const csv = await api("POST", path, body, { blob: true });
    assert.ok(csv instanceof Blob);
    const lines = (await csv.text()).trim().split("\n");
    assert.equal(lines.length, Number(body[field]) + 1);
    const after = record(
      await api("POST", listPath, { current: 1, pageSize: 100, per_page: 100 }),
    );
    assert.equal(
      Number(after.total) - Number(before.total),
      Number(body[field]),
    );
    const data = after.data as Record<string, unknown>[];
    for (const code of lines.slice(1))
      assert.ok(data.some((r) => r.code === code));
  }
});
