// Read-only check of the homepage and its same-origin Next.js assets.
const base = new URL(process.argv[2] || "http://127.0.0.1:3000");
const get = (url) => fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
const page = await get(base);
if (!page.ok || !/text\/html/i.test(page.headers.get("content-type") || "")) {
  throw new Error("Homepage did not return successful HTML: " + page.status);
}
const html = await page.text();
const assets = new Map();
for (const match of html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)) {
  const url = new URL(match[1].replace(/&amp;/g, "&"), base);
  if (url.origin !== base.origin || !url.pathname.startsWith("/_next/static/")) continue;
  if (/\.(css|js)$/.test(url.pathname)) assets.set(url.href, url.pathname.endsWith(".css") ? "css" : "js");
}
if (![...assets.values()].includes("css") || ![...assets.values()].includes("js")) {
  throw new Error("Homepage does not reference both Next.js CSS and JS assets");
}
for (const [url, type] of assets) {
  const response = await get(url);
  const mime = response.headers.get("content-type") || "";
  const body = await response.text();
  const validMime = type === "css" ? /^text\/css\b/i.test(mime) : /^(?:text|application)\/(?:javascript|ecmascript)\b/i.test(mime);
  if (!response.ok || !validMime || !body.trim() || /^\s*<(?:!doctype|html)/i.test(body)) {
    throw new Error("Invalid asset " + new URL(url).pathname + ": HTTP " + response.status + ", MIME " + mime);
  }
  console.log("PASS", new URL(url).pathname, response.status, mime, Buffer.byteLength(body));
}
console.log("Frontend assets PASS:", assets.size);
