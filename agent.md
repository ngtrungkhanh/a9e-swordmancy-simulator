# Hướng dẫn Phát triển & Tài liệu cho Agent (Developer & Agent Guide)

Dự án này là công cụ giả lập và tối ưu hóa lối chơi cho chế độ **Trial of Swordmancy (选剑演武)** trong game *Arknights: Endfield*. Dự án bao gồm hai phần chính: **Web Simulator** (chạy trên trình duyệt) và **Electron Live Assistant** (ứng dụng trợ lý desktop giúp tự động quét game và hiển thị đề xuất thời gian thực).

---

## 1. Công nghệ sử dụng

*   **Bundler:** Vite
*   **Frontend:** HTML5, CSS3 thuần (Vanilla CSS) và JavaScript (ES Modules).
*   **Desktop Wrapper:** Electron (hỗ trợ preload IPC, global shortcuts).
*   **Thuật toán cốt lõi:**
    *   **Quy hoạch động (Dynamic Programming - DP):** Tính toán giá trị kỳ vọng (Expected Value - EV) cho các hành động (Stop, Draw, Abandon, Double).
    *   **Giả lập Monte Carlo:** Chạy mô phỏng 10,000 ngày để đánh giá hiệu năng của các chiến thuật chơi.
*   **Thư viện xử lý:** Không sử dụng thư viện OCR cồng kềnh (như Tesseract). Dự án tự triển khai thuật toán so khớp mẫu ảnh nhị phân (Binary Template Matching) tối ưu cho CPU.

---

## 2. Cấu trúc thư mục chính

*   [README.md](file:///d:/A9E%20App/README.md): Tài liệu hướng dẫn sử dụng và cài đặt chung.
*   [Rule.md](file:///d:/A9E%20App/Rule.md): Chi tiết luật chơi chuẩn, bảng thưởng và các loại Huy chương vinh quang trong game.
*   [agent.md](file:///d:/A9E%20App/agent.md): Hướng dẫn kiến trúc, sơ đồ hoạt động và phát triển dành cho lập trình viên/Agent (chính là file này).
*   [index.html](file:///d:/A9E%20App/index.html), [app.js](file:///d:/A9E%20App/app.js), [styles.css](file:///d:/A9E%20App/styles.css): Mã nguồn giao diện và điều khiển cho bản giả lập nền Web.
*   [solver.js](file:///d:/A9E%20App/solver.js): Thuật toán giải DP và chạy Monte Carlo dùng chung cho cả Web và Electron.
*   `electron/`:
    *   [main.cjs](file:///d:/A9E%20App/electron/main.cjs): Main Process - Quản lý vòng đời ứng dụng, phím tắt F4/F5, chụp màn hình, lưu kích thước cửa sổ (`window-size.json`).
    *   [preload.cjs](file:///d:/A9E%20App/electron/preload.cjs): Cầu nối IPC an toàn giữa Main Process và Renderer Process.
    *   [assistant.html](file:///d:/A9E%20App/electron/assistant.html), [assistant.css](file:///d:/A9E%20App/electron/assistant.css), [assistant.js](file:///d:/A9E%20App/electron/assistant.js): Giao diện HUD overlays và logic điều khiển quét màn hình trực tiếp.
    *   [config.js](file:///d:/A9E%20App/electron/config.js): Quản lý tọa độ vùng quét (ROI - Region of Interest) gốc (chuẩn 2K) và cơ chế tự động co dãn tọa độ.
    *   [ocr.js](file:///d:/A9E%20App/electron/ocr.js): Logic nhận dạng OCR nhị phân, bộ lọc nhiễu thích ứng, thuật toán xác thực chéo và tự động sửa lỗi.
*   `scripts/`:
    *   [build-win.ps1](file:///d:/A9E%20App/scripts/build-win.ps1), [build-unpacked.ps1](file:///d:/A9E%20App/scripts/build-unpacked.ps1): Script đóng gói ứng dụng.
    *   [test_ocr.js](file:///d:/A9E%20App/scripts/test_ocr.js): Kiểm thử offline OCR với 6 ảnh mẫu cơ bản trong thư mục `Screenshoot/`.
    *   [test_ocr_suite.js](file:///d:/A9E%20App/scripts/test_ocr_suite.js): Suite kiểm thử tham số hóa tự động với dữ liệu chụp thực tế trong `Screenshoot/test/`.

---

## 3. Kiến trúc & Logic nghiệp vụ quan trọng

### A. Tải dữ liệu bộ bài từ Wiki
*   **Nguồn dữ liệu:** Tự động parse từ Wiki chính thức của game thông qua API: `https://endfield.wiki.gg/api.php?action=parse&page=Trial_of_Swordmancy&format=json&origin=*`
*   **Cơ chế dự phòng (Fallback):** Nếu Wiki bị chặn hoặc lỗi kết nối, ứng dụng tự động chuyển hướng qua các Proxy miễn phí (CORS Proxy như corsproxy.io hoặc allorigins.win).
*   **Parser logic:** Tìm kiếm các bảng có thẻ caption `"Dataplate deck [1-7]"` để bóc tách số lượng lá bài từ 1-5 BP của từng bộ bài.

### B. Bộ giải quyết toán học (solver.js)
*   **Mô hình DP:** Tính toán giá trị kỳ vọng (EV) cho từng lựa chọn hành động dựa trên:
    *   Các lá bài đang có trên tay (Hand).
    *   Các lá bài còn lại trong bộ bài (Remaining Deck).
    *   Số lượt rút còn lại (`attemptsLeft`), số lượt bỏ bài còn lại (`abandonsLeft`), số lượt nhân đôi còn lại (`doublesLeft`).
    *   Trạng thái đã nhân đôi (`isDoubled`) hay chưa.
*   **Chỉ số xác suất nâng cao:**
    *   `overflowProb`: Xác suất quá tải (vượt quá 10 điểm hoặc 21 điểm). Tự động chuyển đổi nhãn cảnh báo `>10 BP` hoặc `>21 BP` dựa trên tổng điểm thực tế trên tay.
    *   `prob10`: Xác suất đạt đúng 10 BP hoặc 21 BP (tức `sum % 11 === 10`). Hiển thị màu vàng kim rực rỡ tượng trưng cho điểm số hoàn hảo để lấy Huy chương thường / Huy chương mạ vàng.
    *   `prob9Plus`: Xác suất đạt từ 9 đến 10 BP hoặc từ 20 đến 21 BP (tức `sum % 11 === 9 || sum % 11 === 10`). Hiển thị màu xanh lá cây tượng trưng cho khoảng điểm an toàn cao. Khi đã quá tải lần 1 (`sum > 11`), chỉ tính xác suất chạm mốc 20-21 BP.

### C. Cơ chế trợ lý quét game (Electron Live Assistant)
Để đảm bảo trải nghiệm chơi mượt mà và không gây gián đoạn (giảm thiểu tải CPU/IO và độ trễ), Live Assistant được xây dựng trên luồng xử lý tối ưu:

```mermaid
graph TD
    A[Bắt đầu Live Detect F4] --> B[Khởi tạo MediaStream capture Game/Screen]
    B --> C[Watch Loop chạy mỗi 120ms]
    C --> D{Dirty Regions thay đổi?}
    D -- Không --> C
    D -- Có --> E[Chờ 120-160ms cho UI ổn định]
    E --> F[Chạy OCR quét Full State]
    F --> G{Xác thực chéo checksum gameScore?}
    G -- Lệch --> H[Tự động hiệu chỉnh bài trên tay]
    G -- Trùng --> I[Giữ nguyên kết quả quét]
    H --> J[Chạy Validate State]
    I --> J
    J --> K{Kết quả hợp lệ?}
    K -- Hợp lệ --> L[Commit State & Cập nhật Solver/UI]
    K -- Lỗi/Inactive/Retry --> M{Hết 3 lần thử?}
    M -- Chưa --> N[Đợi 120-160ms rồi quét lại]
    N --> F
    M -- Rồi --> O[Giữ nguyên đề xuất cũ & Hiển thị 'OCR CHƯA CHẮC']
```

#### 1. Đọc luồng hình ảnh hiệu năng cao
*   Ứng dụng sử dụng `setContentProtection(true)` để ẩn cửa sổ overlay của chính nó khỏi luồng chụp ảnh màn hình desktop.
*   Thay vì gọi liên tục `desktopCapturer.getSources` gây thắt nút cổ chai IO, ứng dụng mở một `MediaStream` qua `navigator.mediaDevices.getUserMedia` để capture game. Renderer process đọc trực tiếp frame từ stream này vẽ lên canvas ngầm, tăng tốc độ xử lý lên nhiều lần.

#### 2. Nhận diện thay đổi vùng bẩn (Dirty-Region Detection)
*   Để tránh chạy thuật toán OCR đắt đỏ trên mỗi frame, ứng dụng chỉ kiểm tra mã băm điểm ảnh (sampled pixel hash) trên một số vùng nhỏ ("dirty regions") mỗi **120ms** (khi ở ngoài giao diện Trial, tần suất giảm xuống **400-500ms** để tiết kiệm tài nguyên).
*   Các vùng kiểm tra thay đổi (`watchRegions` được cấu hình tự động co dãn theo độ phân giải):
    *   `trialAnchor`: Vùng góc trên hiển thị lượt đấu/bracket.
    *   `scoreRewardBand`: Băng điểm thưởng chạy ngang màn hình.
    *   `controlBand`: Khu vực các nút bấm hành động (Rút bài, Dừng, Nhân đôi, Bỏ bài).
    *   `deckPanel`: Bảng hiển thị số bài còn lại ở cạnh phải.
*   Khi phát hiện bất kỳ vùng nào thay đổi điểm ảnh vượt ngưỡng hoặc trạng thái X2 đổi, Watch Loop mới kích hoạt luồng quét OCR toàn phần.

#### 3. Thuật toán nhận dạng số (Template Matching) & Lọc nhiễu
*   Cắt ảnh số từ các khu vực chỉ định, chuyển sang ảnh nhị phân với ngưỡng động thích ứng (Adaptive Threshold, mặc định 110).
*   Thực hiện so khớp IoU (Intersection over Union) với bộ template số `32x48` pixel đã chuẩn hóa từ trước.
*   **Bộ lọc nhiễu hạt thích ứng (Resolution-quadratic Noise Filtering):** Nhằm tránh nhận diện sai các hạt nhiễu nhỏ khi scale về độ phân giải thấp (như 1080p), số lượng pixel tối thiểu để cấu thành nét vẽ của một chữ số thực được tính theo hàm bậc hai của scale màn hình:
    $$\text{minPixelCount} = \max\left(8, \text{round}\left(30 \times \text{scale}^2\right)\right)$$
    Hạt nhiễu nhỏ hơn giới hạn này sẽ bị loại bỏ hoàn toàn trước khi đưa vào bộ đối sánh template.

#### 4. Tự sửa lỗi & Kiểm tra chéo (Cross-check & Auto-correction)
*   Sử dụng điểm số thực tế hiển thị trên UI game (`gameScore` - chữ số màu cyan sáng) làm checksum bảo vệ.
*   **Logic tự hiệu chỉnh:** Khi quét trực tiếp bài trên tay (`scannedSlots`) bị lỗi mất bài hoặc thêm lá bài "ma" (do hiệu ứng sáng động trong game), ứng dụng tính toán tay bài suy luận từ hiệu số giữa Deck gốc ban đầu và Deck còn lại (`deducedHand`). Nếu tổng điểm của `deducedHand` khớp hoàn hảo với `gameScore` trong khi `scannedSlots` bị lệch, ứng dụng tự động lấy `deducedHand` làm kết quả đúng để cập nhật vào solver.

#### 5. Cam kết trạng thái an toàn (Guard Commits)
*   Ứng dụng tuyệt đối ngăn chặn việc ghi đè rác (ví dụ như bài bị nhận diện thành `1-1-1-2-2` khi người chơi Alt-Tab ra màn hình desktop tối) bằng cơ chế kiểm định thông tin nghiêm ngặt:
    *   Nếu trạng thái quét trả về `inactive` (không nằm trong giao diện chơi) hoặc `retry` (đã quét lỗi và thử lại hết 3 lần vẫn lỗi), ứng dụng từ chối cập nhật trạng thái mới.
    *   Cửa sổ HUD sẽ giữ nguyên đề xuất tối ưu chính xác trước đó và đổi nhãn trạng thái kết nối thành `OCR CHƯA CHẮC` để người chơi không bị hoang mang.

#### 6. Các chế độ hiển thị cửa sổ
*   **Normal Mode (Chế độ thường):** Kích thước 1280x820. Tiện dụng cho việc cài đặt cấu hình, xem bảng thống kê EV chi tiết, kiểm thử. Cửa sổ có tiêu điểm (focusable), không Always-On-Top. Kích thước và vị trí cửa sổ được tự động lưu/khôi phục thông qua file `window-size.json` trong thư mục `userData`.
*   **Overlay HUD Mode (Chế độ Overlay):** HUD tối giản 640x220 bám sát góc game, luôn nằm trên cùng (Always-On-Top ở mức `screen-saver`), thuộc tính `focusable=true` để người dùng có thể tùy chỉnh nhanh các steppers thủ công (attempts, abandons, doubles) trực tiếp mà không cần tab ra ngoài.

---

## 4. Hướng dẫn Chạy & Phát triển

### Cài đặt dependencies:
```bash
npm install
```

### Chạy phiên bản Web (Simulator):
```bash
npm run dev
```

### Chạy phiên bản Desktop (Electron Assistant) dưới dạng Dev Mode:
```bash
npm run electron:dev
```
*Lưu ý: Bạn nên chạy terminal dưới quyền Administrator trên Windows để Electron có thể nhận diện và đăng ký phím tắt hệ thống F4/F5 một cách chính xác.*

### Đóng gói ứng dụng (.exe portable & cài đặt):
```bash
npm run dist:win
```
Sản phẩm đóng gói sẽ nằm trong thư mục `release/`.

---

## 5. Quy trình Kiểm thử & Chẩn đoán lỗi OCR

Để đảm bảo các thay đổi code không làm hỏng độ chính xác của bộ nhận diện hình ảnh, dự án hỗ trợ hai công cụ test tự động:

### A. Chạy Test nhanh offline (6 ảnh mẫu cơ bản)
```bash
electron scripts/test_ocr.js
```
Script này quét trực tiếp 6 ảnh chụp màn hình game chuẩn ở các tình huống khác nhau từ `Screenshoot/1.png` đến `6.png` và đối chiếu kết quả nhận diện bài trên tay, lượt đấu còn lại cũng như chế độ chơi.

### B. Chạy Test Suite tham số hóa (Dữ liệu chụp thực tế)
Để kiểm tra độ tương thích trên các độ phân giải khác nhau và các tình huống thực tế phức tạp hơn:
```bash
electron scripts/test_ocr_suite.js --date=YYYY-MM-DD
```
*   `--date=YYYY-MM-DD`: Thư mục chứa các ảnh chụp test của ngày cần chạy (nằm trong `Screenshoot/test/YYYY-MM-DD`). Nếu không truyền tham số này, script tự động lấy ngày hiện tại của hệ thống.
*   **Quy ước đặt tên file để chạy test suite:** Các file ảnh đưa vào thư mục test phải đặt tên theo đúng định dạng sau để hệ thống tự động parse kết quả kỳ vọng:
    *   *Giao diện ngoài game:* `outside_ui_main_map.png` (kỳ vọng trạng thái trả về là `inactive`).
    *   *Trong game:* `[mode]_[attempts]att_[abandons]aba_[doubles]dbl_x2[on/off]_hand_[card_values].png`
        *   `mode`: `rewarded` hoặc `free`
        *   `attempts`: `0` đến `3` hoặc `null` (nếu là free)
        *   `abandons`: `0` đến `3`
        *   `doubles`: `0` đến `2` hoặc `null` (nếu là free)
        *   `x2`: `on` hoặc `off`
        *   `hand`: `empty` hoặc danh sách điểm bài phân cách bằng dấu gạch dưới, ví dụ `1_3_2_5_1`
        *   *Ví dụ file chuẩn:* `rewarded_2att_3aba_2dbl_x2off_hand_1_3_null_null_null.png`

### C. Chẩn đoán hình ảnh bị quét lỗi
*   Khi có bất kỳ hành động quét nào được kích hoạt thủ công bằng F5 (Force Scan), hoặc khi bật chế độ debug, ứng dụng sẽ ghi đè ảnh chụp màn hình thô hiện tại vào đường dẫn:
    `d:\A9E App\debug_capture.png`
*   Bạn có thể mở file này để kiểm tra xem tọa độ cắt vùng (crop) có bị lệch do tỷ lệ màn hình game của người chơi không phải là 16:9 hay không.
