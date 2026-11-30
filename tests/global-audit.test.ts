import test from "node:test";
import assert from "node:assert/strict";
import { dynamicFields } from "../src/core/dynamic-fields.ts";
import { booleanValue, fieldValue } from "../src/core/form-values.ts";
import { formPayload } from "../src/core/form-values.ts";
import { findResource } from "../src/modules/registry.ts";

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
