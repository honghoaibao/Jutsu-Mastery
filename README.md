<div align="center">

<img src="public/pack_icon_rp.png" alt="Naruto Shippuden Bedrock Icon" width="128" height="128" />

# Naruto Shippuden — Minecraft Bedrock Add-on

**Trải nghiệm thế giới Nhẫn Giả chuẩn Minecraft Bedrock 26.10 với 52 Nhẫn thuật, 12 Gia tộc, Huyết Kế Giới Hạn, Susanoo, Uế Thổ Chuyển Sinh, 6 NPC Làng Lá & 10 Boss Akatsuki (3 Phase) điêu khắc 3D HD.**

![Version](https://img.shields.io/badge/version-v1.12.0-E14D2A?style=for-the-badge)
![Minecraft Bedrock](https://img.shields.io/badge/Minecraft%20Bedrock-26.10-2E7D32?style=for-the-badge)
![Script API](https://img.shields.io/badge/%40minecraft%2Fserver-2.6.0-1565C0?style=for-the-badge)
![Roadmap](https://img.shields.io/badge/L%E1%BB%99%20tr%C3%ACnh-Giai%20%C4%91o%E1%BA%A1n%208%2F12-F59E0B?style=for-the-badge)

[Tải bản phát hành](#-tải-xuống--cài-đặt) · [Tính năng](#-tính-năng-nổi-bật) · [Lệnh kiểm thử](#-lệnh-kiểm-thử-nhanh-operator) · [Lộ trình 12 giai đoạn](#-lộ-trình-phát-triển-12-giai-đoạn) · [Dành cho lập trình viên](#-phát-triển--đóng-gói)

</div>

---

## 📊 Tổng quan gói v1.12.0

| Chỉ số | Số lượng | Ghi chú |
| :--- | :---: | :--- |
| **Nhẫn thuật (Jutsu)** | `52` | 5 nguyên tố cơ bản, Thể thuật, Huyết kế & thuật Gia tộc |
| **Vật phẩm (Items)** | `78` | Vũ khí, Thất Kiếm, 10 Nhẫn Akatsuki, Giáp, Ramen & Cuộn bí kíp |
| **Mô hình 3D (`.geo.json`)** | `41` | Giáp, vũ khí, đạo cụ & 18 rig nhân vật/boss/quái điêu khắc riêng |
| **Thực thể & NPC** | `18` | 10 Boss Akatsuki, 6 NPC Làng Lá, White Zetsu & Edo Ninja (HD `256×256`) |
| **Texture PNG** | `121` | Chuẩn pixel-art kèm 18 skin HD `256×256` (hệ UV `128×128`) |
| **Animation & Controller** | `199` · `16` | Idle, chạy Naruto, combo 14 vũ khí, nhảy/rơi/tiếp đất & 12 idle riêng cho 6 NPC |
| **Mã nguồn gói** | `35 JS` · `294 JSON` | `175` đường dẫn import hợp lệ · `0` lỗi cú pháp JSON |
| **Dung lượng `.mcaddon`** | `961 KB` | Đóng gói sạch `Naruto_BP` + `Naruto_RP` ngay tại gốc archive |

---

## ✨ Tính năng nổi bật

### 1. Hệ thống Nhẫn Giả, Gia Tộc & Chỉ số (GĐ 1–3)
- Quản lý **Chakra**, **EXP**, **SP (điểm chỉ số)** và **6 cấp bậc**: *Học viên → Genin → Chunin → Jonin → ANBU → Kage*.
- **12 Gia tộc** kèm cơ chế Gacha tỉ lệ 100% và nội tại riêng biệt (Uchiha, Uzumaki, Senju, Hyuga, Nara, Akimichi, Yamanaka, Aburame, Inuzuka, Kaguya...).
- Giao diện trực quan trong **Cuộn Bí Kíp Ninja** sử dụng `@minecraft/server-ui 2.0.0` (`ActionFormData`).

### 2. Vũ khí, Thất Kiếm, Nhẫn Akatsuki & Giáp 3D (GĐ 4)
- **78 vật phẩm** gồm Kunai, Shuriken, Bùa nổ, **Thất Kiếm Làng Sương Mù** (Samehada, Kubikiribocho, Kabutowari...), Nhẫn Akatsuki và bộ giáp 3D (Jonin, ANBU, Akatsuki, Kage, mặt nạ Obito).
- **14 bộ combo chiến đấu** và hệ thống **Animation Nhảy / Rơi / Tiếp đất** tối ưu hóa trên toàn bộ rig nhân vật.

### 3. Engine 52 Nhẫn thuật & Cơ chế Huyết Kế Giới Hạn (GĐ 5–6)
- **5 Nguyên tố nền tảng**: Hỏa Độn, Thủy Độn, Phong Độn, Lôi Độn, Thổ Độn cùng các thuật chung kinh điển (*Rasengan, Rasenshuriken, Chidori, Hiraishin, Phân Thân Ảnh, Thế Thân Thuật...*).
- **Huyết Kế & Cấm Thuật**: Mộc Độn, Băng Độn, Dung Độn, **Susanoo 4 cấp / 4 biến thể** (*Shisui, Itachi, Sasuke, Madara*), **Tiên Nhân Thuật** (*Cóc / Rắn*), **Bát Môn Độn Giáp (0–8)** và **Uế Thổ Chuyển Sinh (Edo Tensei)**.
- Hỗ trợ nhãn thuật **Sharingan (0–5 cấp) / Mangekyo / EMS / Byakugan / Rinnegan**.

### 4. Làng Lá sống động: 6 NPC, Shop Ryo, Nhiệm vụ & White Zetsu (GĐ 7)

| Thực thể | Định danh | Vai trò & Cơ chế chính |
| :--- | :--- | :--- |
| **Hokage Tsunade** | `naruto:npc_hokage` | Giao/trả **12 Nhiệm vụ Hạng D → S** & Thăng cấp Ninja |
| **Thương Nhân Tenten** | `naruto:npc_merchant` | Shop Ryo bán **14 vũ khí, nhẫn cụ, cuộn giấy & giáp** |
| **Chủ Quán Ichiraku** | `naruto:npc_ramen` | Shop Ryo bán **6 món Ramen, Dango & đan dược hồi phục** |
| **Sư Phụ Kakashi** | `naruto:npc_sensei` | Huấn luyện thực chiến (`+90 XP`, hồi 2 phút) & **Tẩy điểm SP** |
| **Giám Khảo Ibiki** | `naruto:exam_proctor` | Tổ chức **Kỳ thi Chunin** (2 đợt) & **Thử thách Jonin** (3 đợt) |
| **Y Nhẫn Sakura** | `naruto:npc_medic` | Hồi đầy HP/Chakra, giải độc/mỏi mắt MS (*miễn phí cho Học viên/Genin*) |
| **White Zetsu** | `naruto:white_zetsu` | Spawn ban đêm Overworld (1–3 con), **phân bào 1 lần** khi `≤40% HP`, rơi Ryo & `dna_sample` (25%), làm vật chứa **Edo Tensei** khi `<30% HP` |
| **Edo Ninja** | `naruto:edo_ninja` | Triệu hồi từ Edo Tensei, tự hồi `10% HP / 3s`, ngủ đông `15s` khi về `0 HP` |

### 5. 10 Boss Akatsuki (3 Phase), Drop 10 Nhẫn & DNA (GĐ 8 — Mới nhất)

| Boss | Định danh | HP | Nhẫn Akatsuki (100%) | Rơi hiếm / Linh hồn Edo |
| :--- | :--- | :---: | :--- | :--- |
| **Pain (Thiên Đạo)** | `naruto:akatsuki_pain` | `520` | `ring_rei` (Linh) | `ancient_rinnegan` (15%) · `edo_nagato` |
| **Konan** | `naruto:akatsuki_konan` | `380` | `ring_byaku` (Bạch) | `paper_bomb` ×6 · `edo_nagato` |
| **Itachi Uchiha** | `naruto:akatsuki_itachi` | `480` | `ring_shu` (Chu) | `blood_eye_essence` (30%) · `edo_itachi` |
| **Kisame Hoshigaki** | `naruto:akatsuki_kisame` | `460` | `ring_nan` (Nam) | `samehada` (22%) · `edo_kisame` |
| **Deidara** | `naruto:akatsuki_deidara` | `360` | `ring_sei` (Thanh) | `paper_bomb` ×8 · `edo_deidara` |
| **Sasori (Xích Sa)** | `naruto:akatsuki_sasori` | `400` | `ring_gyoku` (Ngọc) | `sasori_poison_flask` (75%) · `edo_sasori` |
| **Hidan** | `naruto:akatsuki_hidan` | `420` | `ring_san` (Tam) | `hidan_scythe` (22%) · `edo_hidan` |
| **Kakuzu** | `naruto:akatsuki_kakuzu` | `490` | `ring_hoku` (Bắc) | `ryo_coin_100` ×3 · `edo_kakuzu` |
| **Zetsu (Hắc & Bạch)** | `naruto:akatsuki_zetsu` | `340` | `ring_gen` (Huyền) | `dna_sample` ×2 · `edo_zetsu` |
| **Obito (Tobi)** | `naruto:akatsuki_obito` | `500` | `ring_ku` (Không) | `obito_mask` (25%) · `edo_madara` |

> Toàn bộ 10 Boss tự động chuyển **Phase 2 (`≤65% HP`)** và **Phase 3 (`≤32% HP`)** với tuyệt kỹ riêng (kéo/đẩy Pain, bom giấy Konan, Amaterasu/Susanoo Itachi, rút Chakra Samehada Kisame, phản đòn Jashin Hidan, tự hồi Kakuzu/Hidan, triệu hồi White Zetsu của Zetsu, Kamui hư vô 1.2s Obito). Tất cả 18 thực thể đều có **model `.geo.json` điêu khắc riêng** và **skin HD `256×256` PNG**.

---

## 📦 Tải xuống & Cài đặt

Các gói phát hành sẵn nằm trong thư mục `public/downloads/`:

| Tệp | Dung lượng | Mục đích |
| :--- | :---: | :--- |
| `naruto_shippuden_bedrock_26_10_v1_12_0.mcaddon` | `961 KB` | **Khuyên dùng** — Gói gộp tự nhập cả BP + RP |
| `naruto_shippuden_bp_v1_12_0.mcpack` | `258 KB` | Gói Behavior Pack tách rời |
| `naruto_shippuden_rp_v1_12_0.mcpack` | `695 KB` | Gói Resource Pack tách rời |
| `naruto_shippuden_bedrock_26_10_v1_12_0_source.zip` | `963 KB` | Toàn bộ mã nguồn add-on |

### Hướng dẫn cài đặt (Mobile / Windows / Console)
1. **Dọn cache bản cũ (nếu có)**: Mở Minecraft → *Settings* → *Storage* → xóa gói Naruto Shippuden phiên bản cũ.
2. **Nhập add-on**: Mở trực tiếp file `naruto_shippuden_bedrock_26_10_v1_12_0.mcaddon` (hoặc cài lần lượt hai file `.mcpack` BP và RP).
3. **Kích hoạt trong thế giới**: Vào cài đặt World → bật cả **Behavior Pack `[1.12.0]`** và **Resource Pack `[1.12.0]`** (giữ nguyên UUID và Dynamic Property keys cũ nên tương thích lưu trữ từ bản trước).
4. **Yêu cầu phiên bản**: Minecraft Bedrock **26.10** trở lên (`min_engine_version: [1, 26, 10]`).

---

## 🎮 Lệnh kiểm thử nhanh (Operator)

| Lệnh | Công dụng |
| :--- | :--- |
| `/scriptevent naruto:akatsuki_spawn pain` | Triệu hồi Boss Akatsuki (`pain`..`obito`, `all` hoặc `random`) |
| `/scriptevent naruto:akatsuki_phase 3` | Ép Boss Akatsuki gần nhất chuyển ngay sang Phase `1`/`2`/`3` |
| `/scriptevent naruto:akatsuki_kill_all` | Dọn sạch Boss Akatsuki đang hoạt động |
| `/scriptevent naruto:akatsuki_reset` | Đặt lại tiến độ hạ 10 Boss Akatsuki về `0/10` |
| `/scriptevent naruto:phase7_spawn_npcs` | Triệu hồi đủ 6 NPC đồng minh Làng Lá quanh bạn |
| `/scriptevent naruto:ryo_add 1000` | Cộng 1.000 Ryo để thử Shop Tenten & Ichiraku Ramen |
| `/scriptevent naruto:quest_complete` | Hoàn tất ngay nhiệm vụ Rank D–S đang nhận |
| `/scriptevent naruto:exam_start chunin` | Vào ngay Kỳ thi Chunin (`chunin` hoặc `jonin`) |
| `/scriptevent naruto:zetsu_spawn 4` | Triệu hồi đợt White Zetsu (1–8 con) |
| `/scriptevent naruto:phase6_unlock` | Mở khóa trọn bộ Kage, EMS, Rinnegan, 52 chiêu, Susanoo & 3 linh hồn Edo |
| `/scriptevent naruto:susanoo itachi 3` | Kích hoạt Susanoo (`shisui`/`itachi`/`sasuke`/`madara`, cấp `0–4`) |
| `/scriptevent naruto:edo_add edo_madara` | Thêm linh hồn Edo vào Edo Roster (tối đa 3 ô) |
| `/scriptevent naruto:edo_summon edo_madara` | Triệu hồi ngay Tướng Uế Thổ (bỏ qua vật chứa) |
| `/scriptevent naruto:gates 7` | Đặt trực tiếp cổng Bát Môn (`0–8`) |
| `/scriptevent naruto:sage toad` | Bật Tiên Nhân Thuật (`toad` hoặc `snake`) trong 30 giây |
| `/scriptevent naruto:eye_set sharingan 5` | Đặt nhãn thuật (`sharingan 0–5` / `byakugan` / `rinnegan`) |

---

## 🗺️ Lộ trình phát triển (12 Giai đoạn)

| GĐ | Nội dung | Trạng thái |
| :---: | :--- | :---: |
| 1 | Khởi tạo, cây thư mục & Manifest chuẩn 26.10 | ✅ Hoàn tất |
| 2 | Core Script, Chakra, Stats, Rank & HUD | ✅ Hoàn tất |
| 3 | Hệ thống 12 Gia tộc, Gacha & Nội tại | ✅ Hoàn tất |
| 4 | Quặng, Vũ khí, Thất Kiếm, Nhẫn Akatsuki & Giáp | ✅ Hoàn tất |
| 5 | Engine Jutsu, 5 Nguyên tố & 26 chiêu cơ bản (+Combat v1.9) | ✅ Hoàn tất |
| 6 | Huyết Kế, Susanoo 4 biến thể, Edo Tensei, Tiên Nhân & Bát Môn | ✅ Hoàn tất |
| 7 | 6 NPC Đồng minh, Shop Ryo, Nhiệm vụ D–S, Kỳ thi & White Zetsu | ✅ Hoàn tất |
| **8** | **10 Boss Akatsuki (3 Phase) & Drop DNA** | **🏁 Hiện tại (v1.12.0)** |
| 9 | 9 Vĩ Thú (Bijuu) & Jinchuriki 3 cấp | ⏭️ Kế tiếp |
| 10 | Môi trường sinh động & 8 Thiên tai tự nhiên | 📋 Dự kiến |
| 11 | Tích hợp công trình `.mcstructure` có sẵn | 📋 Dự kiến |
| 12 | Model 3D nâng cao, Âm thanh & Đóng gói phát hành | 📋 Dự kiến |

---

## 🗂️ Cấu trúc thư mục dự án

```text
.
├── addon/
│   ├── Naruto_BP/              # Behavior Pack (scripts ES module, entities, items, loot, spawn rules)
│   ├── Naruto_RP/              # Resource Pack (models .geo.json, animations, textures HD, attachables)
│   └── HUONG_DAN_CAI_DAT.txt   # Hướng dẫn cài đặt & lệnh test nhanh tiếng Việt
├── history/
│   ├── versions.json           # Chỉ mục lịch sử các phiên bản phát hành
│   └── *.md                    # Ghi chú thay đổi chi tiết (v1.0.3 → v1.12.0)
├── public/
│   ├── addon-assets/           # Tài nguyên trích xuất phục vụ web viewer 3D
│   └── downloads/              # Gói phát hành .mcaddon, .mcpack & .zip
├── src/                        # Ứng dụng Web kiểm tra tài nguyên, xem 3D & mô phỏng cơ chế
│   ├── components/             # Các màn hình (Tổng quan, 3D Models, Thực thể, VFX, Animation, Code...)
│   ├── data/                   # Dữ liệu catalog & bộ kiểm thử logic thuần
│   └── utils/                  # Parser hình học Bedrock, voxel extruder & animation compiler
└── tools/
    ├── generate_akatsuki_models.mjs    # Sinh 10 model Boss Akatsuki .geo.json + skin HD 256×256
    ├── generate_akatsuki_entities.mjs  # Sinh 10 entity BP/RP & loot table rơi Nhẫn + DNA
    ├── generate_entity_models.mjs      # Sinh 8 mô hình NPC/Zetsu/Edo .geo.json + skin HD 256×256
    ├── build_asset_index.mjs           # Quét BP/RP và tạo src/data/generatedAssets.json
    └── package_addon.mjs               # Kiểm tra cú pháp JSON/import & đóng gói .mcaddon/.mcpack
```

---

## 💻 Phát triển & Đóng gói

### Chạy Web Viewer & Trình mô phỏng 3D cục bộ
```bash
npm install
npm run dev      # Chạy giao diện web tại http://localhost:3000
npm run lint     # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run build    # Biên dịch bản production (đã tách chunk & tối ưu 3D)
```

### Quy trình tạo lại tài nguyên & đóng gói Add-on
```bash
node tools/generate_entity_models.mjs   # Tái tạo 8 model .geo.json & texture HD 256×256
node tools/build_asset_index.mjs        # Cập nhật chỉ mục tài nguyên cho web
node tools/package_addon.mjs            # Kiểm tra JSON/JS imports & xuất gói vào public/downloads/
```

### Kiểm chuẩn kỹ thuật
- `min_engine_version`: `[1, 26, 10]` trên cả `Naruto_BP` và `Naruto_RP`.
- API chuẩn: `@minecraft/server 2.6.0` và `@minecraft/server-ui 2.0.0`.
- `0` sử dụng API cũ đã bị loại bỏ (`minecraft:pushable`, `entity.isValid()`, `player.isOp()`, shader `ESSL_300`).

---

## 🧾 Lịch sử phiên bản gần đây

| Phiên bản | Ngày | Nội dung nổi bật |
| :---: | :---: | :--- |
| **`v1.12.0`** | 2026-12-31 | Giai đoạn 8: 10 Boss Akatsuki (3 Phase), 10 mô hình 3D điêu khắc + skin HD `256×256`, loot rơi 10 Nhẫn Akatsuki + DNA + đồ hiếm, tích hợp La bàn/Cuộn Triệu Hồi/HUD & mô phỏng web |
| `v1.11.0` | 2026-12-31 | Giai đoạn 7 (Hoàn thiện): 6 NPC đồng minh Làng Lá, Shop Ryo, 12 Nhiệm vụ D–S, Kỳ thi Chunin/Jonin, White Zetsu, 8 model/skin HD `256×256` (dọn sạch Kakashi & băng trán chéo chuẩn manga) và 12 hoạt ảnh nhàn rỗi riêng (`199` clip · `16` controller) |
| `v1.10.0` | 2026-12-28 | Giai đoạn 6: +26 nhẫn thuật (tổng 52), Huyết Kế, Susanoo 4 biến thể, Edo Tensei, Tiên Nhân & Bát Môn |
| `v1.9.0` | 2026-12-28 | Giai đoạn 4–5: Combat 14 vũ khí, 78 vật phẩm, 51 attachable & bộ animation nền tảng |
| `v1.4.0` | 2026-12-28 | Đồng bộ mã nguồn nền tảng v4 |
| `v1.0.3` | 2026-12-28 | Giai đoạn 3: Hệ thống 12 gia tộc, Gacha 100% & sửa `pack_icon.png` 24-bit RGB |

Xem chi tiết đầy đủ tại thư mục [`history/`](history/).

---

## ⚠️ Lưu ý bản quyền

Dự án này là **fan-made add-on phi thương mại** dành cho Minecraft Bedrock Edition. Nhân vật và vũ trụ *Naruto / Naruto Shippuden* thuộc bản quyền của Masashi Kishimoto, Shueisha, TV Tokyo và Studio Pierrot. *Minecraft* thuộc bản quyền của Mojang AB / Microsoft. Toàn bộ mô hình 3D `.geo.json` và texture HD trong gói được thiết kế & tạo mới trực tiếp qua script trong `tools/`.
