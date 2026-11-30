# Litchi Admin

为 XBoard 重构的可维护管理端源码项目。使用 React 19、TypeScript、Vite、TanStack Query 和 Radix Dialog，包含 26 个页面、真实 V2 接口适配、独立演示数据、响应式布局及深浅色主题。

原仓库只有编译产物，本项目重新实现前端源码；旧版本可从 Git 历史恢复。后端沿用 XBoard，无需迁移业务数据库。

## 本地启动

推荐 Node.js 24 LTS，使用仓库内的 lockfile：

```sh
npm ci
```

将 `.env.example` 复制为 `.env.local`。仅体验界面时设置 `VITE_ENABLE_DEMO=true`，运行：

```sh
npm run dev
```

打开终端显示的地址，在登录页点击演示入口。演示数据只在内存中变化，整页刷新后重置；演示模式不会调用真实后台。

连接真实后端，在 `.env.local` 填写：

```dotenv
VITE_API_BASE=/
VITE_SECURE_PATH=your-management-path
VITE_ENABLE_DEMO=false
XBOARD_DEV_PROXY_TARGET=https://your-backend.example
```

`VITE_SECURE_PATH` 是后端管理路径，不是域名，也不是账号密码。修改环境文件后重启开发服务。使用已有的管理员账号登录；前端会检查管理员标识，最终权限由后端校验。登录页也提供当前标签页的连接设置。

## 功能

- 运营：总览、用户、订单、工单、流量排行、重置记录及操作日志。
- 订阅：套餐、优惠券、礼品卡模板、兑换码、兑换记录及统计。
- 基础设施：节点、服务器、权限组、路由；节点协议表单及高级 JSON 编辑。
- 内容与集成：公告、知识库、支付配置、邮件模板、插件和主题。
- 系统：10 组配置、系统及队列状态、工作台偏好。
- 通用交互：搜索、过滤、分页、可选列、详情抽屉、排序、当前页 CSV 导出、操作确认、错误处理、Ctrl/Cmd+K 快速查找。

各模块支持的操作和当前边界见 [功能清单](docs/FEATURES.md)。

## 构建与验证

```sh
npm run check
npm run preview
```

`check` 依次执行类型检查、24 项测试和生产构建；产物位于 `dist/`。`preview` 只预览静态构建，不提供开发代理。真实后台连接需使用同源反向代理，详见 [部署指南](docs/DEPLOYMENT.md)。

Cloudflare Pages 使用 `npm run build:cloudflare`，输出目录为 `dist`。仓库包含 API 同源代理、静态缓存与安全响应头配置；生产构建脚本强制关闭演示入口。

## 源码结构

```text
src/
  application.tsx       登录、导航、路由和工作台
  core/                 HTTP、会话、数据转换、列表参数、演示接口
  components/form.tsx   分组表单、协议/支付配置、HTML 预览
  modules/registry.ts   资源字段、列表及操作定义
  modules/              总览、资源、报表、系统配置、插件及主题
  ui.tsx                共享交互组件
  styles.css            基础视觉样式
  workspace.css         完整工作台样式
public/                 运行时配置、Pages 代理和响应头
tests/                  接口契约、数据隔离、HTTP 与代理测试
docs/                   功能、部署、重构说明及验证范围
```

## 验证状态

真实管理员登录、主要列表和系统设置读取已验证；演示环境已验证增删改、用户禁用/启用、排序、节点协议配置和配置保存回读。26 个页面在 6 种宽度、深浅主题下完成 312 项页面布局检查。

真实业务写入尚未全面联调，邮件发送、支付变更、删除等操作没有在生产环境执行。上线前应在测试后端按 [验证报告与验收清单](docs/VERIFICATION.md) 验收。项目尚未替换线上管理端。

账号密码、访问令牌和 `.env.local` 不应进入版本控制或部署包。会话令牌仅保存在当前标签页的 sessionStorage；源码中未预置管理账号。

详细接口注意事项见 [重构说明](docs/RECONSTRUCTION.md)。
