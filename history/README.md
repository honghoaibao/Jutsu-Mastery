# Thư mục Lịch sử Phiên bản (`history/`)

Thư mục này lưu toàn bộ nhật ký thay đổi theo từng phiên bản của addon **Naruto Shippuden Bedrock 26.10**.

## Cấu trúc tệp

- `CHANGELOG.md` — Nhật ký tổng hợp toàn bộ phiên bản từ cũ đến mới nhất.
- `versions.json` — Chỉ mục có cấu trúc (ngày, phiên bản, commit tham chiếu, thẻ thay đổi) dùng cho ứng dụng xem trước và tự động hóa.
- `v1.0.3.md` — Ghi chú phát hành v1.0.3 (Giai đoạn 3: Hệ thống 12 Gia Tộc & sửa icon pack).
- `v1.4.0.md` — Ghi chú phát hành v1.4.0 (bản nén trung gian `v4` trong lịch sử kho Git).
- `v1.9.0.md` — Ghi chú phát hành v1.9.0 (Giai đoạn 4–5 & nâng cấp combat/animation).
- `v1.10.0.md` — Ghi chú phát hành v1.10.0 (Giai đoạn 6: Huyết Kế, Susanoo, Edo Tensei, Tiên Nhân & Bát Môn).
- `v1.11.0.md` — Ghi chú phát hành v1.11.0 (Giai đoạn 7: 6 NPC Đồng minh, Shop Ryo, Nhiệm vụ D–S, Kỳ thi & White Zetsu).

## Quy ước thêm phiên bản mới

1. Tạo tệp `history/vX.Y.Z.md` mô tả các thay đổi chính (Tính năng, Sửa lỗi, Tài nguyên, Đóng gói).
2. Cập nhật `history/versions.json` và thêm mục mới ở đầu `history/CHANGELOG.md`.
3. Chạy `node tools/build_asset_index.mjs` để đồng bộ dữ liệu lịch sử và tài nguyên lên giao diện web.
