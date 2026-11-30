import { t as translate } from "../core/i18n.ts";
import { dynamicFields as schemaFields } from "../core/dynamic-fields";
import { Link } from "react-router-dom";
import { pluginMenus } from "./plugin-runtime";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Settings2, Upload, LoaderCircle } from "lucide-react";
import { useRuntime } from "../core/runtime";
import { record, text, type RecordData, type Field } from "../core/types";
import { FormEditor } from "../components/form";
import { Badge, Empty, Modal, PageHeading } from "../ui";
import { ErrorState, Loading, DataView } from "./resource-page";

export function ExtensionsPage({
  kind,
  notify,
}: {
  kind: "plugins" | "themes";
  notify: (s: string) => void;
}) {
  const queryClient = useQueryClient();
  const runtime = useRuntime(),
    isPlugin = kind === "plugins";
  const [pluginType, setPluginType] = useState("");
  const [file, setFile] = useState<File | null>(null),
    [upload, setUpload] = useState(false),
    [editing, setEditing] = useState<{
      row: RecordData;
      schema: Field[];
      values: RecordData;
    } | null>(null),
    [detail, setDetail] = useState<RecordData | null>(null),
    [action, setAction] = useState<{
      label: string;
      row: RecordData;
      path: string;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const latch = useRef(false);
  const query = useQuery({
    queryKey: [
      "extensions",
      kind,
      runtime.session?.mode,
      ...(pluginType ? [pluginType] : []),
    ],
    queryFn: async () =>
      record(
        await runtime.request(
          "GET",
          isPlugin ? "/plugin/getPlugins" : "/theme/getThemes",
          isPlugin && pluginType ? { type: pluginType } : {},
        ),
      ),
  });
  const response = record(query.data?.data),
    raw = isPlugin ? query.data?.data : response.themes;
  const rows: RecordData[] = Array.isArray(raw)
    ? raw.map(record)
    : Object.entries(record(raw)).map(([name, value]) => ({
        ...record(value),
        name,
      }));
  async function configure(row: RecordData) {
    setError("");
    try {
      const config = record(
        record(
          await runtime.request(
            isPlugin ? "GET" : "POST",
            isPlugin ? "/plugin/config" : "/theme/getThemeConfig",
            isPlugin ? { code: row.code } : { name: row.name },
          ),
        ).data,
      );
      const schema = schemaFields(
        isPlugin ? config : (row.configs ?? row.config ?? {}),
      );
      const values = isPlugin
        ? Object.fromEntries(
            Object.entries(config).map(([key, item]) => [
              key,
              record(item).value,
            ]),
          )
        : config;
      setEditing({ row, schema, values });
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("配置读取失败"));
    }
  }
  async function save(values: RecordData) {
    if (!editing) return;
    await runtime.request(
      "POST",
      isPlugin ? "/plugin/config" : "/theme/saveThemeConfig",
      isPlugin
        ? { code: editing.row.code, config: values }
        : { name: editing.row.name, config: values },
    );
    setEditing(null);
    notify(translate("配置已保存"));
    await query.refetch();
    await queryClient.invalidateQueries({
      queryKey: ["extensions", "plugins", runtime.session?.mode],
    });
  }
  async function execute() {
    if (!action || latch.current) return;
    latch.current = true;
    setBusy(true);
    setError("");
    try {
      const body = isPlugin
        ? { code: action.row.code }
        : action.path === "/config/save"
          ? { frontend_theme: action.row.name }
          : { name: action.row.name };
      await runtime.request("POST", action.path, body);
      setAction(null);
      notify(translate("操作已完成"));
      await query.refetch();
      await queryClient.invalidateQueries({
        queryKey: ["extensions", "plugins", runtime.session?.mode],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("操作失败"));
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  async function sendUpload() {
    if (!file || latch.current) return;
    latch.current = true;
    setBusy(true);
    setError("");
    try {
      if (!file.name.toLowerCase().endsWith(".zip"))
        throw new Error(translate("请选择 ZIP 安装包"));
      if (!isPlugin && file.size > 10 * 1024 * 1024)
        throw new Error(translate("主题包不能超过 10 MB"));
      const data = new FormData();
      data.append("file", file);
      await runtime.request(
        "POST",
        isPlugin ? "/plugin/upload" : "/theme/upload",
        data,
      );
      setUpload(false);
      setFile(null);
      notify(translate("安装包已上传"));
      await query.refetch();
      await queryClient.invalidateQueries({
        queryKey: ["extensions", "plugins", runtime.session?.mode],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("上传失败"));
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  const choose = (row: RecordData, label: string, path: string) => {
    setError("");
    setAction({ row, label, path });
  };
  return (
    <>
      <PageHeading
        eyebrow="EXTENSIONS"
        title={isPlugin ? translate("插件管理") : translate("主题管理")}
        description={
          isPlugin
            ? translate("维护扩展功能、安装状态与配置。")
            : translate("管理用户端主题、外观与安装包。")
        }
      >
        <button className="button secondary" onClick={() => query.refetch()}>
          {translate("刷新列表")}
        </button>
        <button
          className="button primary"
          onClick={() => {
            setError("");
            setUpload(true);
          }}
        >
          <Upload size={15} />
          {translate("上传安装包")}
        </button>
      </PageHeading>
      {isPlugin && (
        <label className="list-toolbar">
          <select
            aria-label="Plugin type"
            value={pluginType}
            onChange={(e) => setPluginType(e.target.value)}
          >
            <option value="">{translate("全部")}</option>
            <option value="feature">{translate("功能")}</option>
            <option value="payment">{translate("支付方式")}</option>
          </select>
        </label>
      )}
      {error && !editing && !action && !upload && (
        <div role="alert" className="inline-error">
          {error}
        </div>
      )}
      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => query.refetch()} />
      ) : !rows.length ? (
        <div className="card">
          <Empty
            title={isPlugin ? translate("暂无插件") : translate("暂无主题")}
          />
        </div>
      ) : (
        <div className="extensions-grid">
          {rows.map((row, i) => (
            <article
              className="card extension-card"
              key={String(row.code ?? row.name ?? i)}
            >
              <div className="extension-top">
                <span className="extension-icon">
                  <Package size={22} />
                </span>
                <Badge
                  tone={
                    isPlugin
                      ? row.is_enabled
                        ? "green"
                        : "gray"
                      : row.name === response.active
                        ? "green"
                        : "gray"
                  }
                >
                  {isPlugin
                    ? row.is_enabled
                      ? translate("已启用")
                      : row.is_installed
                        ? translate("已安装")
                        : translate("未安装")
                    : row.name === response.active
                      ? translate("使用中")
                      : translate("可用")}
                </Badge>
              </div>
              <h2>{text(row.name)}</h2>
              <small>{text(row.version)}</small>
              <p>{text(row.description)}</p>
              <div className="extension-buttons">
                {isPlugin &&
                  row.is_installed === true &&
                  row.is_enabled === true &&
                  pluginMenus(row).map((menu) => (
                    <Link
                      key={menu.path}
                      className="button secondary"
                      to={`/plugins/${encodeURIComponent(String(row.code))}/${menu.path}`}
                    >
                      {String(menu.title ?? menu.path)}
                    </Link>
                  ))}
                <button
                  className="button secondary"
                  onClick={() => configure(row)}
                >
                  <Settings2 size={14} />
                  {translate("配置")}
                </button>
                <button
                  className="button secondary"
                  onClick={() => setDetail(row)}
                >
                  {translate("详情")}
                </button>
                {isPlugin ? (
                  <>
                    <button
                      className="button secondary"
                      onClick={() =>
                        choose(
                          row,
                          row.is_installed
                            ? row.is_enabled
                              ? translate("停用插件")
                              : translate("启用插件")
                            : translate("安装插件"),
                          row.is_installed
                            ? row.is_enabled
                              ? "/plugin/disable"
                              : "/plugin/enable"
                            : "/plugin/install",
                        )
                      }
                    >
                      {row.is_installed
                        ? row.is_enabled
                          ? translate("停用")
                          : translate("启用")
                        : translate("安装")}
                    </button>
                    {Boolean(row.need_upgrade) && (
                      <button
                        className="button secondary"
                        onClick={() =>
                          choose(row, translate("升级插件"), "/plugin/upgrade")
                        }
                      >
                        {translate("升级")}
                      </button>
                    )}
                    {Boolean(row.is_installed) && !row.is_protected && (
                      <button
                        className="button secondary danger-text"
                        onClick={() =>
                          choose(
                            row,
                            translate("卸载插件"),
                            "/plugin/uninstall",
                          )
                        }
                      >
                        {translate("卸载")}
                      </button>
                    )}
                    {Boolean(row.can_be_deleted) && !row.is_installed && (
                      <button
                        className="button secondary danger-text"
                        onClick={() =>
                          choose(row, translate("删除插件"), "/plugin/delete")
                        }
                      >
                        {translate("删除")}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {row.name !== response.active && (
                      <button
                        className="button secondary"
                        onClick={() =>
                          choose(row, translate("切换主题"), "/config/save")
                        }
                      >
                        {translate("使用主题")}
                      </button>
                    )}
                    {Boolean(row.can_delete) && (
                      <button
                        className="button secondary danger-text"
                        onClick={() =>
                          choose(row, translate("删除主题"), "/theme/delete")
                        }
                      >
                        {translate("删除")}
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <Modal
          title={"配置 " + text(editing.row.name)}
          description={translate("保存前请核对配置内容。")}
          onClose={() => setEditing(null)}
          drawer
        >
          {editing.schema.length ? (
            <FormEditor
              fields={editing.schema}
              initial={editing.values}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <div className="modal-body">
              <Empty
                title={translate("当前没有可配置项目")}
                description={translate("这个扩展没有提供配置表单。")}
              />
            </div>
          )}
        </Modal>
      )}
      {action && (
        <Modal
          title={translate(action.label)}
          description={translate("即将操作 {0}，可能影响正在使用的服务。", [
            text(action.row.name),
          ])}
          onClose={() => !busy && setAction(null)}
        >
          <div className="modal-body">
            <p>{translate("请确认后继续。")}</p>
            {error && (
              <p className="error-text" role="alert">
                {error}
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
              className="button primary"
              disabled={busy}
              onClick={execute}
            >
              {busy ? translate("正在执行…") : translate("确认执行")}
            </button>
          </div>
        </Modal>
      )}
      {upload && (
        <Modal
          title={isPlugin ? translate("上传插件") : translate("上传主题")}
          description={translate("请选择可信来源的 ZIP 安装包。")}
          onClose={() => !busy && setUpload(false)}
        >
          <div className="modal-body">
            <label className="upload-zone">
              <Upload size={25} />
              <strong>{file?.name ?? "选择安装包"}</strong>
              <input
                type="file"
                accept=".zip"
                aria-label={translate("安装包文件")}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setUpload(false)}
            >
              {translate("取消")}
            </button>
            <button
              className="button primary"
              disabled={!file || busy}
              onClick={sendUpload}
            >
              {busy ? (
                <LoaderCircle size={15} className="spin" />
              ) : (
                <Upload size={15} />
              )}
              {translate("确认上传")}
            </button>
          </div>
        </Modal>
      )}
      {detail && (
        <Modal
          title={text(detail.name)}
          description={translate("扩展信息")}
          onClose={() => setDetail(null)}
          drawer
        >
          <div className="drawer-body">
            <DataView data={detail} />
          </div>
        </Modal>
      )}
    </>
  );
}
