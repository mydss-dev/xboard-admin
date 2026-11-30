import type { Resource, RecordData } from "./types.ts";
export function queryParams(
  spec: Resource,
  page: number,
  size: number,
  search: string,
  status: string,
  userId: string,
): RecordData {
  const params: RecordData = { ...spec.params };
  if (spec.pagination === "plugin") {
    params.current = page;
    params.pageSize = size;
    if (search) params.search = search;
    return params;
  }
  if (spec.pagination === "gift" || spec.pagination === "logs") {
    params.page = page;
    params.per_page = size;
  } else if (spec.pagination) {
    params.current = page;
    params.pageSize = size;
  }
  const filters: RecordData[] = [];
  if (spec.id === "audit") {
    params.page_size = size;
    delete params.pageSize;
    return params;
  }
  if (search && spec.searchKey) {
    if (spec.pagination === "logs") params[spec.searchKey] = search;
    else if (spec.id === "users" && /^\d+$/.test(search))
      filters.push({ id: "id", value: "eq:" + search });
    else filters.push({ id: spec.searchKey, value: search });
  }
  if (status !== "") {
    if (spec.id === "tickets") params.status = Number(status);
    else
      filters.push({
        id: spec.id === "users" ? "banned" : "status",
        value:
          spec.id === "users" || spec.id === "orders" ? "eq:" + status : status,
      });
  }
  if (userId) filters.push({ id: "user_id", value: "eq:" + userId });
  if (filters.length) params.filter = filters;
  return params;
}
