import { t as translate } from "../core/i18n.ts";
import { ApiError } from "../core/http";
import { creationDownload } from "../core/creation-download";
import { UserExportDialog } from "./user-export-dialog";
import { queryParams } from "../core/list-params";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import DOMPurify from "dompurify";
import {
  ArrowDownToLine,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
  Users,
  Check,
} from "lucide-react";
import { useRuntime } from "../core/runtime";
import {
  bytes,
  datetime,
  decodeList,
  downloadBlob,
  exportRows,
  get,
  numeric,
  record,
  text,
  type Action,
  type Column,
  type Field,
  type RecordData,
  type Resource,
} from "../core/types";
import { userPayload, findResource, protocols } from "./registry";
import { FormEditor } from "../components/form";
import { Avatar, Badge, Empty, Modal, PageHeading, Traffic } from "../ui";

function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}
export function ResourcePage({
  spec,
  notify,
}: {
  spec: Resource;
  notify: (message: string) => void;
}) {
  const runtime = useRuntime(),
    queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    size = 20;
  const search = params.get("q") || "";
  const query = useDebounced(search),
    status = params.get("status") || "",
    userId = params.get("user_id") || "";
  const [editor, setEditor] = useState<RecordData | null>(null),
    [sorting, setSorting] = useState(false),
    [exporting, setExporting] = useState(false),
    [menuRow, setMenuRow] = useState<RecordData | null>(null),
    [creating, setCreating] = useState(false),
    [action, setAction] = useState<{ action: Action; row: RecordData } | null>(
      null,
    ),
    [detail, setDetail] = useState<RecordData | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [operationError, setOperationError] = useState("");
  const mutationLatch = useRef(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const identity = spec.identity ?? "id";
  const patch = (updates: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(updates).forEach(([key, value]) => {
          if (value === null || value === "") next.delete(key);
          else next.set(key, value);
        });
        return next;
      },
      { replace: true },
    );
  const requestParams = queryParams(spec, page, size, query, status, userId);
  if (spec.id === "orders" && params.get("commission") === "1")
    requestParams.is_commission = true;
  if (spec.id === "users" && params.get("inviter_id"))
    requestParams.filter = [
      ...(Array.isArray(requestParams.filter) ? requestParams.filter : []),
      { id: "invite_user_id", value: "eq:" + params.get("inviter_id") },
    ];
  if (spec.id === "users")
    for (const key of ["plan_id", "group_id"])
      if (params.get(key))
        requestParams.filter = [
          ...(Array.isArray(requestParams.filter) ? requestParams.filter : []),
          { id: key, value: "eq:" + params.get(key) },
        ];
  if (spec.id === "users" && params.get("sort"))
    requestParams.sort = [
      {
        id:
          params.get("sort") === "balance"
            ? "balance"
            : params.get("sort") === "traffic"
              ? "total_used"
              : "id",
        desc: true,
      },
    ];
  const list = useQuery({
    queryKey: ["records", runtime.session?.mode, spec.id, requestParams],
    queryFn: async ({ signal }) =>
      decodeList(
        await runtime.request(spec.method ?? "GET", spec.path, requestParams, {
          signal,
        }),
        spec,
        size,
      ),
  });
  let rows = list.data?.rows ?? [];
  if (spec.id === "nodes" && params.get("type"))
    rows = rows.filter((r) => r.type === params.get("type"));
  if (!spec.pagination && query)
    rows = rows.filter((r) =>
      spec.columns.some((c) =>
        text(get(r, c.key)).toLowerCase().includes(query.toLowerCase()),
      ),
    );
  const total = spec.pagination ? (list.data?.total ?? 0) : rows.length;
  const view = spec.pagination
      ? rows
      : rows.slice((page - 1) * size, page * size),
    lastPage = spec.pagination
      ? (list.data?.lastPage ?? 1)
      : Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => {
    if (list.data && page > lastPage)
      patch({ page: String(Math.max(1, lastPage)) });
  }, [page, lastPage, list.data]);
  const selectedRows = view.filter((r) =>
    selected.includes(String(r[identity])),
  );
  async function refresh() {
    try {
      await queryClient.invalidateQueries({ queryKey: ["records"] });
      await queryClient.invalidateQueries({ queryKey: ["options"] });
    } catch {
      notify(translate("操作已提交，列表刷新失败，请重新读取核对。"));
    }
  }
  async function save(payload: RecordData) {
    const path = creating ? spec.create : spec.save;
    if (!path) throw new Error(translate("当前模块不支持这项操作"));
    let body = { ...payload };
    if (!creating && editor) {
      body[identity] = editor[identity];
      if (spec.id === "users") body = userPayload(body, editor);
    }
    const csvName = creating ? creationDownload(spec.id, body) : undefined;
    const csv = Boolean(csvName);
    let result;
    try {
      result = await runtime.request("POST", path, body, { blob: csv });
    } catch (e) {
      if (csv && e instanceof ApiError && e.uncertain) {
        setEditor(null);
        setCreating(false);
        await refresh();
        notify(translate("创建结果未确认，请刷新核对，避免重复创建。"));
        return;
      }
      throw e;
    }
    if (csv && result instanceof Blob && !result.type.includes("json"))
      downloadBlob(result, csvName!);
    setEditor(null);
    setCreating(false);
    notify(
      runtime.session?.mode === "demo"
        ? translate("演示数据已保存")
        : translate("已保存，正在刷新记录"),
    );
    await refresh();
  }
  async function openEditor(row: RecordData) {
    setOperationError("");
    try {
      let current = row;
      if (spec.detail) {
        current = record(
          record(
            await runtime.request(
              spec.id === "knowledge" || spec.id === "mail-templates"
                ? "GET"
                : "POST",
              spec.detail,
              { [identity]: row[identity] },
            ),
          ).data,
        );
      }
      if (spec.id === "users")
        current = {
          ...current,
          invite_user_email: record(current.invite_user).email ?? "",
        };
      setCreating(false);
      setEditor(
        spec.id === "plans" ? { ...current, force_update: false } : current,
      );
    } catch (e) {
      setOperationError(
        e instanceof Error ? e.message : translate("无法读取详情"),
      );
    }
  }
  async function showDetail(row: RecordData) {
    setOperationError("");
    try {
      const response = spec.detail
        ? await runtime.request(
            spec.id === "knowledge" || spec.id === "mail-templates"
              ? "GET"
              : "POST",
            spec.detail,
            { [identity]: row[identity] },
          )
        : { data: row };
      setDetail(record(response).data as RecordData);
    } catch (e) {
      setOperationError(e instanceof Error ? e.message : translate("读取失败"));
    }
  }
  async function runAction(fields: RecordData = {}) {
    if (!action || mutationLatch.current) return;
    mutationLatch.current = true;
    setBusy(true);
    setOperationError("");
    try {
      const item = action.action;
      const key = item.identity ?? identity;
      const body: RecordData = { ...item.payload, ...fields };
      if (item.path === "/user/ban" || item.path === "/user/sendMail") {
        body.user_ids ??= [action.row.id];
        body.scope = "selected";
      } else body[key] = action.row[key] ?? action.row[identity];
      if (item.path === "/user/update")
        Object.assign(body, userPayload(body, action.row));
      if (item.path === "/server/manage/update" && "show" in body)
        body.show = Number(Boolean(body.show));
      if (item.path === "/server/manage/batchUpdate")
        for (const key of Object.keys(fields))
          if (fields[key] === null || fields[key] === "") delete body[key];
      const path = item.path.replace(
        "{id}",
        encodeURIComponent(String(action.row.id)),
      );
      const result = await runtime.request(item.method ?? "POST", path, body, {
        blob: item.result === "file",
      });
      setAction(null);
      if (item.result === "file") {
        if (!(result instanceof Blob))
          throw new Error(translate("导出响应格式错误"));
        downloadBlob(
          result,
          spec.id + "-export-" + new Date().toISOString().slice(0, 10) + ".txt",
        );
        notify(translate("导出文件已下载"));
      } else if (item.result) {
        const data = record(result).data;
        if (item.result === "text")
          setDetail({
            [item.label]: get(data, item.textKey ?? "command") ?? data,
          });
        else setDetail({ 记录: data });
      } else {
        notify(translate("操作已完成"));
        await refresh();
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : translate("操作失败");
      setOperationError(message);
      throw e;
    } finally {
      mutationLatch.current = false;
      setBusy(false);
    }
  }
  const columns = spec.columns.filter(
    (c, i) => i === 0 || !hiddenColumns.includes(c.key),
  );
  const exportPage = () => {
    downloadBlob(
      exportRows(selectedRows.length ? selectedRows : view, columns),
      `${spec.id}-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    notify(
      translate("已导出{0}记录", [selectedRows.length ? "所选" : "当前页"]),
    );
  };
  const rowActions = (row: RecordData): ReactNode => (
    <button
      className="icon-button"
      aria-label={translate("管理{0}", [
        text(row.name ?? row.email ?? row.title ?? row[identity]),
      ])}
      onClick={() => setMenuRow(row)}
    >
      <Ellipsis size={19} />
    </button>
  );
  return (
    <>
      <PageHeading
        eyebrow={spec.section}
        title={translate(spec.title)}
        description={translate(spec.description)}
      >
        {spec.sortPath && (
          <button
            className="button secondary"
            onClick={() => setSorting(true)}
            disabled={!rows.length}
          >
            {translate("调整排序")}
          </button>
        )}
        <button
          className="button secondary"
          onClick={() => list.refetch()}
          disabled={list.isFetching}
        >
          <RefreshCw size={15} className={list.isFetching ? "spin" : ""} />
          {translate("刷新")}
        </button>
        <button
          className="button secondary"
          onClick={() =>
            spec.id === "users" ? setExporting(true) : exportPage()
          }
          disabled={spec.id !== "users" && !view.length}
        >
          <ArrowDownToLine size={15} />
          {spec.id === "users"
            ? translate("导出用户")
            : translate("导出当前页")}
        </button>
        {spec.create && (
          <button
            className="button primary"
            onClick={() => {
              setCreating(true);
              setEditor({ ...spec.defaults });
            }}
          >
            <Plus size={16} />
            {translate("新建")}
          </button>
        )}
      </PageHeading>
      <section className="card resource-list">
        {selectedRows.length > 0 && (
          <div className="selection-bar">
            <Check size={16} />
            <strong>
              {translate("已选择")}
              {selectedRows.length} {translate("条")}
            </strong>
            <button onClick={exportPage}>{translate("导出所选")}</button>
            {spec.id === "users" && (
              <button
                onClick={() =>
                  setAction({
                    action: {
                      label: "禁用所选账户",
                      path: "/user/ban",
                      danger: true,
                      payload: {
                        scope: "selected",
                        user_ids: selectedRows.map((r) => r.id),
                      },
                    },
                    row: {
                      name: translate("{0} 位用户", [selectedRows.length]),
                    },
                  })
                }
              >
                {translate("禁用所选")}
              </button>
            )}
            {spec.id === "nodes" && (
              <>
                <button
                  onClick={() =>
                    setAction({
                      action: {
                        label: "批量修改节点",
                        path: "/server/manage/batchUpdate",
                        fields: [
                          {
                            key: "show",
                            label: "显示状态",
                            kind: "select",
                            options: [
                              { value: 0, label: "隐藏" },
                              { value: 1, label: "显示" },
                            ],
                          },
                          {
                            key: "enabled",
                            label: "启用状态",
                            kind: "select",
                            options: [
                              { value: 0, label: "停用" },
                              { value: 1, label: "启用" },
                            ],
                          },
                        ],
                        payload: { ids: selectedRows.map((r) => r.id) },
                      },
                      row: {
                        name: translate("{0} 个节点", [selectedRows.length]),
                      },
                    })
                  }
                >
                  {translate("批量修改")}
                </button>
                <button
                  onClick={() =>
                    setAction({
                      action: {
                        label: "批量重置节点流量",
                        path: "/server/manage/batchResetTraffic",
                        danger: true,
                        payload: { ids: selectedRows.map((r) => r.id) },
                      },
                      row: {
                        name: translate("{0} 个节点", [selectedRows.length]),
                      },
                    })
                  }
                >
                  {translate("批量重置流量")}
                </button>
                <button
                  onClick={() =>
                    setAction({
                      action: {
                        label: "批量删除节点",
                        path: "/server/manage/batchDelete",
                        danger: true,
                        payload: { ids: selectedRows.map((r) => r.id) },
                      },
                      row: {
                        name: translate("{0} 个节点", [selectedRows.length]),
                      },
                    })
                  }
                >
                  {translate("批量删除")}
                </button>
              </>
            )}
            <button onClick={() => setSelected([])}>
              {translate("取消选择")}
            </button>
          </div>
        )}
        <div className="list-toolbar">
          <div className="resource-summary">
            <span className="stat-icon blue">
              <Users size={17} />
            </span>
            <div>
              <strong>
                {list.isLoading
                  ? translate("正在读取…")
                  : translate("{0} 条记录", [total])}
              </strong>
              <small>
                {runtime.session?.mode === "demo"
                  ? translate("独立演示数据")
                  : translate("来自已连接的管理后台")}
              </small>
            </div>
          </div>
          <div className="resource-filters">
            {spec.searchKey ||
            !spec.pagination ||
            spec.pagination === "plugin" ? (
              <label className="search-input">
                <Search size={16} />
                <input
                  aria-label={translate("搜索{0}", [translate(spec.title)])}
                  placeholder={
                    spec.id === "users"
                      ? translate("搜索用户邮箱或 ID…")
                      : translate("搜索{0}", [translate(spec.title)]) + "…"
                  }
                  value={search}
                  onChange={(e) => {
                    patch({ q: e.target.value, page: null });
                    setSelected([]);
                  }}
                />
              </label>
            ) : null}
            {["users", "orders", "tickets"].includes(spec.id) && (
              <select
                aria-label={translate("状态筛选")}
                value={status}
                onChange={(e) => {
                  patch({ status: e.target.value, page: null });
                  setSelected([]);
                }}
              >
                <option value="">{translate("全部状态")}</option>
                {spec.id === "users" ? (
                  <>
                    <option value="0">{translate("账户正常")}</option>
                    <option value="1">{translate("账户禁用")}</option>
                  </>
                ) : spec.id === "tickets" ? (
                  <>
                    <option value="0">{translate("待处理")}</option>
                    <option value="1">{translate("已关闭")}</option>
                  </>
                ) : (
                  <>
                    <option value="0">{translate("待支付")}</option>
                    <option value="3">{translate("已完成")}</option>
                    <option value="2">{translate("已取消")}</option>
                  </>
                )}
              </select>
            )}
          </div>
        </div>
        <div className="resource-secondary-toolbar">
          {spec.id === "users" && (
            <>
              <FilterLookup
                source="plans"
                label={translate("订阅套餐")}
                value={params.get("plan_id") || ""}
                change={(v) => {
                  patch({ plan_id: v, page: null });
                  setSelected([]);
                }}
              />
              <FilterLookup
                source="groups"
                label={translate("权限组")}
                value={params.get("group_id") || ""}
                change={(v) => {
                  patch({ group_id: v, page: null });
                  setSelected([]);
                }}
              />
              <select
                aria-label={translate("用户排序")}
                value={params.get("sort") || ""}
                onChange={(e) => patch({ sort: e.target.value, page: null })}
              >
                <option value="">{translate("最新注册")}</option>
                <option value="balance">{translate("余额从高到低")}</option>
                <option value="traffic">{translate("已用流量从高到低")}</option>
              </select>
            </>
          )}
          {spec.id === "nodes" && (
            <select
              aria-label={translate("节点协议筛选")}
              value={params.get("type") || ""}
              onChange={(e) => patch({ type: e.target.value, page: null })}
            >
              <option value="">{translate("全部协议")}</option>
              {Object.entries(protocols).map(([value, label]) => (
                <option key={value} value={value}>
                  {translate(label)}
                </option>
              ))}
            </select>
          )}
          <details className="column-menu">
            <summary className="button secondary">
              {translate("显示列")}
            </summary>
            <div className="column-popover">
              <strong>{translate("自定义显示列")}</strong>
              {spec.columns.slice(1).map((c) => (
                <label key={c.key}>
                  <input
                    type="checkbox"
                    checked={!hiddenColumns.includes(c.key)}
                    onChange={(e) =>
                      setHiddenColumns((current) =>
                        e.target.checked
                          ? current.filter((k) => k !== c.key)
                          : [...current, c.key],
                      )
                    }
                  />
                  {translate(c.label)}
                </label>
              ))}
            </div>
          </details>
        </div>
        {userId && (
          <div className="filter-summary">
            {translate("正在查看用户 ID")}
            {userId} {translate("的记录")}
            <button
              className="text-link"
              onClick={() => patch({ user_id: null, page: null })}
            >
              {translate("清除筛选")}
            </button>
          </div>
        )}
        {operationError && !action && (
          <div role="alert" className="inline-error">
            <TriangleAlert size={17} />
            {operationError}
          </div>
        )}
        {list.isError ? (
          <ErrorState error={list.error} retry={() => list.refetch()} />
        ) : list.isLoading ? (
          <Loading />
        ) : !view.length ? (
          <Empty
            title={translate("暂无匹配记录")}
            description={
              query || status
                ? translate("请调整搜索或筛选条件。")
                : translate("当前还没有记录。")
            }
          />
        ) : (
          <>
            <div className="table-scroll resource-desktop">
              <table>
                <thead>
                  <tr>
                    <th className="check-cell">
                      <input
                        aria-label={translate("选择本页")}
                        type="checkbox"
                        checked={
                          view.length > 0 &&
                          view.every((r) =>
                            selected.includes(String(r[identity])),
                          )
                        }
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? view.map((r) => String(r[identity]))
                              : [],
                          )
                        }
                      />
                    </th>
                    {columns.map((c) => (
                      <th key={c.key}>{translate(c.label)}</th>
                    ))}
                    <th className="action-cell">{translate("操作")}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.map((row, index) => (
                    <tr key={String(row[identity] ?? index)}>
                      <td className="check-cell">
                        <input
                          aria-label={translate("选择记录{0}", [row[identity]])}
                          type="checkbox"
                          checked={selected.includes(String(row[identity]))}
                          onChange={(e) =>
                            setSelected((current) =>
                              e.target.checked
                                ? [...current, String(row[identity])]
                                : current.filter(
                                    (id) => id !== String(row[identity]),
                                  ),
                            )
                          }
                        />
                      </td>
                      {columns.map((column, i) => (
                        <td key={column.key}>
                          {i === 0 ? (
                            <button
                              className="record-title"
                              onClick={() => showDetail(row)}
                            >
                              <Cell row={row} column={column} />
                            </button>
                          ) : (
                            <Cell row={row} column={column} />
                          )}
                        </td>
                      ))}
                      <td className="action-cell">{rowActions(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="resource-mobile">
              {view.map((row, i) => (
                <article key={String(row[identity] ?? i)}>
                  <div className="resource-mobile-heading">
                    <button onClick={() => showDetail(row)}>
                      <Cell row={row} column={columns[0]} />
                    </button>
                    {rowActions(row)}
                  </div>
                  <dl>
                    {columns.slice(1).map((c) => (
                      <div key={c.key}>
                        <dt>{translate(c.label)}</dt>
                        <dd>
                          <Cell row={row} column={c} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          </>
        )}
        <div className="table-footer">
          <span>
            {translate("共")}
            {total} {translate("条")}
            {selectedRows.length > 0 && (
              <>
                {" "}
                {translate("· 已选择")}
                {selectedRows.length} {translate("条")}
              </>
            )}
          </span>
          <div className="pagination">
            <button
              className="icon-button"
              aria-label={translate("上一页")}
              disabled={page === 1 || list.isFetching}
              onClick={() => {
                patch({ page: String(page - 1) });
                setSelected([]);
              }}
            >
              <ChevronLeft size={17} />
            </button>
            <span className="page-number">
              {page} <span>/ {Math.max(1, lastPage)}</span>
            </span>
            <button
              className="icon-button"
              aria-label={translate("下一页")}
              disabled={page >= lastPage || list.isFetching}
              onClick={() => {
                patch({ page: String(page + 1) });
                setSelected([]);
              }}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
      {menuRow && (
        <Modal
          title={translate("管理记录")}
          description={text(
            menuRow.email ?? menuRow.name ?? menuRow.title ?? menuRow[identity],
          )}
          onClose={() => setMenuRow(null)}
        >
          <div className="record-actions">
            {spec.fields && spec.save && (
              <button
                onClick={() => {
                  openEditor(menuRow);
                  setMenuRow(null);
                }}
              >
                {translate("编辑资料")}
                <ArrowRight size={14} />
              </button>
            )}
            <button
              onClick={() => {
                showDetail(menuRow);
                setMenuRow(null);
              }}
            >
              {translate("查看详情")}
              <ArrowRight size={14} />
            </button>
            {(spec.actions ?? [])
              .filter((a) => !a.hidden?.(menuRow))
              .map((a) => (
                <button
                  key={a.path + a.label}
                  className={a.danger ? "danger-text" : ""}
                  onClick={() => {
                    setOperationError("");
                    setAction({ action: a, row: menuRow });
                    setMenuRow(null);
                  }}
                >
                  {translate(a.label)}
                  <ArrowRight size={14} />
                </button>
              ))}
            {spec.drop && (
              <button
                className="danger-text"
                onClick={() => {
                  setOperationError("");
                  setAction({
                    action: {
                      label: "删除记录",
                      path: spec.drop!,
                      danger: true,
                    },
                    row: menuRow,
                  });
                  setMenuRow(null);
                }}
              >
                {translate("删除记录")}
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </Modal>
      )}
      {exporting && (
        <UserExportDialog
          params={requestParams}
          selected={selectedRows.map((r) => r.id)}
          close={() => setExporting(false)}
          notify={notify}
        />
      )}
      {sorting && (
        <SortDialog
          spec={spec}
          rows={list.data?.rows ?? []}
          close={() => setSorting(false)}
          saved={async () => {
            setSorting(false);
            notify(translate("排序已保存"));
            await refresh();
          }}
        />
      )}
      {editor && (
        <Modal
          title={creating ? "新建" + spec.title : "编辑" + spec.title}
          description={spec.updateMessage ?? "核对信息后保存。"}
          onClose={() => {
            setEditor(null);
            setCreating(false);
          }}
          drawer
        >
          <FormEditor
            key={String(editor[identity] ?? "new")}
            fields={
              creating
                ? (spec.createFields ?? spec.fields ?? []).filter(
                    (f) => !f.editOnly,
                  )
                : (spec.fields ?? []).filter((f) => !f.createOnly)
            }
            initial={editor}
            onSave={save}
            onCancel={() => {
              setEditor(null);
              setCreating(false);
            }}
            label={creating ? translate("确认创建") : translate("保存更改")}
          />
        </Modal>
      )}
      {action && (
        <Modal
          title={translate(action.action.label)}
          description={`${runtime.session?.mode === "demo" ? translate("演示操作") : translate("此操作将提交到已连接的后台")} · ${text(action.row.email ?? action.row.name ?? action.row.trade_no ?? action.row[identity])}`}
          onClose={() => !busy && setAction(null)}
        >
          {action.action.fields ? (
            <FormEditor
              fields={action.action.fields}
              initial={action.row}
              onSave={runAction}
              onCancel={() => setAction(null)}
              label={translate("确认提交")}
            />
          ) : (
            <>
              <div className="modal-body">
                <div
                  className={`callout ${action.action.danger ? "danger-callout" : ""}`}
                >
                  <ShieldCheck size={20} />
                  <p>
                    {action.action.danger
                      ? translate(
                          "此操作可能影响账户、订阅或关联业务，请确认后继续。",
                        )
                      : translate("确认执行这项操作？")}
                  </p>
                </div>
                {operationError && (
                  <p className="error-text" role="alert">
                    {operationError}
                  </p>
                )}
              </div>
              <div className="modal-actions">
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => setAction(null)}
                >
                  {translate("取消")}
                </button>
                <button
                  disabled={busy}
                  className={`button ${action.action.danger ? "danger" : "primary"}`}
                  onClick={() => runAction().catch(() => {})}
                >
                  {busy ? (
                    <LoaderCircle size={15} className="spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  {translate("确认执行")}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {detail && (
        <Modal
          title={spec.title + "详情"}
          description={translate("查看当前记录及关联信息")}
          onClose={() => setDetail(null)}
          drawer
        >
          <div className="drawer-body">
            {spec.id === "users" && (
              <div className="detail-related">
                <Link
                  className="button secondary"
                  to={`/orders?user_id=${detail.id}`}
                  onClick={() => setDetail(null)}
                >
                  {translate("TA 的订单")}
                  <ArrowRight size={14} />
                </Link>
                <Link
                  className="button secondary"
                  to={`/users?q=${encodeURIComponent(String(detail.id))}`}
                  onClick={() => setDetail(null)}
                >
                  {translate("返回用户")}
                </Link>
              </div>
            )}
            <DataView data={detail} fields={spec.fields} columns={columns} />
            {spec.id === "tickets" && Number(detail.status) !== 1 && (
              <button
                className="button primary"
                onClick={() => {
                  setAction({ action: spec.actions![0], row: detail });
                  setDetail(null);
                }}
              >
                {translate("回复工单")}
              </button>
            )}
          </div>
          <div className="drawer-footer">
            <ShieldCheck size={14} />
            <span>
              {runtime.session?.mode === "demo"
                ? translate("演示记录")
                : translate("当前后台记录")}
            </span>
            {spec.save && (
              <button
                className="button primary"
                onClick={() => {
                  setDetail(null);
                  openEditor(detail);
                }}
              >
                {translate("编辑资料")}
              </button>
            )}
            <button
              className="button secondary"
              onClick={() => setDetail(null)}
            >
              {translate("关闭")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function FilterLookup({
  source,
  label,
  value,
  change,
}: {
  source: string;
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  const runtime = useRuntime();
  const spec = findResource(source)!;
  const query = useQuery({
    queryKey: ["filter-options", runtime.session?.mode, source],
    queryFn: async () =>
      record(
        await runtime.request(spec.method ?? "GET", spec.path, {
          current: 1,
          pageSize: 1000,
        }),
      ).data,
  });
  const rows = Array.isArray(query.data) ? query.data.map(record) : [];
  return (
    <select
      aria-label={label + "筛选"}
      value={value}
      disabled={query.isLoading}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">
        {query.isError ? label + "读取失败" : "全部" + label}
      </option>
      {rows.map((row) => (
        <option key={String(row.id)} value={String(row.id)}>
          {text(row.name)}
        </option>
      ))}
    </select>
  );
}
function SortDialog({
  spec,
  rows,
  close,
  saved,
}: {
  spec: Resource;
  rows: RecordData[];
  close: () => void;
  saved: () => Promise<void>;
}) {
  const runtime = useRuntime();
  const [order, setOrder] = useState(rows),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const move = (index: number, delta: number) =>
    setOrder((current) => {
      const copy = [...current];
      [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
      return copy;
    });
  async function submit() {
    if (busy || !spec.sortPath) return;
    setBusy(true);
    setError("");
    try {
      await runtime.request(
        "POST",
        spec.sortPath,
        spec.id === "nodes"
          ? order.map((r, i) => ({ id: r.id, order: i + 1 }))
          : { ids: order.map((r) => r.id) },
      );
      await saved();
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("保存失败"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={"调整" + spec.title + "排序"}
      description={translate("使用上移、下移调整顺序，完成后统一保存。")}
      onClose={() => !busy && close()}
    >
      <div className="sort-list">
        {order.map((row, index) => (
          <div key={String(row.id)}>
            <span>{index + 1}</span>
            <strong>
              {text(row.name ?? row.title ?? row.remarks ?? row.id)}
            </strong>
            <button
              className="button secondary"
              disabled={index === 0 || busy}
              onClick={() => move(index, -1)}
            >
              {translate("上移")}
            </button>
            <button
              className="button secondary"
              disabled={index === order.length - 1 || busy}
              onClick={() => move(index, 1)}
            >
              {translate("下移")}
            </button>
          </div>
        ))}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="button secondary" disabled={busy} onClick={close}>
          {translate("取消")}
        </button>
        <button className="button primary" disabled={busy} onClick={submit}>
          {busy ? translate("正在保存…") : translate("保存排序")}
        </button>
      </div>
    </Modal>
  );
}
export function Loading() {
  return (
    <div className="loading-panel" role="status">
      <LoaderCircle size={22} className="spin" />
      <span>{translate("正在读取数据…")}</span>
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="error-panel" role="alert">
      <TriangleAlert size={26} />
      <h3>{translate("读取失败")}</h3>
      <p>
        {error instanceof Error ? error.message : translate("请稍后重试。")}
      </p>
      <button className="button secondary" onClick={retry}>
        <RefreshCw size={14} />
        {translate("重新读取")}
      </button>
    </div>
  );
}
function Cell({ row, column }: { row: RecordData; column: Column }) {
  const value = get(row, column.key);
  if (column.format === "user")
    return (
      <span className="user-cell">
        <Avatar
          user={{
            id: Number(row.id) || 0,
            name: String(row.email ?? "U").split("@")[0],
          }}
        />
        <span>
          <strong>{text(value)}</strong>
          <small>ID {text(row.id)}</small>
        </span>
      </span>
    );
  if (column.format === "usage") {
    const used = Number(row.u ?? 0) + Number(row.d ?? 0),
      total = Number(row.transfer_enable ?? 0);
    return <Traffic used={used / 1073741824} total={total / 1073741824} />;
  }
  if (column.format === "money")
    return (
      <span className="numeric strong">
        {numeric(value) === null
          ? "—"
          : new Intl.NumberFormat("zh-CN", {
              style: "currency",
              currency: "CNY",
            }).format(Number(value) / 100)}
      </span>
    );
  if (column.format === "bytes")
    return <span className="numeric">{bytes(value)}</span>;
  if (column.format === "date")
    return (
      <span className="numeric">
        {value
          ? datetime(value)
          : column.key === "expired_at"
            ? translate("长期有效")
            : "—"}
      </span>
    );
  if (column.format === "boolean") {
    const enabled = Boolean(Number(value) || value === true);
    const banned = column.key === "banned";
    return (
      <Badge tone={enabled ? (banned ? "red" : "green") : "gray"}>
        {banned
          ? enabled
            ? translate("已禁用")
            : translate("正常")
          : enabled
            ? translate("是")
            : translate("否")}
      </Badge>
    );
  }
  if (column.format === "status")
    return (
      <Badge
        tone={
          Number(value) === 0
            ? "orange"
            : Number(value) === 3
              ? "green"
              : "gray"
        }
      >
        {column.options?.[String(value)] !== undefined
          ? translate(column.options[String(value)])
          : text(value)}
      </Badge>
    );
  return (
    <span className={column.key === "email" ? "strong" : ""}>
      {text(value)}
    </span>
  );
}
const detailLabels: Record<string, string> = {
  id: "ID",
  email: "邮箱",
  name: "名称",
  plan: "订阅套餐",
  group: "权限组",
  user: "用户",
  invite_user: "邀请人",
  invite_user_id: "邀请人 ID",
  plan_id: "套餐 ID",
  group_id: "权限组 ID",
  created_at: "创建时间",
  updated_at: "更新时间",
  last_login_at: "最近登录",
  last_online_at: "最近在线",
  messages: "沟通记录",
  message: "消息内容",
  status: "状态",
  subject: "主题",
  content: "正文",
  body: "正文",
  remarks: "备注",
  balance: "账户余额（元）",
  commission_balance: "佣金余额（元）",
  total_amount: "支付金额（分）",
  trade_no: "订单号",
  period: "订阅周期",
  is_me: "管理员回复",
  u: "已用上传",
  d: "已用下载",
  transfer_enable: "总流量",
  online_count: "在线设备",
  user_id: "用户 ID",
  commission_log: "佣金记录",
  surplus_orders: "折抵订单",
  commission_status: "佣金状态",
  last_login_ip: "最近登录 IP",
  token: "订阅凭据",
  uuid: "订阅 UUID",
  subscribe_url: "订阅地址",
  password: "密码",
  password_salt: "密码盐",
  password_algo: "密码算法",
  auth_data: "登录凭据",
};
const hiddenFields = new Set([
  "password",
  "password_salt",
  "password_algo",
  "auth_data",
  "token",
  "uuid",
  "subscribe_url",
  "server_token",
  "config",
]);
export function DataView({
  data,
  fields = [],
  columns = [],
  depth = 0,
}: {
  data: unknown;
  fields?: Field[];
  columns?: Column[];
  depth?: number;
}) {
  const [revealed, setRevealed] = useState<string[]>([]),
    [copied, setCopied] = useState("");
  const label = (key: string) =>
    fields.find((f) => f.key === key)?.label ??
    columns.find((c) => c.key === key)?.label ??
    detailLabels[key] ??
    key;
  if (data === null || data === undefined)
    return <p className="muted">{translate("暂无记录")}</p>;
  if (Array.isArray(data))
    return (
      <div className="nested-list">
        {data.length ? (
          data.map((item, i) => (
            <section className="nested-record" key={i}>
              <DataView data={item} depth={depth + 1} />
            </section>
          ))
        ) : (
          <p className="muted">{translate("暂无记录")}</p>
        )}
      </div>
    );
  if (typeof data !== "object")
    return <p className="detail-value">{String(data)}</p>;
  return (
    <div className="data-view">
      {Object.entries(record(data))
        .filter(
          ([key]) =>
            ![
              "password",
              "password_salt",
              "password_algo",
              "auth_data",
            ].includes(key),
        )
        .map(([key, value]) => {
          const sensitive =
            hiddenFields.has(key) || /secret|private_key/i.test(key);
          const field = fields.find((f) => f.key === key);
          let display: ReactNode = text(value);
          if (sensitive && !revealed.includes(key))
            display = (
              <button
                className="text-link"
                onClick={() => setRevealed((current) => [...current, key])}
              >
                {translate("点击显示")}
              </button>
            );
          else if (value && typeof value === "object" && depth < 4)
            display = <DataView data={value} depth={depth + 1} />;
          else if (
            (field?.kind === "html" || ["body", "content"].includes(key)) &&
            typeof value === "string"
          )
            display = (
              <div
                className="rich-preview"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(value) }}
              />
            );
          else if (/(?:_at|_time)$/.test(key))
            display = value ? datetime(value) : "—";
          else if (["u", "d"].includes(key)) display = bytes(value);
          else if (typeof value === "boolean")
            display = value ? translate("是") : translate("否");
          return (
            <div
              className={`data-item ${value && typeof value === "object" ? "nested" : ""}`}
              key={key}
            >
              <div className="data-label">
                {label(key)}
                {sensitive && revealed.includes(key) && (
                  <button
                    className="icon-button"
                    aria-label={"复制" + label(key)}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          typeof value === "object"
                            ? JSON.stringify(value)
                            : String(value),
                        );
                        setCopied(key);
                      } catch {
                        setCopied("");
                      }
                    }}
                  >
                    {copied === key ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                )}
              </div>
              <div className="data-content">{display}</div>
            </div>
          );
        })}
    </div>
  );
}
