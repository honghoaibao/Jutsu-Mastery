# Changelog — Naruto Shippuden Bedrock 26.10

Tất cả các thay đổi quan trọng của dự án được ghi nhận tại đây.

## [1.12.0] — 2026-12-31 (Giai đoạn 8)
- **10 Boss Akatsuki (3 Phase)**: `akatsuki_pain`, `akatsuki_konan`, `akatsuki_itachi`, `akatsuki_kisame`, `akatsuki_deidara`, `akatsuki_sasori`, `akatsuki_hidan`, `akatsuki_kakuzu`, `akatsuki_zetsu`, `akatsuki_obito` với thanh máu Boss (`minecraft:boss`) và chuyển phase tự động ở `≤65%` / `≤32% HP`.
- **10 Mô hình 3D điêu khắc & Skin HD `256×256`**: Áo choàng mây đỏ cổ cao kèm phụ kiện riêng (cánh giấy Konan, đuôi bọ cạp Sasori, Samehada Kisame, 4 mặt nạ nguyên tố Kakuzu, áo lá Zetsu, mặt nạ xoắn cam Obito).
- **Loot Table, Nhẫn Akatsuki & Drop DNA**: 10 bảng rơi đồ rơi chắc chắn Ryo, Vải Mây Đỏ, Mẫu Gen (`dna_sample`), đúng 10 Nhẫn Akatsuki (`ring_rei` → `ring_ku`) và vật phẩm hiếm (`samehada`, `hidan_scythe`, `obito_mask`, `blood_eye_essence`, `ancient_rinnegan`).
- **Tích hợp đầy đủ**: Kích hoạt **La Bàn Truy Tung**, **Cuộn Triệu Hồi Akatsuki**, **Cuộn Bí Kíp Ninja**, **HUD Sidebar (`Akatsuki: X/10`)** và 4 lệnh Operator mới (`naruto:akatsuki_spawn`, `phase`, `kill_all`, `reset`).

## [1.11.0] — 2026-12-29 (Giai đoạn 7)
- **6 NPC Đồng minh Làng Lá**: `npc_hokage`, `npc_merchant` (Tenten), `npc_ramen` (Ichiraku), `npc_sensei` (Kakashi), `exam_proctor` (Giám khảo) và `npc_medic` (Sakura), bất tử và tương tác qua `ActionFormData`.
- **Shop Ryo & Kinh tế**: Tenten bán 14 vũ khí/đạo cụ, Ichiraku bán 6 món ramen/thuốc hồi HP & Chakra.
- **Nhiệm vụ D–S & Kỳ thi**: 12 nhiệm vụ hiển thị tiến độ trên HUD sidebar (`PLAYER_DP.ACTIVE_QUEST`), Kỳ thi Chunin (2 đợt) & Jonin (3 đợt) theo dõi qua `PLAYER_DP.EXAM_STATUS`.
- **White Zetsu (`naruto:white_zetsu`)**: Spawn tự nhiên ban đêm trên Overworld, tự phân tách 1 lần duy nhất ở `<= 40% HP`, làm vật chứa Edo `< 30% HP` và có bảng rơi đồ riêng.
- **Tài nguyên & Kiểm chuẩn**: Thêm 7 skin PNG 64×64 RGBA, nâng `manifest.json` lên `[1, 11, 0]` (giữ nguyên UUID & Dynamic Property keys), `244` tệp JSON và `161` import JS hợp lệ.

## [1.10.0] — 2026-12-28 (Giai đoạn 6)
- **Huyết Kế & Đồng Thuật**: Sharingan 1→5 (EMS qua Huyết Nhãn Chi Tinh), Byakugan quét 24 ô xuyên sương/cát, Rinnegan, Mộc/Băng/Dung Độn.
- **Susanoo 4 Cấp & 4 Biến Thể**: Shisui, Itachi (Khiên Yata & Kiếm Totsuka), Sasuke (Cung Enton / Indra's Arrow), Madara (Song Kiếm & Tengai Shinsei).
- **Uế Thổ Chuyển Sinh (`naruto:edo_ninja`)**: 12 mẫu linh hồn, chỉ dùng vật chứa mob `<30% HP`, khóa 15% Max Chakra, tái tạo giấy tro, 3 cách khắc chế & 20% phản chủ.
- **Tiên Nhân & Bát Môn**: Ngồi thiền 3s ngoài trời bật Sage Mode (Toad/Snake), Bát Môn 1→8 mở khóa Trú Hổ (Hirudora) & bùng nổ Cổng 8.
- **Nhẫn Thuật**: Thêm 26 chiêu mới (tổng cộng 52 chiêu), tích hợp 6 particle mới và cập nhật `manifest.json` lên `[1, 10, 0]`.
- **Tương thích**: Giữ nguyên UUID và Dynamic Property keys để nâng cấp liền mạch từ v1.9.0; tuân thủ chuẩn `1.26.10` (`pushable_by_block` / `pushable_by_entity`).

## [1.9.0] — 2026-12-28 (Giai đoạn 4–5 & Combat Upgrade)
- Hoàn thiện trích xuất addon v1.9.0 vào gốc kho Git (commit `e4f4c66`, 332 tệp thay đổi).
- Đầy đủ 78 vật phẩm, 22 mô hình 3D (`.geo.json`), 51 attachable, 5 tệp animation (bao gồm combo chiến đấu cho 14 vũ khí) và 4 animation controller.
- Tích hợp 2 khối quặng Chakra (`chakra_ore`, `deepslate_chakra_ore`) và 26 nhẫn thuật nền tảng 5 nguyên tố.

## [1.4.0] — 2026-12-28 (Gói trung gian v4)
- Giải nén và lưu trữ gói `naruto_shippuden_bedrock_26_10-v4.zip` vào gốc repository (commit `0ca5d3e`, 44 tệp mới).
- Gỡ bỏ file zip rời sau khi hoàn tất đồng bộ mã nguồn.

## [1.0.3] — Tiền bản v1.9.0 (Giai đoạn 3)
- Sửa triệt để lỗi ảnh đại diện addon (`pack_icon.png`) sang chuẩn PNG 24-bit RGB 256×256 đặc không alpha.
- Hoàn thiện hệ thống 12 Gia Tộc (`clan_data.js`, `clan_passives.js`, `clan_hooks.js`, `clan_ui.js`) với Gacha tổng tỉ lệ 100%, nội tại mỗi 20 tick và UI quản lý.
