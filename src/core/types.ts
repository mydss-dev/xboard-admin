import { getLanguage } from "./i18n.ts";
import { t as translate } from "./i18n.ts";
export type RecordData = Record<string, unknown>;
export type Method = "GET" | "POST";
export interface Field {
  key: string;
  label: string;
  kind?:
    | "text"
    | "email"
    | "password"
    | "number"
    | "date"
    | "textarea"
    | "boolean"
    | "select"
    | "array"
    | "json"
    | "html";
  required?: boolean;
  group?: string;
  options?: { label: string; value: string | number }[];
  source?: string;
  scale?: number;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  initial?: unknown;
  createOnly?: boolean;
  editOnly?: boolean;
}
export interface Column {
  key: string;
  label: string;
  format?: "money" | "bytes" | "date" | "boolean" | "user" | "status" | "usage";
  options?: Record<string, string>;
}
export interface Action {
  label: string;
  path: string;
  method?: Method;
  danger?: boolean;
  fields?: Field[];
  payload?: RecordData;
  identity?: string;
  hidden?: (row: RecordData) => boolean;
  result?: "text" | "detail" | "file";
  textKey?: string;
}
export interface Resource {
  id: string;
  title: string;
  description: string;
  section: string;
  path: string;
  method?: Method;
  pagination?: "standard" | "gift" | "logs" | "plugin";
  searchKey?: string;
  columns: Column[];
  fields?: Field[];
  create?: string;
  save?: string;
  drop?: string;
  detail?: string;
  identity?: string;
  sortPath?: string;
  actions?: Action[];
  defaults?: RecordData;
  createFields?: Field[];
  readOnly?: boolean;
  params?: RecordData;
  responseKey?: string;
  updateMessage?: string;
}
export interface ListResult {
  rows: RecordData[];
  total: number;
  lastPage: number;
}
export function record(value: unknown): RecordData {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordData)
    : {};
}
export function get(value: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((current, key) => record(current)[key], value);
}
export function set(value: RecordData, path: string, next: unknown) {
  const keys = path.split(".");
  if (
    keys.some((key) => ["__proto__", "prototype", "constructor"].includes(key))
  )
    throw new Error(translate("字段路径无效"));
  let cursor = value;
  keys.forEach((key, i) => {
    if (i === keys.length - 1) cursor[key] = next;
    else {
      cursor[key] = record(cursor[key]);
      cursor = cursor[key] as RecordData;
    }
  });
}
export function text(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object")
    return Array.isArray(value)
      ? value
          .map((v) =>
            typeof v === "object"
              ? String(record(v).name ?? record(v).id ?? "")
              : String(v),
          )
          .join("、")
      : String(record(value).name ?? record(value).email ?? "—");
  return String(value);
}
export function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
export const GiB = 1073741824;
export function bytes(value: unknown) {
  const n = numeric(value);
  if (n === null) return "—";
  const units = ["B", "KB", "GB", "TB"];
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < GiB) return `${(n / 1048576).toFixed(1)} MB`;
  const i = n < GiB * 1024 ? 2 : 3;
  return `${(n / (i === 2 ? GiB : GiB * 1024)).toFixed(1)} ${units[i]}`;
}
export function datetime(value: unknown, onlyDate = false) {
  if (value === null || value === undefined || value === "") return "—";
  const d =
    typeof value === "number" || /^\d+$/.test(String(value))
      ? new Date(Number(value) * 1000)
      : new Date(String(value));
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(getLanguage(), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(!onlyDate ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}
export function decodeList(
  value: unknown,
  resource: Resource,
  pageSize = 20,
): ListResult {
  let envelope = record(value);
  let data = envelope.data;
  if (resource.responseKey) data = get(data, resource.responseKey);
  if (data && !Array.isArray(data) && Array.isArray(record(data).data)) {
    envelope = record(data);
    data = envelope.data;
  }
  if (!Array.isArray(data))
    throw new Error(translate("列表响应格式不符合约定，请检查后端版本。"));
  const rows = data.map(record);
  const pagination = record(envelope.pagination);
  const total = numeric(envelope.total ?? pagination.total) ?? rows.length;
  const lastPage =
    numeric(envelope.last_page ?? pagination.last_page) ??
    Math.max(1, Math.ceil(total / pageSize));
  return { rows, total, lastPage };
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportRows(rows: RecordData[], columns: Column[]): Blob {
  const safe = (v: unknown) =>
    '"' +
    String(v ?? "")
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return new Blob(
    [
      "\uFEFF" +
        [
          columns.map((c) => c.label),
          ...rows.map((r) => columns.map((c) => text(get(r, c.key)))),
        ]
          .map((row) => row.map(safe).join(","))
          .join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
}
