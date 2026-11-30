import type { Field } from "../core/types.ts";
const f = (
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  extra: Partial<Field> = {},
): Field => ({ key, label, kind, ...extra });
const b = (key: string, label: string) => f(key, label, "boolean");
const n = (key: string, label: string, extra: Partial<Field> = {}) =>
  f(key, label, "number", { min: 0, step: 1, ...extra });
export const settingsGroups: {
  id: string;
  title: string;
  description: string;
  fields: Field[];
}[] = [
  {
    id: "site",
    title: "站点设置",
    description: "站点品牌、访问地址与注册规则。",
    fields: [
      f("app_name", "站点名称"),
      f("app_description", "站点描述", "textarea"),
      f("app_url", "站点网址"),
      f("logo", "Logo 地址"),
      f("subscribe_url", "订阅 URL"),
      f("tos_url", "用户条款 URL"),
      f("currency", "货币单位"),
      f("currency_symbol", "货币符号"),
      b("force_https", "强制 HTTPS"),
      b("stop_register", "停止新用户注册"),
      b("ticket_must_wait_reply", "工单需等待管理员回复"),
      f("try_out_plan_id", "注册试用套餐", "select", { source: "plans" }),
      n("try_out_hour", "试用时长（小时）"),
    ],
  },
  {
    id: "safe",
    title: "安全设置",
    description: "登录、注册与验证规则。更改管理路径后需要重新登录。",
    fields: [
      f("secure_path", "管理路径"),
      b("email_verify", "注册邮箱验证"),
      b("safe_mode_enable", "安全模式"),
      b("email_whitelist_enable", "开启邮箱白名单"),
      f("email_whitelist_suffix", "邮箱白名单后缀", "array"),
      b("email_gmail_limit_enable", "限制 Gmail 别名"),
      b("captcha_enable", "开启验证码"),
      f("captcha_type", "验证码类型", "select", {
        options: [
          { value: "recaptcha", label: "reCAPTCHA" },
          { value: "recaptcha_v3", label: "reCAPTCHA v3" },
          { value: "turnstile", label: "Cloudflare Turnstile" },
        ],
      }),
      f("recaptcha_key", "reCAPTCHA 密钥", "password"),
      f("recaptcha_site_key", "reCAPTCHA 站点密钥"),
      f("recaptcha_v3_secret_key", "reCAPTCHA v3 密钥", "password"),
      f("recaptcha_v3_site_key", "reCAPTCHA v3 站点密钥"),
      n("recaptcha_v3_score_threshold", "reCAPTCHA v3 阈值", {
        step: 0.1,
        max: 1,
      }),
      f("turnstile_secret_key", "Turnstile 密钥", "password"),
      f("turnstile_site_key", "Turnstile 站点密钥"),
      b("register_limit_by_ip_enable", "限制同 IP 注册"),
      n("register_limit_count", "同 IP 注册上限"),
      n("register_limit_expire", "注册限制时长（分钟）"),
      b("password_limit_enable", "限制密码错误次数"),
      n("password_limit_count", "密码错误上限"),
      n("password_limit_expire", "密码错误锁定时长（分钟）"),
    ],
  },
  {
    id: "subscribe",
    title: "订阅设置",
    description: "套餐切换、流量重置与订阅展示规则。",
    fields: [
      b("plan_change_enable", "允许切换套餐"),
      b("surplus_enable", "允许折抵剩余价值"),
      f("reset_traffic_method", "流量重置方式", "select", {
        options: [
          { value: 0, label: "每月 1 日" },
          { value: 1, label: "按订单日期" },
          { value: 2, label: "不重置" },
          { value: 3, label: "每年 1 月 1 日" },
          { value: 4, label: "按年重置" },
        ],
      }),
      n("new_order_event_id", "新购订单事件 ID"),
      n("renew_order_event_id", "续费订单事件 ID"),
      n("change_order_event_id", "套餐变更事件 ID"),
      b("show_info_to_server_enable", "向服务端显示账户信息"),
      b("show_protocol_to_server_enable", "向服务端显示协议信息"),
      f("subscribe_path", "订阅路径"),
    ],
  },
  {
    id: "invite",
    title: "邀请与佣金",
    description: "邀请奖励、佣金确认与提现规则。",
    fields: [
      b("invite_force", "强制邀请码注册"),
      n("invite_commission", "默认返利比例（%）", { max: 100 }),
      n("invite_gen_limit", "邀请码生成上限"),
      b("invite_never_expire", "邀请码永久有效"),
      b("commission_first_time_enable", "仅首次购买返利"),
      b("commission_auto_check_enable", "自动确认佣金"),
      n("commission_withdraw_limit", "最低提现金额", { step: 0.01 }),
      f("commission_withdraw_method", "提现方式", "array"),
      b("withdraw_close_enable", "关闭提现"),
      b("commission_distribution_enable", "开启分销"),
      n("commission_distribution_l1", "一级佣金比例", { max: 100 }),
      n("commission_distribution_l2", "二级佣金比例", { max: 100 }),
      n("commission_distribution_l3", "三级佣金比例", { max: 100 }),
    ],
  },
  {
    id: "server",
    title: "节点配置",
    description: "节点通信与设备限制。",
    fields: [
      f("server_token", "服务端通信令牌", "password"),
      n("server_pull_interval", "拉取间隔（秒）"),
      n("server_push_interval", "上报间隔（秒）"),
      f("device_limit_mode", "设备限制模式", "select", {
        options: [
          { value: 0, label: "传统模式" },
          { value: 1, label: "动态模式" },
        ],
      }),
      b("server_ws_enable", "开启 WebSocket 通信"),
      f("server_ws_url", "WebSocket 地址"),
    ],
  },
  {
    id: "email",
    title: "邮件设置",
    description: "配置发件服务。邮件发送仅在明确点击发送时执行。",
    fields: [
      f("email_host", "SMTP 主机"),
      f("email_port", "SMTP 端口"),
      f("email_username", "SMTP 用户名"),
      f("email_password", "SMTP 密码", "password"),
      f("email_encryption", "加密方式", "select", {
        options: [
          { value: "tls", label: "TLS" },
          { value: "ssl", label: "SSL" },
        ],
      }),
      f("email_from_address", "发件人邮箱", "email"),
      b("remind_mail_enable", "开启提醒邮件"),
    ],
  },
  {
    id: "telegram",
    title: "Telegram",
    description: "机器人、通知和用户群组配置。",
    fields: [
      b("telegram_bot_enable", "启用 Telegram 机器人"),
      f("telegram_bot_token", "机器人 Token", "password"),
      f("telegram_webhook_url", "Webhook 地址"),
      f("telegram_discuss_link", "官方群组链接"),
    ],
  },
  {
    id: "app",
    title: "客户端下载",
    description: "桌面与移动客户端版本和下载地址。",
    fields: ["windows", "macos", "android"].flatMap((platform) => [
      f(platform + "_version", platform + " 版本"),
      f(platform + "_download_url", platform + " 下载地址"),
    ]),
  },
  {
    id: "frontend",
    title: "主题外观",
    description: "站点主题与背景配置。",
    fields: [
      f("frontend_theme", "当前主题"),
      f("frontend_theme_sidebar", "侧栏风格", "select", {
        options: [
          { value: "light", label: "浅色" },
          { value: "dark", label: "深色" },
        ],
      }),
      f("frontend_theme_header", "页头风格", "select", {
        options: [
          { value: "light", label: "浅色" },
          { value: "dark", label: "深色" },
        ],
      }),
      f("frontend_theme_color", "主题配色", "select", {
        options: [
          { value: "default", label: "默认" },
          { value: "darkblue", label: "深蓝" },
          { value: "black", label: "黑色" },
          { value: "green", label: "绿色" },
        ],
      }),
      f("frontend_background_url", "背景图片 URL"),
    ],
  },
  {
    id: "subscribe_template",
    title: "订阅模板",
    description: "管理各客户端的订阅模板原文。",
    fields: [
      "singbox",
      "clash",
      "clashmeta",
      "stash",
      "surge",
      "surfboard",
    ].map((key) => f("subscribe_template_" + key, key + " 模板", "textarea")),
  },
];
