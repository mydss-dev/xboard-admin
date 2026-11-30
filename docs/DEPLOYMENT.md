# 环境与部署

## 环境变量

| 名称 | 位置 | 含义 |
| --- | --- | --- |
| VITE_API_BASE | 普通构建/开发 | API 来源，推荐 / |
| VITE_SECURE_PATH | 普通构建/开发 | 管理路径，不含 /api/v2 |
| VITE_ENABLE_DEMO | 普通构建/开发 | 仅 true 开启演示；生产关闭 |
| XBOARD_DEV_PROXY_TARGET | Vite 开发服务器 | 后端来源，不打包到浏览器 |
| XBOARD_API_BASE | Pages 构建及运行时 | 后端来源，如 https://backend.example.com，建议不附加路径 |
| XBOARD_SECURE_PATH | Pages 构建 | 后端管理路径 |
| XBOARD_APP_NAME | Pages 构建，可选 | 工作台显示名称 |

VITE_ 值及管理路径最终可被浏览器读取，不能当作秘密。账号、密码、令牌不能放入这些变量。环境文件不进入 Git。

public/settings.js 默认不覆写构建值。可通过 `window.LITCHI_ADMIN_CONFIG={apiBase:'/',securePath:'...',demoEnabled:false,appName:'...'}` 提供公开运行时配置。当前标签页的连接设置优先；配置变更后可在连接设置重新填写。

## Cloudflare Pages

1. 创建独立预览项目，关联开发分支，暂不覆盖旧管理端。
2. Node 选 24，安装使用 npm ci，构建命令 `npm run build:cloudflare`，输出目录 dist。
3. 在对应 Preview/Production 环境设置 XBOARD_API_BASE、XBOARD_SECURE_PATH，可选 XBOARD_APP_NAME。XBOARD_API_BASE 同时供构建和代理运行时使用，不要仅提供给构建进程。
4. Pages Functions 兼容日期使用部署当天或已验证日期（本次验收为 2026-11-30）。产物的 _worker.js 使用高级模式，_routes.json 限定 API 路径。
5. 部署后检查 settings.js 已关闭演示、登录返回 JSON、管理列表正常、退出后无法读取；完成测试后端的写入验收后再切换生产。

脚本强制关闭演示并使用同源 API；后端来源不写入公开配置。浏览器访问 Pages 的 /api/v2/...，由代理转发到后端相同路径。

public/_headers 的 CSP 默认仅允许同源接口，不要在此配置下将浏览器 API 地址改为跨域。代理不缓存、不透传 Cookie/Set-Cookie、不跟随重定向，仅记录方法和状态。可在 Pages Functions 实时日志排查问题，使用 Pages 对应能力。

官方说明：[高级模式](https://developers.cloudflare.com/pages/functions/advanced-mode/)、[环境变量](https://developers.cloudflare.com/pages/functions/bindings/#environment-variables)。

## Nginx / 自托管

运行 npm run build，将 dist 静态文件部署至根目录。_worker.js、_routes.json、_headers 是 Pages 专用文件，Nginx 不执行它们；应排除或禁止直接访问，并自行配置 API 代理和响应头。

参考片段（替换域名，合并到已有 HTTPS server）：

```nginx
root /var/www/litchi-admin;
index index.html;

location /api/v2/ {
    proxy_pass https://backend.example.com;
    proxy_ssl_server_name on;
    proxy_set_header Host backend.example.com;
    proxy_set_header Authorization $http_authorization;
    proxy_set_header Cookie "";
    proxy_hide_header Set-Cookie;
    proxy_no_cache 1;
    proxy_cache_bypass 1;
    add_header Cache-Control "private, no-store" always;
}
location = /settings.js {
    add_header Cache-Control "no-store" always;
}
location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}
location ~ ^/_(worker\.js|routes\.json|headers)$ { deny all; }
location / { try_files $uri $uri/ /index.html; }
```

使用 HashRouter，页面路径形如 /#/users。与旧后台共域时确保 /api/v2/ 继续指向后端，避免 HTML 接管接口。使用 HTTPS，并参考 public/_headers 配置站点响应头。

## 验收与回退

保留旧部署，在新预览环境验收。切换只替换前端，不改数据库结构；回退恢复旧部署及其配置。不要为了预览改变业务数据、真实支付或邮件服务配置。

常见问题：

- 返回 HTML：接口被 SPA 回退接管，或后端地址错误。
- 401/403：检查账号、原样授权字符串及后端权限。
- 管理接口 404：核对 secure_path；修改管理路径后需更新部署配置并重新登录。
- Pages 503：检查运行时 XBOARD_API_BASE 绑定。
- 开发可用、preview 不通：vite preview 不使用开发代理，需单独代理。
- 保存结果未确认：先刷新并核对记录，再决定是否重新提交。
