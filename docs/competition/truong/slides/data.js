// Số liệu cho các biểu đồ trong bộ slide. Mỗi khối có nguồn; câu chữ và con số theo ../FACTS.md.
// Đổi số ở đây thì chạy lại: python -X utf8 build.py
window.DATA = {
  // Trang báo thật. Số là cột "n" trong ../assets/news/news.json (build.py chép sang news.js).
  news: {
    // Slide 2: [n, trái, trên, góc xoay, chiều cao khung] của ba trang báo có ảnh (bản -page), mỗi trang rộng 548px.
    // Khung thấp hơn ảnh thì phần cuối trang nằm ngoài khung; tên báo, tiêu đề, ngày luôn nằm trong khung.
    // Chỉ dùng bản -page nhóm ảnh báo đã xác nhận an toàn (không có người nhận diện được).
    wall: [
      [11, 6, 26, -0.8, 500],
      [36, 590, 4, 0.7, 536],
      [7, 1174, 12, -0.6, 528],
    ],
    // Slide 4 chọn bài ngay trong index.html (thuộc tính data-news).
    // Ghi chú thận trọng in kèm trong danh sách ở phụ lục.
    notes: { 1: "bài tâm sự độc giả", 3: "số liệu nội bộ MoMo" },
  },

  // Slide 3. FTC Consumer Sentinel Network Data Book 2024, trang 13 (đã mở bảng gốc 20/11/2026). Chỉ lấy hai nhóm tuổi để dễ đọc.
  age: {
    groups: ["20–29", "70–79"],
    lossPct: [44, 24], // % báo cáo lừa đảo có mất tiền
    medianUsd: [417, 1000], // trung vị số tiền mất mỗi vụ, USD
    source:
      "Nguồn: Ủy ban Thương mại Liên bang Mỹ (FTC), Consumer Sentinel Network Data Book 2024, trang 13; số liệu của Mỹ, dùng để minh họa.",
  },

  // Slide 14. Ước tính của nhóm (công thức ở FACTS.md mục D); vẽ diện tích hình tròn đúng tỷ lệ số hộ.
  market: {
    tiers: [
      { hh: 27.3e6, big: "khoảng 27 triệu hộ", small: "có Internet trên cả nước" },
      { hh: 2.2e6, big: "khoảng 2,2 triệu hộ", small: "dùng Android ở TP.HCM" },
      { hh: 7500, big: "7.500 hộ trả phí", small: "mục tiêu năm 2029, kịch bản cơ sở" },
    ],
    source:
      "Nguồn số nền: Cục Thống kê (Khảo sát mức sống dân cư 2025, dân số 2025) và StatCounter 07/2026; phần quy đổi ra số hộ là ước tính của nhóm.",
  },

  // Slide 19. Kịch bản cơ sở của nhóm, triệu đồng (FACTS.md mục D).
  finance: {
    years: [2027, 2028, 2029],
    series: [
      { key: "Đối tác", values: [175.0, 1950.0, 6150.0] },
      { key: "Gói gia đình", values: [162.0, 972.0, 2835.0] },
      { key: "Tài trợ", values: [120.0, 320.0, 600.0] },
    ],
    total: [457.0, 3242.0, 9585.0],
    source:
      "Nguồn: dự báo của nhóm, kịch bản cơ sở. Phần lớn doanh thu 2029 đến từ đối tác trong khi nhóm chưa có đối tác nào; giá là mức dự kiến, chưa khảo sát.",
  },
};
