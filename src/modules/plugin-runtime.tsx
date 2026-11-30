import { t as translate } from "../core/i18n.ts";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { Link, NavLink, useParams, useSearchParams } from "react-router-dom";
import { useMemo } from "react";
import { useRuntime } from "../core/runtime";
import { pluginMenuPath, pluginResource } from "../core/plugin-resource";
import { record, type RecordData } from "../core/types";
import { ErrorState, Loading, ResourcePage } from "./resource-page";
import { PageHeading } from "../ui";

function usePlugins() {
  const runtime = useRuntime();
  return useQuery({
    queryKey: ["extensions", "plugins", runtime.session?.mode],
    queryFn: async () =>
      record(await runtime.request("GET", "/plugin/getPlugins")),
  });
}
const enabled = (p: RecordData) =>
  p.is_installed === true && p.is_enabled === true;
export function pluginMenus(
  plugin: RecordData,
): (RecordData & { path: string })[] {
  return (Array.isArray(plugin.admin_menus) ? plugin.admin_menus : [])
    .map(record)
    .flatMap((menu) => {
      try {
        return [{ ...menu, path: pluginMenuPath(menu.path) }];
      } catch {
        return [];
      }
    });
}
export function PluginNavigation() {
  const query = usePlugins();
  const plugins = Array.isArray(query.data?.data)
    ? query.data.data
        .map(record)
        .filter((p) => enabled(p) && pluginMenus(p).length > 0)
    : [];
  return (
    <>
      {plugins.map((plugin) => (
        <div className="nav-section" key={String(plugin.code)}>
          <div className="nav-label">{String(plugin.name ?? plugin.code)}</div>
          <nav>
            {pluginMenus(plugin).map((menu) => (
              <NavLink
                key={menu.path}
                to={`/plugins/${encodeURIComponent(String(plugin.code))}/${menu.path}`}
                title={String(menu.title ?? menu.path)}
                aria-label={String(menu.title ?? menu.path)}
              >
                <Package size={17} />
                <span className="nav-item-label">
                  {String(menu.title ?? menu.path)}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>
      ))}
    </>
  );
}
export function PluginRuntimePage({ notify }: { notify: (s: string) => void }) {
  const params = useParams(),
    [search, setSearch] = useSearchParams();
  const code = params.pluginCode ?? "",
    path = params["*"] ?? "";
  const query = usePlugins();
  const plugin = Array.isArray(query.data?.data)
    ? query.data.data.map(record).find((p) => p.code === code)
    : undefined;
  const raw =
    plugin && Object.hasOwn(record(plugin.admin_crud), path)
      ? record(plugin.admin_crud)[path]
      : undefined;
  const result = useMemo(() => {
    try {
      return {
        spec: raw ? pluginResource(code, path, raw) : null,
        error: null,
      };
    } catch (e) {
      return { spec: null, error: e };
    }
  }, [raw, code, path]);
  if (query.isLoading) return <Loading />;
  if (query.isError)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  if (!plugin || !enabled(plugin))
    return (
      <div className="card empty-state">
        {translate("插件未安装或未启用。")}
        <Link to="/plugins">{translate("返回插件管理")}</Link>
      </div>
    );
  if (result.error)
    return <ErrorState error={result.error} retry={() => query.refetch()} />;
  if (result.spec) {
    const columns = Array.isArray(record(raw).columns)
      ? (record(raw).columns as unknown[]).map(record).filter((c) => c.sortable)
      : [];
    const validSort = columns.some((c) => c.key === search.get("sort_field"))
      ? search.get("sort_field")
      : "";
    const spec = {
      ...result.spec,
      params: {
        ...(validSort
          ? {
              sort_field: validSort,
              sort_order: search.get("sort_order") === "desc" ? "desc" : "asc",
            }
          : {}),
      },
    };
    return (
      <>
        {columns.length > 0 && (
          <div className="list-toolbar">
            <label>
              {translate("排序字段")}
              <select
                value={validSort ?? ""}
                onChange={(e) =>
                  setSearch((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set("sort_field", e.target.value);
                    next.set("page", "1");
                    return next;
                  })
                }
              >
                <option value="">{translate("默认排序")}</option>
                {columns.map((c) => (
                  <option key={String(c.key)} value={String(c.key)}>
                    {String(c.title ?? c.key)}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="button secondary"
              onClick={() =>
                setSearch((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set(
                    "sort_order",
                    prev.get("sort_order") === "desc" ? "asc" : "desc",
                  );
                  next.set("page", "1");
                  return next;
                })
              }
            >
              {search.get("sort_order") === "desc"
                ? translate("降序")
                : translate("升序")}
            </button>
          </div>
        )}
        <ResourcePage key={`${code}:${path}`} spec={spec} notify={notify} />
      </>
    );
  }
  const menu = pluginMenus(plugin).find((m) => m.path === path);
  return (
    <>
      <PageHeading
        eyebrow="PLUGIN"
        title={String(menu?.title ?? plugin.name ?? code)}
        description={String(menu?.description ?? plugin.description ?? "")}
      />
      <div className="card" style={{ padding: 24 }}>
        <p>
          {menu
            ? translate("此菜单未提供可渲染的业务表单。")
            : translate("插件未声明此页面。")}
        </p>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {String(plugin.readme ?? "")}
        </pre>
        <Link className="button secondary" to="/plugins">
          {translate("返回插件管理")}
        </Link>
      </div>
    </>
  );
}
