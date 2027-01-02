---
name: SafePause
description: Một trang web cũng là dấu tạm dừng, hai mảng và cái khe ở giữa.
colors:
  ink: "#1a1626"
  navy: "#0e5d53"
  deep: "#0a4f46"
  tint: "#e3f1ee"
  butter: "#ffe15a"
  paper: "#fff6f0"
  sheet: "#fffdfb"
  sand: "#ffe9dd"
  line: "#f0d9cc"
  edge: "#8f6a5b"
  mute: "#5a3e36"
  on-ink-mute: "#cfe6e1"
  stop: "#0f6e62"
  stop-fill: "#0f6e62"
  stop-press: "#8c2f10"
  stop-text: "#8c2f10"
  stop-glow: "#ffe15a"
  safe: "#1e7b53"
  warn: "#a66300"
  danger: "#dc2626"
  danger-text: "#991b1b"
  unknown: "#75839a"
  focus: "#005fcc"
typography:
  display:
    fontFamily: "Nunito, ui-rounded, sans-serif"
    fontSize: "clamp(2.25rem, 1.5rem + 3.2vw, 4.25rem)"
    fontWeight: 900
    lineHeight: 1.1
  headline:
    fontFamily: "Nunito, ui-rounded, sans-serif"
    fontSize: "clamp(1.875rem, 1.35rem + 2.2vw, 3.125rem)"
    fontWeight: 900
    lineHeight: 1.14
  subhead:
    fontFamily: "Nunito, ui-rounded, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 900
    lineHeight: "2.05rem"
  title:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: "1.65rem"
  body:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: "1.7rem"
  small:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.45rem"
  caption:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.3rem"
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1.25rem"
  slab: "1.5rem"
  shield: "6rem"
components:
  button-stop:
    backgroundColor: "{colors.deep}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
  button-primary:
    backgroundColor: "{colors.deep}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
---

# Design System: SafePause

Giá trị chuẩn nằm ở `src/app/sp-tokens.css`; lớp và thành phần ở `src/app/sp.css`, `src/components/sp/`. Chỉ áp dụng trong `SpRoot`; các trang HỏiCon cũ giữ hệ riêng.

## Overview

**Creative North Star: "Cái khe giữa hai mảng"**

Logo là khiên tách đôi, cũng là dấu tạm dừng. Cả trang lặp lại hình đó: hai mảng đặc và một khe giấy ở giữa. Khi đang kiểm, hai mảng tách ra và vạch chạy qua khe; kết luận hiện ra từ khe. Chuyển động chỉ có ở chỗ nó mang nghĩa đó.

**Key Characteristics:**
- Mảng màu đặc trên nền đào nhạt; nút có gờ dưới và lún xuống khi bấm; mỗi nhóm việc một thẻ (`sp-panel`, `sp-row-card`).
- Tiêu đề Nunito đậm, tròn, cùng chữ với landing và app Android; Be Vietnam Pro cho mọi thứ còn lại.
- Ảnh người Việt thật, có ghi tên người chụp.

## Colors

### Primary
- **Mực** (ink): chỉ để viết chữ.
- **Ngọc đậm** (deep): nút chính và mảng nền đậm. Trên mảng này nút chính đổi sang vàng bơ.
- **Vàng bơ** (butter): biểu tượng, câu cần đọc lên. Không làm chữ trên nền sáng.

### Secondary
- **Ngọc tươi** (stop, stop-fill): biểu tượng, gạch chân, dấu nhấn. `stop-text`, `stop-press`, `high` là cam cháy, chỉ dành cho mức "nhiều dấu hiệu lừa đảo" và lời cấm.

### Neutral
- **Giấy** (paper) là nền; **cát** (sand) là mảng phụ; **tờ** (sheet) cho ô nhập và tấm nổi; **mờ** (mute) cho chữ phụ.

**The Không Chỉ Màu Rule.** Mức rủi ro luôn gồm màu, biểu tượng và chữ. `unknown` là xám xanh với dấu hỏi, không bao giờ xanh lá.

## Typography

**Display Font:** Nunito (nét 900). **Body Font:** Be Vietnam Pro. Cả hai tự lưu, đủ dấu tiếng Việt.

Tiếng Việt chồng dấu: dòng tiêu đề không xuống dưới 1.1. Đoạn đọc dài rộng tối đa 42rem. Số trong bảng dùng chữ số đều bề ngang (`sp-num`); số lớn đứng riêng thì không.

## Layout

- `sp-slabs`: hai mảng cạnh nhau từ 62rem, xếp chồng trên điện thoại, khe `clamp(0.5rem, 1.1vw, 1rem)`.
- `sp-beats` (trang chủ, `call-beats.tsx`): mỗi nhịp cuộc gọi là hai mảng iPhone | Android; hai máy làm như nhau thì một mảng phủ qua khe, mảng cam là lúc cúp máy; máy không làm được gì thì chỉ còn viền đứt. Chuyển động theo cuộn bằng `animation-timeline: view()`, chỉ dịch chỗ, tắt khi giảm chuyển động.
- `sp-wrap`: bề rộng đọc, lề `clamp(1.125rem, 4vw, 3.5rem)`.
- Quản trị: một mảng ngọc đậm bên trái là danh mục, phần còn lại là bảng; điện thoại thì danh mục thành dải cuộn ngang, mỗi dòng bảng thành một khối có nhãn.

## Elevation & Depth

Thẻ nội dung có bóng ấm rất nhẹ (`shadow-sp-card`), nút có gờ dưới. Bóng lớn (`shadow-sp-sheet`) chỉ dành cho thứ thật sự nằm trên trang: hộp thoại, thông báo, thẻ đặt trên ảnh.

## Shapes

Góc ngoài phía dưới của mỗi mảng bo rất lớn như đáy khiên; các góc còn lại bo vừa. Góc sát khe luôn nhỏ để khe đọc ra là một vạch thẳng. Điện thoại vẽ ở trang chủ là hình minh họa, có bo góc và màu riêng của nó, không lấy làm chuẩn.

## Components

- **Nút:** `stop`, `primary`, `line`, `quiet`, `paper`, `danger`. Đang chạy thì hiện hai vạch nhịp, không dùng vòng xoay.
- **Ô nhập:** nhãn luôn hiện phía trên, lỗi nằm ngay dưới ô kèm biểu tượng, con trỏ tự về ô sai đầu tiên.
- **Chọn một trong vài kiểu** (`Segmented`): nhóm radio thật, dùng được phím mũi tên.
- **Nhãn mức** (`VerdictBadge`), **bảng** (`sp-table`), **tấm trượt** (`Sheet`), **trạng thái trống, lỗi, chờ**: dùng lại, không vẽ kiểu mới.
- **Biểu đồ:** SVG viết tay, một trục, thanh mảnh, con số in cạnh thanh.

## Do's and Don'ts

### Do:
- **Do** viết nút bằng động từ nói rõ kết quả: "Giữ chỗ, chưa trả tiền".
- **Do** nói việc làm tiếp theo ở màn trống và màn lỗi.
- **Do** gom mỗi nhóm việc vào một thẻ; trong thẻ thì chia bằng đường kẻ, không lồng thẻ.

### Don't:
- **Don't** dùng lưới thẻ gồm biểu tượng, tiêu đề và một câu.
- **Don't** đặt nhãn nhỏ viết hoa phía trên tiêu đề, hay đánh số 01, 02, 03 để trang trí.
- **Don't** dùng chữ đổ màu, kính mờ, emoji.
- **Don't** hiện số chưa đo hoặc không rõ nguồn.
