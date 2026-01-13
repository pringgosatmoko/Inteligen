export default {
  async fetch(r, e) {
    const h = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Target-URL"
    };
    if (r.method === "OPTIONS") return new Response(null, { headers: h });
    const target = r.headers.get("X-Target-URL");
    if (!target) return new Response("No Target", { status: 400, headers: h });
    const newHeaders = new Headers(r.headers);
    newHeaders.delete("X-Target-URL");
    newHeaders.delete("host");
    try {
      const res = await fetch(target, {
        method: r.method,
        headers: newHeaders,
        body: (r.method === "GET" || r.method === "HEAD") ? null : r.body,
        redirect: "follow"
      });
      const resH = new Headers(res.headers);
      Object.keys(h).forEach(k => resH.set(k, h[k]));
      return new Response(res.body, { status: res.status, headers: resH });
    } catch (err) {
      return new Response(err.message, { status: 500, headers: h });
    }
  }
};