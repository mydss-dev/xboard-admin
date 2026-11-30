import { t as translate } from "../core/i18n.ts";
import { settingsGroups } from "./settings-schema";
import { settingsChanges } from "../core/form-values";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Settings2, ShieldCheck } from "lucide-react";
import { useRuntime } from "../core/runtime";
import { record, type RecordData } from "../core/types";
import { FormEditor } from "../components/form";
import { ErrorState, Loading } from "./resource-page";
import { Modal, PageHeading } from "../ui";
export function SystemSettings({ notify }: { notify: (s: string) => void }) {
  const runtime = useRuntime();
  const [params, setParams] = useSearchParams();
  const group =
    settingsGroups.find((g) => g.id === params.get("section")) ??
    settingsGroups[0];
  const [webhook, setWebhook] = useState(false);
  const [editorRevision, setEditorRevision] = useState(0);
  const [webhookResult, setWebhookResult] = useState<RecordData | null>(null);
  const [confirm, setConfirm] = useState<RecordData | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["settings", runtime.session?.mode, group.id],
    queryFn: async () =>
      record(
        record(
          record(
            await runtime.request("GET", "/config/fetch", { key: group.id }),
          ).data,
        )[group.id],
      ),
  });
  async function registerWebhook() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = record(
        await runtime.request("POST", "/config/setTelegramWebhook"),
      );
      setWebhookResult(record(response.data));
      setWebhook(false);
      notify(translate("Telegram Webhook 已注册"));
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("注册失败"));
    } finally {
      setBusy(false);
    }
  }
  async function save(payload: RecordData) {
    const original = query.data ?? {};
    const changes = settingsChanges(group.fields, payload, original);
    if (!Object.keys(changes).length) {
      notify(translate("没有需要保存的更改"));
      return;
    }
    setConfirm(changes);
  }
  async function submit() {
    if (!confirm || busy) return;
    setBusy(true);
    setError("");
    try {
      await runtime.request("POST", "/config/save", confirm);
      const saved = confirm;
      setConfirm(null);
      if (saved.secure_path && saved.secure_path !== runtime.securePath) {
        notify(translate("管理路径已修改，请使用新路径重新登录。"));
        runtime.configure(runtime.base, String(saved.secure_path));
        return;
      }
      const result = await query.refetch();
      if (result.isError)
        notify(translate("保存请求已成功，读取确认失败，请刷新核对。"));
      else {
        setEditorRevision((v) => v + 1);
        const mismatches = Object.entries(saved).filter(([key, value]) =>
          group.fields.find((f) => f.key === key)?.kind === "boolean"
            ? Boolean(
                Number(result.data?.[key]) || result.data?.[key] === true,
              ) !== Boolean(value)
            : JSON.stringify(result.data?.[key]) !== JSON.stringify(value) &&
              String(result.data?.[key]) !== String(value),
        );
        notify(
          mismatches.length
            ? translate("保存后部分字段未匹配，请重新读取并核对。")
            : translate("配置已保存并重新读取确认"),
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("保存失败"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="SYSTEM"
        title={translate("系统配置")}
        description={translate("分组管理站点配置，明确核对后保存。")}
      />
      <div className="settings-workspace">
        <nav
          className="settings-navigation"
          aria-label={translate("系统配置分组")}
        >
          {settingsGroups.map((g) => (
            <button
              key={g.id}
              className={group.id === g.id ? "active" : ""}
              onClick={() => setParams({ section: g.id })}
            >
              <Settings2 size={15} />
              {translate(g.title)}
            </button>
          ))}
        </nav>
        <section className="card settings-editor">
          <div className="section-heading">
            <div>
              <h2>{translate(group.title)}</h2>
              <p>{translate(group.description)}</p>
            </div>
          </div>
          {query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <ErrorState error={query.error} retry={() => query.refetch()} />
          ) : (
            <FormEditor
              key={group.id + "-" + editorRevision}
              fields={group.fields}
              initial={query.data ?? {}}
              onSave={save}
              onCancel={async () => {
                const result = await query.refetch();
                if (!result.isError) setEditorRevision((v) => v + 1);
              }}
              label={translate("核对并保存")}
            />
          )}
          {group.id === "telegram" && (
            <div className="settings-footnote">
              <button
                className="button secondary"
                onClick={() => {
                  setError("");
                  setWebhook(true);
                }}
              >
                {translate("注册 Telegram Webhook")}
              </button>
              <span>
                {translate("使用后端已保存的机器人与站点配置，请先保存更改。")}
              </span>
            </div>
          )}
          {group.id === "email" && (
            <div className="settings-footnote">
              <ShieldCheck size={15} />
              <span>
                {translate("邮件正文请在")}{" "}
                <Link className="text-link" to="/mail-templates">
                  {translate("邮件模板")}
                </Link>{" "}
                {translate("中维护。")}
              </span>
            </div>
          )}
        </section>
      </div>
      {webhook && (
        <Modal
          title={translate("注册 Telegram Webhook")}
          description={translate(
            "将使用后端已保存的配置注册回调和机器人命令，请确认后继续。",
          )}
          onClose={() => !busy && setWebhook(false)}
        >
          <div className="modal-body">
            {error && <p role="alert">{error}</p>}
          </div>
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setWebhook(false)}
            >
              {translate("取消")}
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={registerWebhook}
            >
              {busy ? translate("正在注册…") : translate("确认注册")}
            </button>
          </div>
        </Modal>
      )}
      {webhookResult && (
        <Modal
          title={translate("Webhook 注册结果")}
          onClose={() => setWebhookResult(null)}
        >
          <div className="modal-body">
            <p>{translate("回调地址")}</p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {String(webhookResult.webhook_base_url ?? "")}
            </pre>
            <p>{translate("已完成回调注册。完整地址中的访问令牌不予展示。")}</p>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal
          title={translate("确认保存配置")}
          description={translate("{0} 项配置将被更新，请核对更改范围。", [
            Object.keys(confirm).length,
          ])}
          onClose={() => !busy && setConfirm(null)}
        >
          <div className="modal-body">
            <ul className="change-list">
              {Object.keys(confirm).map((key) => (
                <li key={key}>
                  <ShieldCheck size={14} />
                  {translate(
                    group.fields.find((f) => f.key === key)?.label ?? key,
                  )}
                </li>
              ))}
            </ul>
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
              onClick={() => setConfirm(null)}
            >
              {translate("返回检查")}
            </button>
            <button className="button primary" disabled={busy} onClick={submit}>
              {busy ? translate("正在保存…") : translate("确认保存")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
