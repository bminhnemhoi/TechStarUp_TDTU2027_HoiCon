"use client";

// Chỉ hiện khi chính layout gốc hỏng, lúc đó CSS chung có thể chưa tải được: kiểu viết thẳng, không dùng thành phần nào.
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="vi">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", alignContent: "center", justifyItems: "start", gap: 20, padding: 24, background: "#FFF6F0", color: "#1A1626", font: "18px/1.6 system-ui, sans-serif" }}>
        <title>SafePause đang gặp lỗi</title>
        <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.15 }}>SafePause đang gặp lỗi</h1>
        <p style={{ margin: 0, maxWidth: 480 }}>Lỗi ở phía chúng tôi. Đang bị giục chuyển tiền thì bạn cứ dừng lại đã, rồi gọi người nhà bằng số bạn vẫn lưu.</p>
        <button type="button" onClick={retry} style={{ minHeight: 56, padding: "0 28px", border: 0, borderRadius: 12, background: "#0A4F46", color: "#FFF6F0", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
          Thử lại
        </button>
      </body>
    </html>
  );
}
