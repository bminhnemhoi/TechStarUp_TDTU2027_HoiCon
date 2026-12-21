# R7 — Phát hiện lừa đảo bằng LLM: học gì cho SafePause

Ngày tra: 21/12/2026. Đã mở cả 14 nguồn, nhưng phần lớn **chỉ đọc tóm tắt**, nên số liệu là số tác giả công bố. Không con số nào dưới đây là của SafePause. Không nhắc lại R2 và R4.

## 14 công trình

| # | Công trình | Làm gì, số đo chính | Nên lấy | Không nên lấy |
|---|---|---|---|---|
| 1 | [SpaLLM-Guard](https://arxiv.org/abs/2501.04985), 2025 | LLM lọc SMS. Không ví dụ thì "không đáng tin"; Mixtral tinh chỉnh đúng 98,6% | Luôn kèm ví dụ trong prompt | Tự tinh chỉnh mô hình: thiếu dữ liệu và thời gian |
| 2 | [Topcuoglu và cs.](https://arxiv.org/abs/2607.17353), 07/2026 | 9 LLM trên dữ liệu thật. Prompt tốt nâng được mô hình nhỏ; LLM gặp kiểu lừa mới tốt hơn BERT | Mô hình nhỏ cộng prompt tốt là đủ để bắt đầu | Bộ phân loại chỉ học từ tin cũ |
| 3 | [PreScam](https://arxiv.org/abs/2605.12243), 05/2026 | 11.573 hội thoại, 20 nhóm. Mô hình theo dõi leo thang kém | Hỏi thêm tin trước đó khi một tin đứng riêng còn mơ hồ | Tự đoán "sắp mất tiền" từ hội thoại |
| 4 | [Fraud-R1](https://arxiv.org/abs/2502.12904), ACL 2025 Findings | 8.564 ca, 15 LLM. Yếu với đóng vai và việc làm giả; kém đều giữa Trung và Anh | Ca kiểm riêng cho việc làm giả và tiếng Việt | Suy kết quả tiếng Anh sang tiếng Việt |
| 5 | [Scam Shield / HSDS](https://arxiv.org/abs/2511.01746), 11/2025 | 4 bộ phân loại bỏ phiếu, chỉ ca khó mới hỏi LLM | Luật trước, LLM cho ca mơ hồ | Bốn mô hình song song |
| 6 | [SmishX](https://www.usenix.org/conference/soups2025/presentation/wang), SOUPS 2025 | Thêm ngữ cảnh tên miền, thương hiệu, chuyển hướng: đúng 98,8%; 175 người, SUS 82,6 | Đưa kết quả tra tên miền vào prompt như dữ kiện | Tự mở liên kết lạ từ máy chủ ở MVP |
| 7 | [Sanjari và cs.](https://arxiv.org/abs/2612.15995), 12/2026 | 6 mô hình nhỏ, 2.107 SMS. Diễn đạt lại né tốt nhất; ký tự nhiễu gây báo nhầm; **đòi giải thích có thể làm đổi nhãn** | Chốt nhãn trước, giải thích sau | Coi chữ sai chính tả là bằng chứng mạnh |
| 8 | [KnowPhish](https://arxiv.org/abs/2403.02253), USENIX Security 2024 | Kho khoảng 20.000 thương hiệu, so thương hiệu tự xưng với tên miền thật | Chính là `official_domains.vn.json` | Nhận diện logo từ ảnh |
| 9 | [PhishAgent](https://arxiv.org/abs/2408.10738), AAAI 2025 | Ghép kho trong máy với tra cứu trực tuyến | Nói rõ "không có trong danh bạ" khác với "giả" | Phụ thuộc tra cứu trực tuyến lúc khẩn |
| 10 | [Cau và cs.](https://arxiv.org/abs/2507.07916), bản 12/2025 | 750 người. Giải thích do LLM viết ngang chuyên gia. Nêu dấu hiệu tốt hơn với tin giả; "sẽ bình thường nếu…" giảm báo nhầm | Đổi kiểu giải thích theo mức rủi ro | Một mẫu giải thích cho mọi mức |
| 11 | [PhishXplain](https://arxiv.org/abs/2505.06836), 05/2025 | Cảnh báo được 94% của 7.091 trang; 150 người, người ít kỹ năng lợi nhất | Lời cảnh báo nêu đúng chi tiết của tin | Cảnh báo chung chung |
| 12 | [The Attacker Moves Second](https://arxiv.org/abs/2510.09023), 10/2025 | 12 lớp chống chèn lệnh đều bị vượt, đa số trên 90% | Thiết kế để chèn lệnh **không hạ được mức** | Tin vào bộ lọc chèn lệnh |
| 13 | [Spotlighting](https://arxiv.org/abs/2403.14720), 03/2024 | Đánh dấu văn bản lạ: tấn công thành công từ trên 50% xuống dưới 2% | Giữ `<untrusted>` như lớp đầu, rẻ | Coi là đủ: nguồn 12 cho thấy kẻ thích nghi vượt được |
| 14 | [Deng và cs.](https://arxiv.org/abs/2501.10803), CHI 2025 | 124 bài đăng, 16.872 bình luận về giúp cha mẹ già. Người già có thể từ chối giúp đỡ | Viết sẵn câu để con cháu nói chuyện, giữ thể diện | Báo con cháu mà không xin phép |

**Về "khoảng dừng":** nghiên cứu cho thấy cảnh báo chủ động mạnh hơn cảnh báo thụ động, và tác dụng giảm khi lặp lại nhiều (đã có ở R2, lần này chỉ thấy qua tìm kiếm). Vì vậy đừng hiện menu cho mọi app và mọi người.

## Cách ghép luật, dữ liệu và LLM

```
mức = max(luật, dữ_liệu, AI)        # AI chỉ nâng, không bao giờ hạ
AI lỗi, quá giờ hoặc sai định dạng  -> mức = max(luật, dữ_liệu), ghi rõ "chưa có ý kiến AI"
```

Ba mức cho phần dữ liệu tên miền:

- Tin tự xưng một thương hiệu nhưng liên kết trỏ chỗ khác: **ít nhất mức cao**.
- Tên miền không có trong danh bạ: "chưa xác minh được", không tự kết luận là giả.
- Tên miền đúng danh bạ: chỉ là dữ kiện. **Không hạ mức**, vì tin vẫn có thể đòi OTP hay chuyển tiền.

## 8 đề xuất

1. **So thương hiệu tự xưng với tên miền chính thức** trước khi hỏi LLM. So theo tên miền gốc, không so chuỗi con: `vietcombank.vn-xyz.top` có gốc là `vn-xyz.top`. *(nguồn 6, 8, 9 — tin cậy cao)*
2. **Giữ công thức `max`.** Chèn lệnh thành công khi đó chỉ làm AI im lặng, không biến tin nguy hiểm thành an toàn. *(12, 13 — cao)*
3. **Chốt nhãn trước, viết giải thích sau.** Trong JSON, đặt trường nhãn và dấu hiệu trước trường giải thích, hoặc tách hai bước. *(7 — vừa: một nghiên cứu, mô hình nhỏ)*
4. **Đưa ví dụ tiếng Việt vào prompt theo cặp**: tin lừa và tin thật gần giống nó, như tin phạt nguội giả cạnh thông báo hồ sơ dịch vụ công thật. Nhất định có việc làm giả. Không lấy ví dụ từ bộ khóa. *(1, 2, 4 — vừa)*
5. **Đổi cách giải thích theo mức.** Mức cao: trích đúng cụm từ trong tin. Mức chưa rõ: "tin này bình thường nếu bác đã đặt hàng và không phải trả trước". *(10, 11 — vừa)*
6. **Chuẩn hóa chữ trước khi chạy luật**: bỏ dấu, chuẩn NFC, 0/o, 1/l/I, chữ Kirin giống Latin, dấu chấm và khoảng trắng chen giữa. Riêng việc có ký tự nhiễu chỉ là bằng chứng yếu. *(7 — vừa)*
7. **Hỏi thêm ngữ cảnh khi tin quá ngắn.** Tin mượn tiền của người quen không có dấu hiệu nào trong chữ; câu trả lời đúng là "gọi lại số cũ để hỏi", không phải "an toàn". *(3 — vừa)*
8. **Chỉ hỏi LLM khi luật chưa chắc**, và thử tấn công bằng cách diễn đạt lại câu, không chỉ thay ký tự. *(5, 7 — vừa)*

## Bộ tin đánh giá: đọc số cho đúng

`data/safepause/eval/real_messages.vn.jsonl` có **176 tin: 83 lừa đảo, 93 hợp lệ**. `composed_messages.vn.jsonl` có 60 tin nhóm soạn (30/30). Hai tệp phải được **báo cáo riêng**, không cộng gộp.

- **Nguồn:** 167 tin từ bộ [vietnamese_sms_dataset](https://huggingface.co/datasets/trannguyenthaituan/vietnamese_sms_dataset) (CC-BY-4.0), 9 tin trích từ báo và ngân hàng. Nhãn gán lại bằng tay, vì nhãn gốc gộp quảng cáo rác với lừa đảo.
- **Đã loại hai khối nghi là tin sinh theo mẫu** (khoảng COM_1497–1734 và COM_1752–2004), dù tác giả bộ dữ liệu nói không dùng AI. Đây là nhận định của tôi, chưa có xác nhận.
- **Lệch nhóm:** 36/83 tin lừa đảo là giả ngân hàng; giả người thân chỉ có **1**, giao hàng chỉ có **1**. Không được suy ra khả năng bắt hai nhóm này từ bộ tin thật.
- **Dữ liệu che sẵn:** số tiền là `[MONEY]`, thời gian là `[TIME]`. Luật dựa vào số tiền sẽ bị chấm thấp hơn thực tế.
- **Gần trùng:** 10 tin lừa đảo và 2 tin hợp lệ có trường `near_dup_of`. Nên báo thêm số sau khi bỏ chúng.
- **Nhãn chắc vừa:** 11 tin có `label_confidence: "vua"`, chủ yếu là đòi nợ kiểu khủng bố.
- **Cỡ mẫu nhỏ:** bắt đúng 75/83 tin cho khoảng tin cậy 95% xấp xỉ 82–95%. Luôn ghi kèm cỡ mẫu.
- **Trường `year`** của tin từ bộ dữ liệu là năm ghi nhận, không phải năm tin được gửi.
