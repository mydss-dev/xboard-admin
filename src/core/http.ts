import { getLanguage } from "./i18n.ts";
import { checkedDownload } from "./download.ts";
import { t as translate } from "./i18n.ts";
import { record, type Method, type RecordData } from "./types.ts";
export class ApiError extends Error {
  status: number;
  uncertain: boolean;
  constructor(message: string, status = 0, uncertain = false) {
    super(message);
    this.status = status;
    this.uncertain = uncertain;
  }
}
export interface Connection {
  base: string;
  securePath: string;
  token: () => string | null;
  onUnauthorized?: () => void;
}
export function createHttp(connection: Connection) {
  const origin =
    typeof location === "undefined" ? "http://localhost" : location.origin;
  const base = new URL(connection.base || "/", origin);
  if (
    !["https:", "http:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw new Error(translate("接口地址无效"));
  if (
    connection.securePath &&
    !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(
      connection.securePath.replace(/^\/+|\/+$/g, ""),
    )
  )
    throw new Error(translate("管理路径无效"));
  const secure = connection.securePath.replace(/^\/+|\/+$/g, "");
  return async function request(
    method: Method,
    path: string,
    body: RecordData | FormData | unknown[] = {},
    options: { public?: boolean; blob?: boolean; signal?: AbortSignal } = {},
  ) {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes(".."))
      throw new Error(translate("接口路径无效"));
    if (!options.public && !secure)
      throw new ApiError(translate("请先配置管理路径"));
    const url = new URL(
      base.href.replace(/\/$/, "") +
        "/api/v2" +
        (options.public ? "" : "/" + secure) +
        path,
    );
    const headers = new Headers({ "Content-Language": getLanguage() });
    if (!options.public) {
      const token = connection.token();
      if (!token) throw new ApiError(translate("请先登录管理账户"), 401);
      headers.set("Authorization", token);
    }
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    if (!isForm) headers.set("Content-Type", "application/json");
    if (method === "GET") {
      for (const [key, value] of Object.entries(body)) {
        if (value === undefined || value === null || value === "") continue;
        url.searchParams.set(
          key,
          typeof value === "object" ? JSON.stringify(value) : String(value),
        );
      }
    }
    const signal = options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000);
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body:
          method === "GET"
            ? undefined
            : isForm
              ? (body as FormData)
              : JSON.stringify(body),
        signal,
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(
        method === "POST"
          ? translate("请求结果未确认，请刷新记录核对后再操作，避免重复提交。")
          : translate("网络暂时不可用，请重试。"),
        0,
        method === "POST",
      );
    }
    if (response.status === 401 || response.status === 403) {
      connection.onUnauthorized?.();
      throw new ApiError(
        response.status === 401
          ? translate("登录已过期，请重新登录。")
          : translate("当前账户没有管理权限。"),
        response.status,
      );
    }
    if (
      options.blob &&
      response.ok &&
      !response.headers.get("content-type")?.includes("json")
    ) {
      try {
        return await checkedDownload(await response.blob());
      } catch (e) {
        throw new ApiError(
          e instanceof Error ? e.message : translate("后端未返回 CSV 文件"),
          response.status,
          method === "POST",
        );
      }
    }
    const content = await response.text();
    let value: unknown;
    if (!content && response.ok) return { data: true };
    try {
      value = JSON.parse(content);
    } catch {
      throw new ApiError(
        translate("接口返回了非 JSON 内容，请检查后端地址和代理配置。"),
        response.status,
      );
    }
    const data = record(value);
    if (
      !response.ok ||
      data.status === "fail" ||
      data.success === false ||
      data.data === false
    ) {
      const errors = record(data.errors);
      const first = Object.values(errors).flat()[0];
      throw new ApiError(
        String(first || data.message || "操作失败"),
        response.status,
      );
    }
    if (options.blob)
      throw new ApiError(
        translate("后端未返回 CSV 文件"),
        response.status,
        method === "POST",
      );
    return value;
  };
}
export type Requester = ReturnType<typeof createHttp>;
