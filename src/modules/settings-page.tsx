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
  async function save(payload: RecordData) {
    const original = query.data ?? {};
    const changes = settingsChanges(group.fields, payload, original);
    if (!Object.keys(changes).length) {
      notify("没有需要保存的更改");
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
        notify("管理路径已修改，请使用新路径重新登录。");
        runtime.configure(runtime.base, String(saved.secure_path));
        return;
      }
      const result = await query.refetch();
      if (result.isError) notify("保存请求已成功，读取确认失败，请刷新核对。");
      else {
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
            ? "保存后部分字段未匹配，请重新读取并核对。"
            : "配置已保存并重新读取确认",
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="SYSTEM"
        title="系统配置"
        description="分组管理站点配置，明确核对后保存。"
      />
      <div className="settings-workspace">
        <nav className="settings-navigation" aria-label="系统配置分组">
          {settingsGroups.map((g) => (
            <button
              key={g.id}
              className={group.id === g.id ? "active" : ""}
              onClick={() => setParams({ section: g.id })}
            >
              <Settings2 size={15} />
              {g.title}
            </button>
          ))}
        </nav>
        <section className="card settings-editor">
          <div className="section-heading">
            <div>
              <h2>{group.title}</h2>
              <p>{group.description}</p>
            </div>
          </div>
          {query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <ErrorState error={query.error} retry={() => query.refetch()} />
          ) : (
            <FormEditor
              key={group.id + "-" + query.dataUpdatedAt}
              fields={group.fields}
              initial={query.data ?? {}}
              onSave={save}
              onCancel={() => query.refetch()}
              label="核对并保存"
            />
          )}
          {group.id === "email" && (
            <div className="settings-footnote">
              <ShieldCheck size={15} />
              <span>
                邮件正文请在{" "}
                <Link className="text-link" to="/mail-templates">
                  邮件模板
                </Link>{" "}
                中维护。
              </span>
            </div>
          )}
        </section>
      </div>
      {confirm && (
        <Modal
          title="确认保存配置"
          description={`${Object.keys(confirm).length} 项配置将被更新，请核对更改范围。`}
          onClose={() => !busy && setConfirm(null)}
        >
          <div className="modal-body">
            <ul className="change-list">
              {Object.keys(confirm).map((key) => (
                <li key={key}>
                  <ShieldCheck size={14} />
                  {group.fields.find((f) => f.key === key)?.label ?? key}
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
              返回检查
            </button>
            <button className="button primary" disabled={busy} onClick={submit}>
              {busy ? "正在保存…" : "确认保存"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
