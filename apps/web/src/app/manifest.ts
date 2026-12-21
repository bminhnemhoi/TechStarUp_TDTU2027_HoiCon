import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "SafePause",
    short_name: "SafePause",
    description: "Hỏi một câu trước khi chuyển tiền. Kiểm tin nhắn, đường link, mã QR đáng ngờ.",
    lang: "vi",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#FBF8F3",
    theme_color: "#FBF8F3",
    categories: ["security", "finance", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Khoan chuyển tiền đã", short_name: "Dừng", url: "/dung", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Đang nghe máy lạ", short_name: "Nghe máy", url: "/goi", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Kiểm ảnh chụp màn hình", short_name: "Kiểm ảnh", url: "/app?mo=anh", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Lỡ chuyển tiền rồi", short_name: "Giờ vàng", url: "/app/gio-vang", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    // Android: mục SafePause trong bảng chia sẻ. Service worker bắt yêu cầu này ngay trên máy, không gửi lên máy chủ.
    share_target: {
      action: "/app/nhan",
      method: "POST",
      enctype: "multipart/form-data",
      params: { title: "title", text: "text", url: "url", files: [{ name: "image", accept: ["image/*"] }] },
    },
  };
}
