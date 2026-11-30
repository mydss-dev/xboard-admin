import { initialUsers, demoNodes, demoOrders } from "../demo.ts";
import { resources } from "../modules/registry.ts";
import { get, record, GiB, type RecordData } from "./types.ts";
import type { Requester } from "./http";
import { settingsGroups } from "../modules/settings-schema.ts";
export function createDemoTransport(): Requester {
  const now = Math.floor(Date.now() / 1000);
  let pluginRows: RecordData[] = [
    { id: 1, domain: "demo.example", requests: 20, is_monitored: true },
  ];
  let nextPluginId = 2;

  const store: Record<string, RecordData[]> = {
    users: initialUsers.map((u) => ({
      id: u.id,
      email: u.email,
      remarks: u.note,
      plan_id: u.total === 128 ? 1 : u.total === 256 ? 2 : 3,
      plan: { id: u.total === 128 ? 1 : u.total === 256 ? 2 : 3, name: u.plan },
      group_id: u.group === "Premium" ? 2 : 1,
      group: { id: u.group === "Premium" ? 2 : 1, name: u.group },
      u: 0,
      d: Math.round(u.used * GiB),
      total_used: Math.round(u.used * GiB),
      transfer_enable: u.total * GiB,
      expired_at: u.expires
        ? Math.floor(Date.parse(u.expires + "T23:59:59+08:00") / 1000)
        : null,
      balance: u.balance,
      commission_balance: u.commission,
      banned: u.banned,
      is_admin: false,
      is_staff: false,
      online_count: u.devices,
      created_at: now - 86400 * 7,
      invite_user: null,
      subscribe_url: "https://example.com/sub/demo",
    })),
    plans: [
      {
        id: 2,
        name: "Litchi Plus · 256G",
        transfer_enable: 256,
        group_id: 1,
        group: { name: "Standard" },
        show: 1,
        sell: 1,
        renew: 1,
        prices: { monthly: 29, yearly: 299 },
        users_count: 8,
      },
      {
        id: 3,
        name: "Litchi Prime · 512G",
        transfer_enable: 512,
        group_id: 2,
        group: { name: "Premium" },
        show: 1,
        sell: 1,
        renew: 1,
        prices: { monthly: 49, yearly: 499 },
        users_count: 8,
      },
      {
        id: 1,
        name: "Litchi Lite · 128G",
        transfer_enable: 128,
        group_id: 1,
        group: { name: "Standard" },
        show: 1,
        sell: 1,
        renew: 1,
        users_count: 8,
        prices: { monthly: 49, yearly: 499 },
        content: "优质全球线路",
        reset_traffic_method: 0,
      },
    ],
    groups: [
      { id: 1, name: "Standard", users_count: 16, server_count: 6 },
      { id: 2, name: "Premium", users_count: 8, server_count: 0 },
    ],
    nodes: demoNodes.map((n, i) => ({
      id: i + 1,
      name: n[0],
      type: n[2].toLowerCase(),
      host: "node.example.com",
      port: 443,
      server_port: 443,
      rate: n[6],
      is_online: n[3],
      show: 1,
      enabled: true,
      group_ids: [1],
      route_ids: [],
      protocol_settings: { cipher: "aes-128-gcm", tls: 1, network: "tcp" },
      u: 0,
      d: 4 * GiB,
    })),
    orders: demoOrders.map((o, i) => ({
      id: i + 1,
      trade_no: o.id,
      user_id: o.userId,
      plan: { name: o.plan },
      total_amount: o.amount * 100,
      status: o.status === "已完成" ? 3 : o.status === "待支付" ? 0 : 2,
      period: "month_price",
      commission_status: 0,
      created_at: now - i * 3600,
    })),
    tickets: [
      {
        id: 1,
        subject: "订阅连接问题",
        user: { email: "alex@example.com" },
        level: 1,
        status: 0,
        updated_at: now,
        messages: [
          {
            id: 1,
            is_me: false,
            message: "你好，想了解如何导入订阅。",
            created_at: now - 600,
          },
        ],
      },
    ],
    machines: [
      {
        id: 1,
        name: "HKG Server",
        notes: "演示服务器",
        is_active: true,
        servers_count: 2,
        last_seen_at: now,
      },
    ],
    routes: [
      {
        id: 1,
        remarks: "屏蔽广告",
        match: ["geosite:category-ads-all"],
        action: "block",
        action_value: null,
      },
    ],
    notices: [
      {
        id: 1,
        title: "欢迎使用 Litchi",
        content: "<p>这里是公告内容。</p>",
        show: 1,
        tags: ["通知"],
        created_at: now,
      },
    ],
    knowledge: [
      {
        id: 1,
        title: "如何导入订阅",
        category: "入门指南",
        language: "zh-CN",
        body: "<p>在订阅中心复制订阅链接，然后导入客户端。</p>",
        show: 1,
        updated_at: now,
      },
    ],
    coupons: [
      {
        id: 1,
        name: "新用户优惠",
        code: "WELCOME",
        type: 2,
        value: 10,
        limit_use: 100,
        started_at: now,
        ended_at: now + 86400 * 30,
      },
    ],
    "gift-templates": [
      {
        id: 1,
        name: "流量加油卡",
        type: 2,
        type_name: "流量卡",
        status: 1,
        rewards: { traffic: 100 * GiB },
        codes_count: 1,
        used_count: 0,
      },
    ],
    "gift-codes": [
      {
        id: 1,
        code: "GC-DEMO2026",
        template_id: 1,
        template: { name: "流量加油卡" },
        status: 1,
        status_name: "可用",
        max_usage: 1,
        usage_count: 0,
      },
    ],
    "gift-usages": [],
    payments: [
      {
        id: 1,
        name: "演示支付",
        payment: "demo",
        enable: 0,
        config: { merchant: "DEMO" },
        handling_fee_fixed: 0,
        handling_fee_percent: 0,
      },
    ],
    "mail-templates": [
      {
        name: "notify",
        label: "通知邮件",
        subject: "{{name}} 通知",
        content: "<p>{{content}}</p>",
        customized: false,
      },
    ],
    "traffic-logs": [],
    audit: [],
    plugins: [
      {
        code: "example",
        name: "演示插件",
        version: "1.0.0",
        description: "演示扩展功能",
        is_installed: true,
        is_enabled: true,
        config: [],
        admin_menus: [{ id: "records", path: "records", title: "流量记录" }],
        admin_crud: {
          records: {
            version: 1,
            title: "插件流量记录",
            description: "演示插件业务管理",
            id_field: "id",
            api: {
              list: "/plugin/example/records/fetch",
              save: "/plugin/example/records/save",
              delete: "/plugin/example/records/delete",
            },
            columns: [
              { key: "id", title: "ID", type: "number", sortable: true },
              { key: "domain", title: "域名", searchable: true },
              {
                key: "requests",
                title: "请求数",
                type: "number",
                sortable: true,
              },
              { key: "is_monitored", title: "监控", type: "boolean" },
            ],
            form: {
              domain: { type: "string", label: "域名", required: true },
              requests: { type: "number", label: "请求数", value: 0 },
              is_monitored: { type: "boolean", label: "监控", value: false },
            },
            actions: { create: true, edit: true, delete: true },
          },
        },
      },
    ],
    themes: [
      { name: "Xboard", description: "默认主题", version: "1.0", configs: [] },
    ],
  };
  const config: Record<string, RecordData> = {
    site: {
      app_name: "Litchi Cloud",
      app_description: "优质网络服务",
      currency: "CNY",
      currency_symbol: "¥",
      stop_register: 0,
      ticket_must_wait_reply: false,
    },
    safe: { email_verify: false, captcha_enable: false, secure_path: "demo" },
    subscribe: {
      plan_change_enable: true,
      reset_traffic_method: 0,
      subscribe_path: "s",
    },
    invite: { invite_commission: 10 },
    server: { server_pull_interval: 60, server_push_interval: 60 },
    email: {},
    telegram: { telegram_bot_enable: false },
    app: {},
    frontend: {},
    subscribe_template: {},
  };
  return async function (method, path, body = {}, options = {}) {
    const data = record(body);
    if (
      options.blob &&
      ![
        "/user/generate",
        "/user/dumpCSV",
        "/gift-card/generate-codes",
        "/coupon/generate",
      ].includes(path)
    )
      return new Blob(
        [store["gift-codes"].map((row) => String(row.code)).join("\n")],
        { type: "text/plain" },
      );
    if (options.public)
      return { data: { is_admin: true, auth_data: "demo-session" } };
    if (path === "/user/dumpCSV") {
      const rows =
        data.scope === "selected"
          ? store.users.filter((r) =>
              (data.user_ids as unknown[]).includes(r.id),
            )
          : store.users;
      return new Blob(
        ["email,id\n" + rows.map((r) => `${r.email},${r.id}`).join("\n")],
        { type: "text/csv" },
      );
    }
    if (path === "/config/setTelegramWebhook")
      return {
        data: {
          success: true,
          webhook_base_url: "https://demo.example",
          webhook_url: "https://demo.example/api/v1/guest/telegram/webhook",
        },
      };
    if (path === "/server/manage/batchResetTraffic") {
      for (const row of store.nodes)
        if ((data.ids as unknown[]).includes(row.id))
          Object.assign(row, { u: 0, d: 0 });
      return { data: true };
    }
    if (path === "/gift-card/statistics")
      return {
        data: {
          total_stats: {
            templates_count: store["gift-templates"].length,
            codes_count: store["gift-codes"].length,
            used_codes_count: 0,
            usages_count: 0,
          },
          daily_usages: [],
          type_stats: [],
        },
      };
    if (
      path === "/server/manage/batchUpdate" ||
      path === "/server/manage/batchDelete"
    ) {
      const ids = Array.isArray(data.ids) ? data.ids : [];
      if (path.endsWith("batchDelete"))
        store.nodes = store.nodes.filter((r) => !ids.includes(r.id));
      else
        for (const row of store.nodes)
          if (ids.includes(row.id))
            Object.assign(
              row,
              Object.fromEntries(
                Object.entries(data).filter(([key]) => key !== "ids"),
              ),
            );
      return { data: true };
    }
    if (path === "/config/fetch")
      return {
        data: data.key
          ? { [String(data.key)]: config[String(data.key)] ?? {} }
          : config,
      };
    if (path === "/config/save") {
      for (const [key, value] of Object.entries(data)) {
        const group = settingsGroups.find((g) =>
          g.fields.some((f) => f.key === key),
        );
        if (group) {
          config[group.id] ??= {};
          config[group.id][key] = value;
        }
      }
      return { data: true };
    }
    if (path === "/stat/getOverride" || path === "/stat/getStats")
      return {
        data: {
          day_income: 45200,
          month_income: 45200,
          user_total: store.users.length,
          user_count: store.users.length,
          online_nodes: 5,
          ticket_pending_total: 1,
          commission_pending_total: 0,
          month_register_total: 24,
          online_users: 12,
        },
      };
    if (path === "/stat/getOrder")
      return {
        data: {
          summary: { paid_total: 45200 },
          daily_stats: Array.from({ length: 30 }, (_, i) => ({
            date: `2026-11-${String(i + 1).padStart(2, "0")}`,
            paid_total: ((i % 7) + 1) * 2900,
          })),
        },
      };
    if (path === "/gift-card/types")
      return {
        data: [
          { value: 1, label: "余额卡" },
          { value: 2, label: "流量卡" },
          { value: 3, label: "套餐卡" },
        ],
      };
    if (path === "/payment/getPaymentMethods") return { data: ["demo"] };
    if (path === "/payment/getPaymentForm")
      return {
        data: { merchant: { label: "商户号", type: "input", value: "DEMO" } },
      };
    if (path === "/plugin/example/records/fetch") {
      let rows = pluginRows.filter(
        (r) => !data.search || String(r.domain).includes(String(data.search)),
      );
      if (data.sort_field)
        rows = [...rows].sort(
          (a, b) =>
            String(a[String(data.sort_field)]).localeCompare(
              String(b[String(data.sort_field)]),
              undefined,
              { numeric: true },
            ) * (data.sort_order === "desc" ? -1 : 1),
        );
      const size = Number(data.pageSize) || 20,
        page = Number(data.current) || 1;
      return {
        data: structuredClone(rows.slice((page - 1) * size, page * size)),
        total: rows.length,
      };
    }
    if (path === "/plugin/example/records/save") {
      const index = pluginRows.findIndex((r) => r.id === data.id);
      if (index >= 0) pluginRows[index] = { ...pluginRows[index], ...data };
      else pluginRows.push({ ...data, id: nextPluginId++ });
      return { data: true };
    }
    if (path === "/plugin/example/records/delete") {
      pluginRows = pluginRows.filter((r) => r.id !== data.id);
      return { data: true };
    }
    if (path === "/plugin/types")
      return {
        data: [
          { value: "feature", label: "功能" },
          { value: "payment", label: "支付方式" },
        ],
      };
    if (path === "/plugin/getPlugins") return { data: store.plugins };
    if (path === "/theme/getThemes")
      return { data: { themes: store.themes, active: "Xboard" } };
    if (path === "/theme/getThemeConfig" || path === "/plugin/config")
      return { data: {} };
    if (path.startsWith("/system/")) return { data: [] };
    const spec = resources.find(
      (r) =>
        r.path === path ||
        r.save === path ||
        r.create === path ||
        r.drop === path ||
        r.detail === path ||
        r.sortPath === path ||
        r.actions?.some((a) => a.path === path),
    );
    if (spec) {
      const rows = store[spec.id] ?? [];
      const identity = spec.identity ?? "id";
      if (path === spec.drop) {
        store[spec.id] = rows.filter((r) => r[identity] !== data[identity]);
        return { data: true };
      }
      if (path === spec.save || path === spec.create) {
        if (path === "/user/generate") {
          const count = Number(data.generate_count) || 1;
          const generated: string[] = [];
          for (let i = 0; i < count; i++) {
            generated.push(
              `${data.email_prefix}${count > 1 ? i + 1 : ""}@${data.email_suffix},${data.password}`,
            );
            rows.unshift({
              ...data,
              id: Math.max(0, ...rows.map((r) => Number(r.id))) + 1,
              email: `${data.email_prefix}${count > 1 ? i + 1 : ""}@${data.email_suffix}`,
              banned: false,
              plan: store.plans[0],
              transfer_enable: 128 * GiB,
              total_used: 0,
              balance: 0,
            });
          }
          if (data.download_csv)
            return new Blob(["email,password\n" + generated.join("\n")], {
              type: "text/csv",
            });
        } else if (path === "/gift-card/generate-codes") {
          for (let i = 0; i < Number(data.count || 1); i++)
            rows.unshift({
              id: Date.now() + i,
              code: `GC-DEMO-${Date.now()}-${i}`,
              status: 1,
              status_name: "可用",
              ...data,
            });
          store[spec.id] = rows;
          if (data.download_csv)
            return new Blob(
              [
                "code\n" +
                  rows
                    .slice(0, Number(data.count || 1))
                    .map((r) => r.code)
                    .join("\n"),
              ],
              { type: "text/csv" },
            );
        } else if (
          path === "/coupon/generate" &&
          !data.id &&
          Number(data.generate_count) > 0
        ) {
          const generated: string[] = [];
          for (let i = 0; i < Number(data.generate_count); i++) {
            const id = Math.max(0, ...rows.map((r) => Number(r.id))) + 1;
            const code = `COUPON-DEMO-${id}`;
            rows.unshift({ ...structuredClone(data), id, code });
            generated.push(code);
          }
          store[spec.id] = rows;
          return new Blob(["code\n" + generated.join("\n")], {
            type: "text/csv",
          });
        } else {
          if (spec.id === "plans" && data.force_update)
            for (const user of store.users)
              if (user.plan_id === data.id)
                Object.assign(user, {
                  group_id: data.group_id,
                  transfer_enable: Number(data.transfer_enable) * GiB,
                  speed_limit: data.speed_limit,
                  device_limit: data.device_limit,
                });
          const index = rows.findIndex((r) => r[identity] === data[identity]);
          if (index >= 0)
            rows[index] = { ...rows[index], ...structuredClone(data) };
          else
            rows.unshift({
              ...structuredClone(data),
              id: Math.max(0, ...rows.map((r) => Number(r.id) || 0)) + 1,
              created_at: now,
              updated_at: now,
            });
        }
        store[spec.id] = rows;
        return { data: true };
      }
      if (path === spec.sortPath) {
        const ids = Array.isArray(body)
          ? body.map((v) => record(v).id)
          : Array.isArray(data.ids)
            ? data.ids
            : [];
        store[spec.id] = [...rows].sort(
          (a, b) => ids.indexOf(a.id) - ids.indexOf(b.id),
        );
        return { data: true };
      }
      const action = spec.actions?.find((a) => a.path === path);
      if (action) {
        const key = action.identity ?? identity;
        const row = rows.find(
          (r) =>
            r[key] === data[key] ||
            r.id === data.id ||
            (Array.isArray(data.user_ids) && data.user_ids.includes(r.id)),
        );
        if (row) {
          if (path === "/user/ban") {
            for (const u of rows.filter(
              (u) =>
                Array.isArray(data.user_ids) && data.user_ids.includes(u.id),
            ))
              u.banned = true;
          } else if (path === "/ticket/reply") {
            const messages = Array.isArray(row.messages) ? row.messages : [];
            messages.push({
              id: Date.now(),
              message: data.message,
              is_me: true,
              created_at: now,
            });
            row.messages = messages;
          } else if (path === "/ticket/close") row.status = 1;
          else if (path.endsWith("/paid")) row.status = 3;
          else if (path.endsWith("/cancel")) row.status = 2;
          else if (path.endsWith("/show")) row.show = !row.show;
          else if (path.endsWith("/toggle-code"))
            row.status = data.action === "disable" ? 3 : 0;
          else if (path === "/server/manage/copy")
            rows.unshift({
              ...structuredClone(row),
              id: Math.max(0, ...rows.map((r) => Number(r.id))) + 1,
              name: String(row.name) + " 副本",
              show: 0,
            });
          else Object.assign(row, data);
        }
        return action.result
          ? {
              data:
                action.result === "text"
                  ? {
                      command: "echo DEMO_INSTALL_COMMAND",
                      token: "DEMO-TOKEN",
                    }
                  : (row ?? []),
            }
          : { data: true };
      }
      if (
        (spec.detail === path || path === spec.path) &&
        data[identity] !== undefined &&
        !data.current &&
        !data.page
      )
        return {
          data:
            rows.find((r) => String(r[identity]) === String(data[identity])) ??
            {},
        };
      let filtered = [...rows];
      if (Array.isArray(data.filter))
        for (const filter of data.filter) {
          const f = record(filter),
            raw = String(f.value),
            value = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1) : raw;
          filtered = filtered.filter((r) =>
            Array.isArray(f.value)
              ? f.value.includes(get(r, String(f.id)))
              : raw.startsWith("eq:")
                ? String(
                    typeof get(r, String(f.id)) === "boolean"
                      ? Number(get(r, String(f.id)))
                      : (get(r, String(f.id)) ?? ""),
                  ) === value
                : String(get(r, String(f.id)) ?? "")
                    .toLowerCase()
                    .includes(value.toLowerCase()),
          );
        }
      const page = Number(data.current || data.page || 1),
        size = Number(data.pageSize || data.per_page || 20);
      return spec.pagination
        ? {
            data: filtered.slice((page - 1) * size, page * size),
            total: filtered.length,
            last_page: Math.max(1, Math.ceil(filtered.length / size)),
          }
        : { data: filtered };
    }
    if (options.blob) return new Blob(["demo"], { type: "text/csv" });
    if (method === "GET") return { data: [] };
    return { data: true };
  };
}
