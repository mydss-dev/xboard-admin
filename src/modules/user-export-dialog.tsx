import { t as translate } from "../core/i18n.ts";
import { useRef, useState } from "react";
import { useRuntime } from "../core/runtime";
import { downloadBlob, type RecordData } from "../core/types";
import { Modal, useModalBusy } from "../ui";
import { userExportParams } from "../core/user-export";

export function UserExportDialog({
  params,
  selected,
  close,
  notify,
}: {
  params: RecordData;
  selected: unknown[];
  close: () => void;
  notify: (s: string) => void;
}) {
  return (
    <Modal
      title={translate("导出用户")}
      description={translate(
        "由后端生成 CSV，可包含订阅地址等账户信息，请妥善保管。",
      )}
      onClose={close}
    >
      <ExportForm
        params={params}
        selected={selected}
        close={close}
        notify={notify}
      />
    </Modal>
  );
}
function ExportForm({
  params,
  selected,
  close,
  notify,
}: Parameters<typeof UserExportDialog>[0]) {
  const runtime = useRuntime();
  const [scope, setScope] = useState(selected.length ? "selected" : "filtered");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const latch = useRef(false);
  useModalBusy(busy);
  async function submit() {
    if (latch.current) return;
    latch.current = true;
    setBusy(true);
    setError("");
    try {
      const blob = await runtime.request(
        "POST",
        "/user/dumpCSV",
        userExportParams(scope, params, selected),
        { blob: true },
      );
      if (!(blob instanceof Blob) || blob.type.includes("json"))
        throw new Error(translate("后端未返回 CSV 文件"));
      downloadBlob(
        blob,
        `users-${scope}-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      notify(translate("用户 CSV 已下载"));
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("导出失败"));
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <div className="modal-body">
        <label>
          {translate("导出范围")}
          <select
            className="input"
            disabled={busy}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="filtered">
              {translate("当前筛选结果（全部页）")}
            </option>
            <option value="all">{translate("全部用户")}</option>
            <option value="selected" disabled={!selected.length}>
              {translate("所选用户（")}
              {selected.length}）
            </option>
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="modal-actions">
        <button className="button secondary" disabled={busy} onClick={close}>
          {translate("取消")}
        </button>
        <button className="button primary" disabled={busy} onClick={submit}>
          {busy ? translate("正在导出…") : translate("确认导出")}
        </button>
      </div>
    </>
  );
}
