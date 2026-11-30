import test from "node:test";
import assert from "node:assert/strict";
import {
  fieldValue,
  formPayload,
  settingsChanges,
} from "../src/core/form-values.ts";
import { GiB, decodeList, set, type Field } from "../src/core/types.ts";
import { queryParams } from "../src/core/list-params.ts";
import {
  findResource,
  resources,
  userPayload,
} from "../src/modules/registry.ts";
import { dynamicFields } from "../src/core/dynamic-fields.ts";
test("user updates preserve inviter unless explicitly cleared", () => {
  assert.equal(
    userPayload(
      { balance: 12 },
      { invite_user: { email: "parent@example.com" } },
    ).invite_user_email,
    "parent@example.com",
  );
  assert.equal(
    userPayload(
      { invite_user_email: "" },
      { invite_user: { email: "parent@example.com" } },
    ).invite_user_email,
    "",
  );
  assert.equal(userPayload({ banned: false }, {}).invite_user_email, "");
});
test("display GB converts to integer bytes; user money stays yuan; order money converts to cents", () => {
  const fields: Field[] = [
    { key: "transfer_enable", label: "流量", kind: "number", scale: GiB },
    { key: "balance", label: "余额", kind: "number" },
    { key: "total_amount", label: "金额", kind: "number", scale: 100 },
  ];
  assert.equal(fieldValue(fields[0], { transfer_enable: 128 * GiB }), 128);
  const payload = formPayload(
    fields,
    { transfer_enable: 1.5, balance: 19.99, total_amount: 19.99 },
    {},
  );
  assert.equal(payload.transfer_enable, 1.5 * GiB);
  assert.equal(payload.balance, 19.99);
  assert.equal(payload.total_amount, 1999);
});
test("nested price edits preserve other periods and source objects", () => {
  const original = { prices: { monthly: 49, yearly: 499, custom_period: 888 } };
  const output = formPayload(
    [{ key: "prices.monthly", label: "月付", kind: "number" }],
    { "prices.monthly": "59" },
    original,
  );
  assert.deepEqual(output.prices, {
    monthly: 59,
    yearly: 499,
    custom_period: 888,
  });
  assert.equal(original.prices.monthly, 49);
});
test("settings confirmation includes only actual edits, not normalized defaults", () => {
  const fields: Field[] = [
    { key: "app_name", label: "站点名称" },
    { key: "force_https", label: "HTTPS", kind: "boolean" },
    { key: "missing", label: "可选配置", kind: "boolean" },
  ];
  const original = { app_name: "Litchi", force_https: 0 };
  const values = Object.fromEntries(
    fields.map((f) => [f.key, fieldValue(f, original)]),
  );
  const payload = formPayload(
    fields,
    { ...values, app_name: "Changed" },
    original,
  );
  assert.deepEqual(settingsChanges(fields, payload, original), {
    app_name: "Changed",
  });
});
test("existing null values keep inheritance instead of applying creation defaults", () => {
  assert.equal(
    fieldValue(
      {
        key: "reset_traffic_method",
        label: "重置方式",
        initial: 0,
        kind: "select",
      },
      { reset_traffic_method: null },
    ),
    "",
  );
  assert.equal(
    fieldValue(
      {
        key: "reset_traffic_method",
        label: "重置方式",
        initial: 0,
        kind: "select",
      },
      {},
    ),
    0,
  );
});
test("blank optional passwords are omitted; creation password remains required", () => {
  assert.deepEqual(
    formPayload(
      [{ key: "password", label: "密码", kind: "password" }],
      { password: "" },
      {},
    ),
    {},
  );
  assert.throws(
    () =>
      formPayload(
        [{ key: "password", label: "密码", kind: "password", required: true }],
        { password: "" },
        {},
      ),
    /填写/,
  );
  assert.throws(
    () =>
      formPayload(
        [{ key: "password", label: "密码", kind: "password" }],
        { password: "short" },
        {},
      ),
    /8/,
  );
});
test("source choices retain string gateway names and numeric entity IDs", () => {
  const output = formPayload(
    [
      {
        key: "payment",
        label: "网关",
        kind: "select",
        source: "payment-methods",
      },
      { key: "plan_id", label: "套餐", kind: "select", source: "plans" },
    ],
    { payment: "alipay", plan_id: "2" },
    {},
  );
  assert.equal(output.payment, "alipay");
  assert.equal(output.plan_id, 2);
});
test("bad JSON, out-of-range numbers and invalid dates are rejected before submitting", () => {
  assert.throws(
    () =>
      formPayload(
        [{ key: "config", label: "配置", kind: "json" }],
        { config: "{" },
        {},
      ),
    /格式/,
  );
  assert.throws(
    () =>
      formPayload(
        [{ key: "discount", label: "折扣", kind: "number", max: 100 }],
        { discount: 101 },
        {},
      ),
    /100/,
  );
  assert.throws(
    () =>
      formPayload(
        [{ key: "expired_at", label: "到期", kind: "date" }],
        { expired_at: "invalid" },
        {},
      ),
    /有效时间/,
  );
});
test("pagination conventions match backend controllers", () => {
  assert.deepEqual(queryParams(findResource("users")!, 2, 20, "123", "", ""), {
    current: 2,
    pageSize: 20,
    filter: [{ id: "id", value: "eq:123" }],
  });
  assert.deepEqual(
    queryParams(findResource("gift-codes")!, 2, 20, "", "", ""),
    { page: 2, per_page: 20 },
  );
  assert.deepEqual(queryParams(findResource("audit")!, 2, 20, "", "", ""), {
    current: 2,
    page_size: 20,
  });
  assert.deepEqual(
    queryParams(findResource("orders")!, 1, 20, "", "0", "2").filter,
    [
      { id: "status", value: "eq:0" },
      { id: "user_id", value: "eq:2" },
    ],
  );
});
test("list decoder preserves top-level and nested pagination totals", () => {
  const spec = findResource("users")!;
  assert.equal(
    decodeList({ data: [{ id: 1 }], total: 81, last_page: 5 }, spec).total,
    81,
  );
  assert.equal(
    decodeList(
      { data: [{ id: 1 }], pagination: { total: 81, last_page: 5 } },
      spec,
    ).lastPage,
    5,
  );
  assert.throws(() => decodeList({ data: true }, spec), /格式/);
});
test("registry contains unique routes and correct irreversible action contracts", () => {
  assert.equal(new Set(resources.map((r) => r.id)).size, resources.length);
  assert.equal(
    findResource("users")!.actions!.find((a) => a.label === "启用账户")!.path,
    "/user/update",
  );
  assert.ok(
    findResource("plans")!.fields!.some(
      (f) => f.key === "prices.reset_traffic",
    ),
  );
  assert.equal(
    findResource("gift-codes")!.actions![0].payload!.action,
    "disable",
  );
});
test("dynamic plugin schema normalizes booleans, secrets and option maps", () => {
  const fields = dynamicFields({
    enabled: { label: "启用", type: "switch", value: true },
    api_secret: { label: "密钥", type: "input" },
    region: { type: "select", options: { hk: "香港", jp: "日本" } },
  });
  assert.equal(fields[0].kind, "boolean");
  assert.equal(fields[1].kind, "password");
  assert.deepEqual(fields[2].options?.[0], { value: "hk", label: "香港" });
});
test("untrusted field paths cannot mutate object prototypes", () => {
  assert.throws(() => set({}, "__proto__.polluted", true), /无效/);
  assert.equal(({} as { polluted?: boolean }).polluted, undefined);
});
