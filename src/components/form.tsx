import { t as translate } from "../core/i18n.ts";
import { booleanValue, fieldValue, formPayload } from "../core/form-values";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { Check, Code2, Eye, LoaderCircle } from "lucide-react";
import {
  get,
  record,
  set,
  text,
  type Field,
  type RecordData,
} from "../core/types";
import { useRuntime } from "../core/runtime";
import { findResource, lookups, protocols } from "../modules/registry";
import { dynamicFields } from "../core/dynamic-fields";
import { useModalBusy } from "../ui";

export function FormEditor({
  fields,
  initial,
  onSave,
  onCancel,
  label = translate("保存更改"),
  intro,
}: {
  fields: Field[];
  initial: RecordData;
  onSave: (data: RecordData) => Promise<void>;
  onCancel: () => void;
  label?: string;
  intro?: string;
}) {
  const [values, setValues] = useState<RecordData>(() => ({
    ...Object.fromEntries(fields.map((f) => [f.key, fieldValue(f, initial)])),
    __id: initial.id,
  }));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [group, setGroup] = useState(fields[0]?.group || "基本设置");
  const latch = useRef(false);
  useModalBusy(busy);
  const groups = Array.from(new Set(fields.map((f) => f.group || "基本设置")));
  useEffect(() => {
    if (!fields.some((f) => f.key === "protocol_settings")) return;
    setValues((current) => {
      let config: RecordData;
      try {
        config = record(JSON.parse(String(current.protocol_settings || "{}")));
      } catch {
        return current;
      }
      let changed = false;
      for (const field of protocolFields[String(current.type)] ?? []) {
        if (
          field.initial !== undefined &&
          get(config, field.key) === undefined
        ) {
          set(config, field.key, field.initial);
          changed = true;
        }
      }
      return changed
        ? { ...current, protocol_settings: JSON.stringify(config, null, 2) }
        : current;
    });
  }, [values.type]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (latch.current) return;
    latch.current = true;
    setBusy(true);
    setError("");
    try {
      const payload = formPayload(fields, values, initial);
      await onSave(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("保存失败"));
      const field = fields.find(
        (f) => e instanceof Error && e.message.includes(f.label),
      );
      if (field) setGroup(field.group || "基本设置");
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="managed-form"
      onSubmit={submit}
      noValidate
      aria-busy={busy}
    >
      {intro && <p className="editor-intro">{translate(intro)}</p>}
      {groups.length > 1 && (
        <div
          className="editor-tabs"
          role="group"
          aria-label={translate("设置分组")}
        >
          {groups.map((g) => (
            <button
              type="button"
              key={translate(g)}
              className={group === g ? "active" : ""}
              onClick={() => setGroup(g)}
            >
              {translate(g)}
            </button>
          ))}
        </div>
      )}
      <div className="managed-fields">
        {fields.map((field) => (
          <div
            key={field.key}
            hidden={(field.group || "基本设置") !== group}
            className={`managed-field ${["textarea", "html", "json", "array"].includes(field.kind || "") ? "span-two" : ""}`}
          >
            <FieldInput
              field={field}
              value={values[field.key]}
              allValues={values}
              onChange={(value) =>
                setValues((v) => ({ ...v, [field.key]: value }))
              }
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button
          type="button"
          className="button secondary"
          onClick={onCancel}
          disabled={busy}
        >
          {translate("取消")}
        </button>
        <button className="button primary" disabled={busy} type="submit">
          {busy ? (
            <LoaderCircle size={15} className="spin" />
          ) : (
            <Check size={15} />
          )}{" "}
          {busy ? translate("正在保存…") : translate(label)}
        </button>
      </div>
    </form>
  );
}
function FieldInput({
  field,
  value,
  onChange,
  allValues,
}: {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  allValues: RecordData;
}) {
  const runtime = useRuntime();
  const source = field.source;
  const spec = source ? findResource(source) : undefined,
    lookup = source ? lookups[source] : undefined;
  const optionsQuery = useQuery({
    queryKey: ["options", runtime.session?.mode, source],
    enabled: Boolean(source),
    queryFn: async () => {
      const response = record(
        await runtime.request(
          spec?.method ?? lookup?.method ?? "GET",
          spec?.path ?? lookup?.path ?? "",
          {
            ...(lookup?.params ?? {}),
            current: 1,
            pageSize: 1000,
            page: 1,
            per_page: 1000,
          },
        ),
      );
      const data = response.data;
      if (Array.isArray(data))
        return data.map((item) =>
          typeof item === "string"
            ? { label: item, value: item }
            : {
                label: String(
                  record(item).label ??
                    record(item).name ??
                    record(item).type_name ??
                    record(item).id ??
                    record(item).value,
                ),
                value: record(item).id ?? record(item).value,
              },
        );
      return Object.entries(record(data)).map(([key, item]) => ({
        label:
          typeof item === "string"
            ? item
            : String(record(item).name ?? record(item).label ?? key),
        value: key,
      }));
    },
  });
  const choices = field.options ?? optionsQuery.data ?? [];
  const id = "field-" + field.key.replaceAll(".", "-");
  const required = field.required;
  if (field.kind === "boolean")
    return (
      <label className="toggle-field" htmlFor={id}>
        <span>
          <strong>{translate(field.label)}</strong>
          {field.hint && <small>{translate(field.hint)}</small>}
        </span>
        <input
          id={id}
          type="checkbox"
          checked={booleanValue(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
      </label>
    );
  let control;
  if (field.key === "protocol_settings")
    control = (
      <ProtocolEditor
        value={String(value)}
        type={String(allValues.type || "shadowsocks")}
        onChange={onChange}
      />
    );
  else if (field.key === "config" && allValues.payment)
    control = (
      <GatewayEditor
        gateway={String(allValues.payment)}
        recordId={allValues.__id}
        value={String(value ?? "")}
        onChange={onChange}
      />
    );
  else if (field.kind === "json")
    control = (
      <textarea
        id={id}
        className="code-input"
        spellCheck={false}
        rows={7}
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        placeholder="{}"
      />
    );
  else if (field.kind === "html")
    control = (
      <HtmlEditor id={id} value={String(value ?? "")} onChange={onChange} />
    );
  else if (field.kind === "textarea")
    control = (
      <textarea
        id={id}
        rows={4}
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  else if (field.kind === "select")
    control = (
      <>
        <select
          id={id}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">
            {translate("请选择")}
            {translate(field.label)}
          </option>
          {choices.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {translate(o.label)}
            </option>
          ))}
        </select>
        {optionsQuery.isError && (
          <small className="error-text">
            {translate("选项加载失败")}{" "}
            <button
              type="button"
              className="text-link"
              onClick={() => optionsQuery.refetch()}
            >
              {translate("重试")}
            </button>
          </small>
        )}
        {optionsQuery.data?.length === 1000 && (
          <small>{translate("仅显示前 1000 项，请缩小数据范围后配置。")}</small>
        )}
      </>
    );
  else if (field.kind === "array" && (source || field.options))
    control = (
      <div className="multi-options">
        {choices.map((o) => (
          <label key={String(o.value)}>
            <input
              type="checkbox"
              checked={
                Array.isArray(value) &&
                value.map(String).includes(String(o.value))
              }
              onChange={(e) => {
                const old = Array.isArray(value) ? value : [];
                onChange(
                  e.target.checked
                    ? [...old, o.value]
                    : old.filter((v) => String(v) !== String(o.value)),
                );
              }}
            />
            {translate(o.label)}
          </label>
        ))}
        {!choices.length && (
          <small>
            {optionsQuery.isLoading
              ? translate("正在读取选项…")
              : translate("暂无可选项目")}
          </small>
        )}
        {optionsQuery.isError && (
          <button
            type="button"
            className="text-link"
            onClick={() => optionsQuery.refetch()}
          >
            {translate("选项加载失败，点击重试")}
          </button>
        )}
      </div>
    );
  else if (field.kind === "array")
    control = (
      <textarea
        id={id}
        rows={3}
        value={Array.isArray(value) ? value.join("\n") : String(value ?? "")}
        onChange={(e) => onChange(e.target.value.split("\n").filter(Boolean))}
        placeholder={translate("每行一项")}
      />
    );
  else
    control = (
      <input
        id={id}
        type={
          field.kind === "date"
            ? "datetime-local"
            : field.kind === "number"
              ? "number"
              : field.kind === "password"
                ? "password"
                : field.kind === "email"
                  ? "email"
                  : "text"
        }
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        min={field.min}
        max={field.max}
        step={field.step ?? (field.scale ? "any" : 1)}
        autoComplete={field.kind === "password" ? "new-password" : "off"}
        minLength={field.key === "password" ? 8 : undefined}
        maxLength={field.kind === "email" ? 64 : undefined}
      />
    );
  return (
    <div className="managed-label">
      <label htmlFor={id}>
        {translate(field.label)}
        {required && <i> *</i>}
      </label>
      {control}
      {field.hint && <small>{translate(field.hint)}</small>}
    </div>
  );
}
function GatewayEditor({
  gateway,
  recordId,
  value,
  onChange,
}: {
  gateway: string;
  recordId: unknown;
  value: string;
  onChange: (v: unknown) => void;
}) {
  const runtime = useRuntime(),
    [raw, setRaw] = useState(false);
  let config: RecordData = {};
  try {
    config = record(JSON.parse(value || "{}"));
  } catch {
    /* Raw editor preserves invalid drafts. */
  }
  const query = useQuery({
    queryKey: ["gateway-form", runtime.session?.mode, gateway, recordId],
    queryFn: async () =>
      record(
        record(
          await runtime.request("POST", "/payment/getPaymentForm", {
            payment: gateway,
            id: recordId,
          }),
        ).data,
      ),
  });
  const schema = dynamicFields(query.data);
  useEffect(() => {
    if (!query.data) return;
    let parsed: RecordData;
    try {
      parsed = record(JSON.parse(value || "{}"));
    } catch {
      return;
    }
    let changed = false;
    for (const field of dynamicFields(query.data)) {
      if (parsed[field.key] === undefined && field.initial !== undefined) {
        parsed[field.key] = field.initial;
        changed = true;
      }
    }
    if (changed) onChange(JSON.stringify(parsed, null, 2));
  }, [query.data, gateway]);
  return (
    <div className="protocol-editor">
      <div className="protocol-toolbar">
        <strong>{translate("支付网关参数")}</strong>
        <button
          type="button"
          className="text-link"
          onClick={() => setRaw((v) => !v)}
        >
          {raw ? translate("返回表单") : translate("高级配置原文")}
        </button>
      </div>
      {query.isLoading ? (
        <small>{translate("正在读取网关配置…")}</small>
      ) : raw || !schema.length ? (
        <textarea
          className="code-input"
          rows={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="{}"
        />
      ) : (
        <div className="protocol-fields">
          {schema.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={config[field.key] ?? field.initial ?? ""}
              allValues={config}
              onChange={(next) => {
                const updated = { ...config, [field.key]: next };
                onChange(JSON.stringify(updated, null, 2));
              }}
            />
          ))}
        </div>
      )}
      {query.isError && (
        <small className="error-text">
          {translate("网关表单读取失败，可重新读取或核对高级配置原文。")}
        </small>
      )}
    </div>
  );
}
function HtmlEditor({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: unknown) => void;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="html-editor">
      <div>
        <button
          type="button"
          className={!preview ? "active" : ""}
          onClick={() => setPreview(false)}
        >
          <Code2 size={14} />
          {translate("编辑正文")}
        </button>
        <button
          type="button"
          className={preview ? "active" : ""}
          onClick={() => setPreview(true)}
        >
          <Eye size={14} />
          {translate("预览")}
        </button>
      </div>
      {preview ? (
        <div
          className="rich-preview"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(value) }}
        />
      ) : (
        <textarea
          id={id}
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={translate("支持 HTML 正文")}
        />
      )}
    </div>
  );
}
const protocolFields: Record<string, Field[]> = {
  shadowsocks: [
    {
      key: "cipher",
      label: "加密方式",
      kind: "select",
      required: true,
      options: [
        "aes-128-gcm",
        "aes-256-gcm",
        "chacha20-ietf-poly1305",
        "2022-blake3-aes-128-gcm",
        "2022-blake3-aes-256-gcm",
        "2022-blake3-chacha20-poly1305",
      ].map((v) => ({ value: v, label: v })),
      initial: "aes-128-gcm",
    },
    { key: "obfs", label: "混淆类型" },
    { key: "plugin", label: "插件" },
    { key: "plugin_opts", label: "插件参数" },
  ],
  vmess: [
    { key: "tls", label: "TLS 模式", kind: "number", initial: 1 },
    { key: "network", label: "传输协议", initial: "tcp" },
  ],
  vless: [
    { key: "tls", label: "TLS 模式", kind: "number", initial: 1 },
    { key: "network", label: "传输协议", initial: "tcp" },
    { key: "flow", label: "Flow" },
  ],
  trojan: [
    { key: "tls", label: "TLS 模式", kind: "number", initial: 1 },
    { key: "network", label: "传输协议", initial: "tcp" },
    { key: "server_name", label: "服务器名称（SNI）" },
  ],
  hysteria: [
    { key: "version", label: "协议版本", kind: "number", initial: 2 },
    { key: "bandwidth.up", label: "上传带宽（Mbps）", kind: "number" },
    { key: "bandwidth.down", label: "下载带宽（Mbps）", kind: "number" },
    { key: "hop_interval", label: "跳跃间隔", kind: "number" },
  ],
  tuic: [
    { key: "version", label: "协议版本", kind: "number", initial: 5 },
    { key: "congestion_control", label: "拥塞控制", initial: "bbr" },
    { key: "udp_relay_mode", label: "UDP 中继模式", initial: "native" },
  ],
  socks: [{ key: "tls", label: "TLS 模式", kind: "number", initial: 0 }],
  http: [{ key: "tls", label: "TLS 模式", kind: "number", initial: 1 }],
  naive: [{ key: "tls", label: "TLS 模式", kind: "number", initial: 1 }],
  mieru: [
    { key: "transport", label: "传输方式", initial: "TCP" },
    { key: "traffic_pattern", label: "流量模式" },
  ],
  anytls: [
    { key: "tls.server_name", label: "服务器名称（SNI）" },
    { key: "alpn", label: "ALPN" },
  ],
};
function ProtocolEditor({
  value,
  type,
  onChange,
}: {
  value: string;
  type: string;
  onChange: (v: unknown) => void;
}) {
  const [raw, setRaw] = useState(false);
  let data: RecordData = {};
  let invalid = false;
  try {
    data = record(JSON.parse(value || "{}"));
  } catch {
    invalid = true;
  }
  useEffect(() => {
    if (invalid) setRaw(true);
  }, [invalid]);
  const change = (field: Field, next: unknown) => {
    const copy = structuredClone(data);
    set(
      copy,
      field.key,
      field.kind === "number" ? (next === "" ? null : Number(next)) : next,
    );
    onChange(JSON.stringify(copy, null, 2));
  };
  return (
    <div className="protocol-editor">
      <div className="protocol-toolbar">
        <strong>{protocols[type] ?? type}</strong>
        <button
          type="button"
          className="text-link"
          onClick={() => setRaw((v) => !v)}
        >
          {raw ? translate("返回表单") : translate("高级配置原文")}
        </button>
      </div>
      {raw ? (
        <textarea
          className="code-input"
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
        />
      ) : (
        <div className="protocol-fields">
          {(protocolFields[type] ?? []).map((field) => (
            <label key={field.key}>
              <span>{translate(field.label)}</span>
              {field.options ? (
                <select
                  value={text(get(data, field.key) ?? field.initial)}
                  onChange={(e) => change(field, e.target.value)}
                >
                  {field.options.map((o) => (
                    <option key={String(o.value)} value={String(o.value)}>
                      {translate(o.label)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.kind === "number" ? "number" : "text"}
                  value={String(get(data, field.key) ?? field.initial ?? "")}
                  onChange={(e) => change(field, e.target.value)}
                />
              )}
            </label>
          ))}
          {["vmess", "vless", "trojan"].includes(type) && (
            <label>
              <span>{translate("TLS 服务器名称")}</span>
              <input
                value={String(get(data, "tls_settings.server_name") ?? "")}
                onChange={(e) => {
                  const copy = structuredClone(data);
                  set(copy, "tls_settings.server_name", e.target.value);
                  onChange(JSON.stringify(copy, null, 2));
                }}
              />
            </label>
          )}
        </div>
      )}
      <small>
        {translate("保存会保留未修改的高级参数。协议切换后请核对全部配置。")}
      </small>
    </div>
  );
}
