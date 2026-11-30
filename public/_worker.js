/** Cloudflare Pages advanced-mode entry. API bodies stay streamed. */
export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if (
      !incoming.pathname.startsWith("/api/v2/") &&
      incoming.pathname !== "/api/v2"
    )
      return env.ASSETS.fetch(request);
    if (!["GET", "POST", "OPTIONS"].includes(request.method))
      return Response.json({ message: "不支持的请求方式" }, { status: 405 });
    if (!env.XBOARD_API_BASE)
      return Response.json({ message: "后台接口尚未配置" }, { status: 503 });
    let target;
    try {
      target = new URL(env.XBOARD_API_BASE);
      if (
        !["https:", "http:"].includes(target.protocol) ||
        target.username ||
        target.password ||
        target.origin === incoming.origin
      )
        throw new Error("invalid upstream");
    } catch {
      return Response.json({ message: "后台接口配置无效" }, { status: 503 });
    }
    target.pathname = target.pathname.replace(/\/$/, "") + incoming.pathname;
    target.search = incoming.search;
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("cookie");
    headers.set("origin", target.origin);
    headers.set("referer", target.origin + "/");
    try {
      const upstream = await fetch(
        new Request(new Request(target, request), {
          headers,
          redirect: "manual",
        }),
      );
      if (upstream.status >= 300 && upstream.status < 400)
        return Response.json(
          { message: "后台接口发生重定向，请检查来源地址。" },
          { status: 502, headers: { "cache-control": "private, no-store" } },
        );
      const response = new Response(upstream.body, upstream);
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("x-content-type-options", "nosniff");
      response.headers.delete("set-cookie");
      console.log(
        JSON.stringify({
          event: "admin_api",
          method: request.method,
          status: response.status,
        }),
      );
      return response;
    } catch {
      console.error(
        JSON.stringify({
          event: "admin_api_unavailable",
          method: request.method,
        }),
      );
      return Response.json(
        { message: "后台暂时无法连接，请稍后重新读取。" },
        { status: 502, headers: { "cache-control": "private, no-store" } },
      );
    }
  },
};
