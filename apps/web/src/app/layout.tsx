import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Font tự lưu (OFL), đã rút gọn còn Latin + tiếng Việt: không gọi Google Fonts lúc build hay lúc chạy, máy ngoại tuyến vẫn có
// chữ. Be Vietnam Pro dùng chung cho trang cũ lẫn SafePause; Source Serif 4 (opsz 32, trục wght 400–700) chỉ cho tiêu đề.
const beVietnamPro = localFont({
  variable: "--font-be-vietnam-pro",
  display: "swap",
  src: [
    { path: "./fonts/be-vietnam-pro-Regular.woff2", weight: "400" },
    { path: "./fonts/be-vietnam-pro-Medium.woff2", weight: "500" },
    { path: "./fonts/be-vietnam-pro-SemiBold.woff2", weight: "600" },
    { path: "./fonts/be-vietnam-pro-Bold.woff2", weight: "700" },
  ],
});
const sourceSerif = localFont({
  variable: "--font-source-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  src: "./fonts/source-serif-4.woff2",
  weight: "400 700",
});

const title = "SafePause: hỏi một câu trước khi chuyển tiền";
const description =
  "Dán tin nhắn, đường link hay số tài khoản đáng ngờ. SafePause nói mức nguy hiểm, vì sao, và bạn nên làm gì trước khi chuyển tiền.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SAFEPAUSE_SITE_URL ?? "http://localhost:3100"),
  title: { default: title, template: "%s · SafePause" },
  description,
  applicationName: "SafePause",
  appleWebApp: { capable: true, title: "SafePause", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: { type: "website", locale: "vi_VN", siteName: "SafePause", title, description },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${sourceSerif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
