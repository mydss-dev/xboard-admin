import type { RecordData } from "./types.ts";
import { t } from "./i18n.ts";
export function userExportParams(
  scope: string,
  params: RecordData,
  selected: unknown[],
): RecordData {
  if (scope === "selected") {
    if (!selected.length) throw new Error(t("请先选择用户"));
    return { scope, user_ids: selected };
  }
  if (scope === "all") return { scope };
  if (scope !== "filtered") throw new Error(t("导出范围无效"));
  return {
    scope,
    filter: params.filter ?? [],
    ...(Array.isArray(params.sort) ? { sort: params.sort } : {}),
  };
}
