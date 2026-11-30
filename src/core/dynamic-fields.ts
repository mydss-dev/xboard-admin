import { record, type Field } from "./types.ts";
export function dynamicFields(schema: unknown): Field[] {
  const entries = Array.isArray(schema)
    ? schema.map(
        (item, i) =>
          [
            String(record(item).field_name ?? record(item).name ?? i),
            item,
          ] as const,
      )
    : Object.entries(record(schema));
  return entries.map(([key, value]) => {
    const item = record(value),
      type = String(item.type ?? item.field_type ?? "text");
    const kind: Field["kind"] = ["switch", "boolean"].includes(type)
      ? "boolean"
      : ["number", "input_number"].includes(type)
        ? "number"
        : type === "select"
          ? "select"
          : ["textarea", "html"].includes(type)
            ? "textarea"
            : type === "password" ||
                /password|secret|token|private_key/i.test(key)
              ? "password"
              : "text";
    const rawOptions = item.options ?? item.select_options;
    const options = Array.isArray(rawOptions)
      ? rawOptions.map((o) =>
          typeof o === "object"
            ? {
                label: String(
                  record(o).label ?? record(o).name ?? record(o).value,
                ),
                value: String(record(o).value ?? record(o).id),
              }
            : { label: String(o), value: String(o) },
        )
      : Object.entries(record(rawOptions)).map(([value, label]) => ({
          value,
          label: String(label),
        }));
    return {
      key,
      label: String(item.label ?? item.field_label ?? item.title ?? key),
      kind,
      required: Boolean(item.required ?? item.field_required),
      options: kind === "select" ? options : undefined,
      hint: String(item.description ?? item.placeholder ?? ""),
      initial: item.value ?? item.default ?? item.default_value,
    };
  });
}
