// Cloudflare Worker entry: /api/* goes to the D1 API, everything else is served from ./site
import { onRequest } from "./api.js";
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return onRequest({ request, env, ctx });
    return env.ASSETS.fetch(request);
  }
};
