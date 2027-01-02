// Phát bản `next build` ngay trong tiến trình test (như sp-ocr.spec.ts): bản dev không thử ngoại tuyến được vì React chờ tệp HMR.
// Tiêu đề lấy thẳng từ next.config.ts để CSP của bản thật cũng được thử. Chạy `pnpm --dir apps/web build` trước.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import nextConfig from "../next.config";

const web = path.resolve(__dirname, "..");
const built = path.join(web, ".next/server/app");
export const hasBuild = existsSync(path.join(built, "dung.html"));
const TYPES: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".jpg": "image/jpeg", ".webp": "image/webp" };

export async function serveBuild(): Promise<{ origin: string; server: Server; seen: string[]; /** Đường dẫn bị ép trả 500. */ broken: Set<string>; /** Đường dẫn treo, không bao giờ trả lời. */ held: Set<string> }> {
  const common = (await nextConfig.headers!()).find((rule) => rule.source === "/:path*")!.headers;
  const seen: string[] = [];
  const broken = new Set<string>();
  const held = new Set<string>();
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://x");
    seen.push(`${req.method} ${req.url}`);
    for (const { key, value } of common) res.setHeader(key, value);
    const send = (file: string, type: string, cache: string) => res.writeHead(200, { "Content-Type": type, "Cache-Control": cache }).end(readFileSync(file));
    if (held.has(pathname)) return;
    if (broken.has(pathname)) return res.writeHead(500).end();
    if (pathname.startsWith("/v2/")) return res.writeHead(401, { "Content-Type": "application/json" }).end('{"detail":"Bạn cần đăng nhập.","code":"unauthorized"}');
    if (pathname === "/manifest.webmanifest") return send(path.join(built, "manifest.webmanifest.body"), "application/manifest+json", "public, max-age=0");
    const page = path.join(built, pathname === "/" ? "index.html" : `${pathname}.html`);
    if (existsSync(page)) return send(page, TYPES[".html"], "s-maxage=31536000"); // đúng như Next trả cho trang tĩnh
    const asset = pathname.startsWith("/_next/static/") ? path.join(web, ".next/static", pathname.slice("/_next/static/".length)) : path.join(web, "public", pathname);
    if (existsSync(asset) && statSync(asset).isFile()) return send(asset, TYPES[path.extname(asset)] ?? "application/octet-stream", pathname.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=0");
    res.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  return { origin: `http://localhost:${(server.address() as AddressInfo).port}`, server, seen, broken, held };
}
