import { t as translate } from "./i18n.ts";
import { get, set, type Field, type RecordData } from "./types.ts";
export function booleanValue(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}
export function fieldValue(field: Field, row: RecordData): unknown {
  const existing = get(row, field.key);
  let value = existing === undefined ? (field.initial ?? "") : (existing ?? "");
  if (field.kind === "date") {
    if (!value) return "";
    const date = new Date(
      typeof value === "number" ? value * 1000 : String(value),
    );
    if (Number.isNaN(date.getTime())) return "";
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  if (field.kind === "json")
    return value === "" ? "" : JSON.stringify(value, null, 2);
  if (field.kind === "array") return Array.isArray(value) ? value : [];
  if (field.kind === "boolean") return booleanValue(value);
  if (field.scale && value !== "") return Number(value) / field.scale;
  return value;
}
export function formPayload(
  fields: Field[],
  values: RecordData,
  original: RecordData,
): RecordData {
  const payload: RecordData = {};
  for (const field of fields) {
    let value = values[field.key];
    if (
      (field.kind === "text" || field.kind === "email" || !field.kind) &&
      typeof value === "string"
    )
      value = value.trim();
    if (
      field.kind === "number" &&
      value !== "" &&
      value !== null &&
      value !== undefined
    ) {
      const shown = Number(value);
      if (field.min !== undefined && shown < field.min)
        throw new Error(
          translate("{0} 不能小于 {1}", [field.label, field.min]),
        );
      if (field.max !== undefined && shown > field.max)
        throw new Error(
          translate("{0} 不能大于 {1}", [field.label, field.max]),
        );
      if (!field.scale && field.step === 1 && !Number.isInteger(shown))
        throw new Error(translate("{0} 必须为整数", [field.label]));
    }
    if (
      field.kind === "email" &&
      value &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))
    )
      throw new Error(translate("{0} 格式不正确", [field.label]));
    if (field.key === "password" && value && String(value).length < 8)
      throw new Error(translate("{0} 至少需要 8 个字符", [field.label]));
    if (field.kind === "password" && !value) {
      if (field.required)
        throw new Error(translate("请填写{0}", [field.label]));
      continue;
    }
    if (field.kind === "json") {
      if (value === "") {
        value = null;
      } else {
        try {
          value = JSON.parse(String(value));
        } catch {
          throw new Error(
            translate("{0} 的格式不正确，请检查。", [field.label]),
          );
        }
      }
    } else if (field.kind === "date")
      value = value
        ? Math.floor(new Date(String(value)).getTime() / 1000)
        : null;
    else if (field.kind === "number")
      value =
        value === ""
          ? null
          : field.scale
            ? Math.round(Number(value) * field.scale)
            : Number(value);
    else if (field.kind === "select") {
      const option = field.options?.find(
        (o) => String(o.value) === String(value),
      );
      value = option
        ? option.value
        : field.source && value !== ""
          ? /^\d+$/.test(String(value))
            ? Number(value)
            : String(value)
          : value === ""
            ? null
            : value;
    }
    if (
      field.required &&
      (value === null ||
        value === undefined ||
        value === "" ||
        (Array.isArray(value) && !value.length))
    )
      throw new Error(translate("请填写{0}", [field.label]));
    if (
      field.kind === "number" &&
      value !== null &&
      !Number.isFinite(Number(value))
    )
      throw new Error(translate("{0} 必须是有效数字", [field.label]));
    if (
      field.kind === "date" &&
      value !== null &&
      !Number.isFinite(Number(value))
    )
      throw new Error(translate("{0} 不是有效时间", [field.label]));
    const root = field.key.split(".")[0];
    if (
      !(root in payload) &&
      typeof original[root] === "object" &&
      original[root] !== null
    )
      payload[root] = structuredClone(original[root]);
    set(payload, field.key, value);
  }
  return payload;
}
export function settingsChanges(
  fields: Field[],
  payload: RecordData,
  original: RecordData,
): RecordData {
  const baseline = formPayload(
    fields,
    Object.fromEntries(fields.map((f) => [f.key, fieldValue(f, original)])),
    original,
  );
  return Object.fromEntries(
    Object.entries(payload).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(baseline[key]),
    ),
  );
}
