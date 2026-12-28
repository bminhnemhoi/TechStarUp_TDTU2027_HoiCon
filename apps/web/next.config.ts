import type { NextConfig } from "next";

// Trình duyệt gọi API cùng nguồn (`/v1/*`, `/v2/*`), Next chuyển tiếp tới FastAPI ⇒ không cần CORS và token `/a/[token]`
// không đi qua máy chủ nào khác. Dev: API cổng 18000 (CLAUDE.md); prod đặt HOICON_API_URL lúc build.
const apiUrl = process.env.HOICON_API_URL ?? "http://127.0.0.1:18000";
const isDev = process.env.NODE_ENV === "development";

// CSP không dùng nonce: nonce buộc mọi trang dựng động, mất bản tĩnh và mất `/dung` ngoại tuyến. Đổi lại 'unsafe-inline' cho script
// của Next; mọi nguồn ngoài bị chặn. 'wasm-unsafe-eval' + worker blob: đọc chữ trong ảnh chạy trên máy (spec 060, SC-2).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // camera: quét QR; microphone: đọc tin bằng giọng nói. Cả hai chỉ cho chính trang này, trình duyệt vẫn hỏi người dùng.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()" },
];

// Trang có token đăng nhập một lần: không gửi Referer đi nơi khác, không cho máy tìm kiếm lập chỉ mục (spec 027, SC-003).
// Trang sự cố là dữ liệu gia đình: cùng chính sách. Đặt ở tiêu đề phản hồi, ngoài <meta> trong layout.
const privateHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Cache-Control", value: "no-store" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["*.trycloudflare.com"], // xem bản dev trên iPhone qua đường hầm HTTPS
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders }, // đứng trước: luật riêng bên dưới ghi đè Referrer-Policy
      { source: "/login/:path*", headers: privateHeaders },
      { source: "/incidents/:path*", headers: privateHeaders },
      { source: "/trace/:path*", headers: privateHeaders },
      { source: "/sim/:path*", headers: privateHeaders },
      { source: "/sim", headers: privateHeaders },
      { source: "/eval", headers: privateHeaders },
      { source: "/drills", headers: privateHeaders },
      { source: "/join/:path*", headers: privateHeaders },
      { source: "/a/:path*", headers: privateHeaders }, // trang hành động có token trong URL (rà soát 037 T009 #10)
      // SafePause (spec 060): link người thân và mã mời nằm trong URL; quản trị là dữ liệu nội bộ.
      { source: "/x/:path*", headers: privateHeaders },
      { source: "/moi/:path*", headers: privateHeaders },
      { source: "/admin/:path*", headers: privateHeaders },
      // /app là vỏ tĩnh cho PWA (service worker giữ lại để mở khi mất mạng); dữ liệu nằm ở /v2 nên chỉ chặn lập chỉ mục.
      { source: "/app/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  async rewrites() {
    return [
      { source: "/v1/:path*", destination: `${apiUrl}/v1/:path*` },
      { source: "/v2/:path*", destination: `${apiUrl}/v2/:path*` },
    ];
  },
};

export default nextConfig;
