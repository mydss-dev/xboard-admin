import { t as translate } from "./i18n.ts";
import { record, type Resource } from "./types.ts";
import { dynamicFields } from "./dynamic-fields.ts";

export function pluginApiPath(code: string, path: unknown): string {
  if (
    !/^[a-zA-Z0-9_-]+$/.test(code) ||
    typeof path !== "string" ||
    !path.startsWith(`/plugin/${code}/`) ||
    /[?#%\\]/.test(path) ||
    path.split("/").some((p) => p === "." || p === "..")
  )
    throw new Error(translate("插件接口路径无效"));
  if (!/^\/plugin\/[a-zA-Z0-9_/-]+$/.test(path) || path.includes("//"))
    throw new Error(translate("插件接口路径无效"));
  return path;
}
export function pluginMenuPath(value: unknown): string {
  const path = String(value ?? "").replace(/^\/+|\/+$/g, "");
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path))
    throw new Error(translate("插件菜单路径无效"));
  return path;
}
export function pluginResource(
  code: string,
  path: string,
  raw: unknown,
): Resource {
  const schema = record(raw),
    api = record(schema.api),
    actions = record(schema.actions);
  if (!Array.isArray(schema.columns) || !schema.columns.length)
    throw new Error(translate("插件未提供列表字段"));
  const identity = String(schema.id_field ?? "id");
  if (!/^[a-zA-Z0-9_]+$/.test(identity))
    throw new Error(translate("插件记录标识无效"));
  return {
    id: `plugin:${code}:${path}`,
    title: String(schema.title ?? code),
    description: String(schema.description ?? "插件业务管理"),
    section: "插件",
    path: pluginApiPath(code, api.list),
    method: "GET",
    pagination: "plugin",
    identity,
    columns: schema.columns.map((raw) => {
      const c = record(raw),
        options = Array.isArray(c.options)
          ? Object.fromEntries(
              c.options.map((o) => [
                String(record(o).value),
                String(record(o).label),
              ]),
            )
          : undefined;
      return {
        key: String(c.key),
        label: String(c.title ?? c.label ?? c.key),
        format:
          c.type === "datetime"
            ? "date"
            : c.type === "boolean"
              ? "boolean"
              : c.type === "tag"
                ? "status"
                : undefined,
        options,
      };
    }),
    fields: dynamicFields(schema.form),
    create: actions.create === true ? pluginApiPath(code, api.save) : undefined,
    save: actions.edit === true ? pluginApiPath(code, api.save) : undefined,
    drop: actions.delete === true ? pluginApiPath(code, api.delete) : undefined,
    readOnly: !actions.create && !actions.edit && !actions.delete,
  };
}
