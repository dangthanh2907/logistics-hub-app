# Ghi chú review: sender + driver (app + backend)

Mỗi mục có 3 phần: **Làm gì**, **Tại sao có**, **Hoạt động thế nào**.
Kiểm tra đã chạy: `npx expo lint` (0 lỗi, 0 cảnh báo), `npx tsc --noEmit` (sạch), `npx expo export --platform android` (bundle OK), `mvnw compile` backend (OK).
**Chưa chạy thử trên máy/giả lập và chưa chạy backend với SQL Server**, nên cần test tay theo checklist ở cuối.

---

## A. BACKEND (`logistics-hub`)

| # | File | Làm gì | Tại sao |
|---|------|--------|---------|
| 1 | `OrderRepository` | 3 query thống kê đổi `'COMPLETED'` → `'DELIVERED'` | Không chỗ nào gán `COMPLETED`, trạng thái cuối là `DELIVERED` ⇒ thu nhập / số chuyến luôn = 0 |
| 2 | `OrderRepository` + `OrderService` + `OrderController` | Thêm `GET /api/orders/sender` | Sender chưa có API lấy đơn của mình ⇒ không làm được tab Đơn hàng / Lịch sử. Lọc theo `Order.user` (người tạo), sắp xếp `createdAt` giảm dần |
| 3 | `OrderService` + `OrderController` | Thêm `PUT /api/orders/{id}/cancel` | Sender huỷ đơn. Chỉ huỷ được đơn của chính mình, còn `PENDING` và chưa có tài xế; đặt `status = CANCELLED` |
| 4 | `OrderController.createOrder` | `image` thành `required = false` | UI ghi ảnh "Tùy chọn" nhưng backend bắt buộc ⇒ tạo đơn không ảnh bị 400. `OrderService` vốn đã kiểm tra `image != null` |
| 5 | `UserResponseDTO_Driver` | `phoneNumer` → `phoneNumber`, thêm `statusWork` | Typo làm JSON trả key sai; `statusWork` để app biết tài xế đang OFFLINE/AVAILABLE/BUSY |
| 6 | `UserService.convert_driver` | Kiểm tra `driverProfile != null` | Trước đây user không có profile ⇒ NullPointerException (500) |
| 7 | `DriverService` + `DriverController` | Thêm `PUT /api/drivers/status?online=true/false` | Nút "trực ca" ở app trước đây chỉ là hình. Online → `AVAILABLE`, offline → `OFFLINE`. **Không cho đổi khi đang `BUSY`** |
| 8 | `OrderService.assignDriver` | Chặn nhận đơn khi `OFFLINE`; so sánh `"BUSY".equals(...)` | Để nút trực ca có ý nghĩa; tránh NPE khi `status_work` null |

> Lưu ý: `AuthService` đang tạo driver với `status_work = "OFFLINE"` ⇒ **tài xế mới phải bật trực ca ở Trang chủ trước khi nhận đơn**. Đây là hành vi mới do mục 8.

---

## B. APP – hạ tầng dùng chung

### `src/utils/order.js` (mới)
- **Làm gì:** gom text/màu trạng thái, format tiền, format ngày giờ, lọc từ khoá, `toLocalDateTimeString`, `buildOrderEvents`.
- **Tại sao:** bản cũ lặp `getStatusText` + bảng màu ở nhiều file và còn sai (dùng `PICKING_UP`/`DELIVERING` không tồn tại ở backend).
- **Hoạt động:** hàm thuần, không state. `toLocalDateTimeString` tạo `YYYY-MM-DDTHH:mm:00` theo **giờ máy** (xem mục create_orders).

### `src/hooks/use-orders.js` (mới)
- **Làm gì:** hook `useOrders(endpoint)` trả `{orders, loading, refreshing, error, reload, onRefresh}`.
- **Tại sao:** bản cũ dùng `useEffect + setState` (lint báo lỗi), chỉ tải 1 lần nên tạo đơn xong quay về không thấy đơn mới, lỗi thì `Alert` liên tục.
- **Hoạt động:** `useFocusEffect` gọi API **mỗi lần màn hình được focus** (đổi tab / quay lại). Lỗi 401 bỏ qua vì `axiosClient` đã xử lý đăng xuất. Lỗi khác lưu vào `error` để màn hình tự hiển thị.

### `src/components/orders/SwipeConfirm.jsx` (mới, tách từ Order_detail cũ)
- **Làm gì:** thanh trượt xác nhận đổi trạng thái.
- **Tại sao:** code cũ nằm trong Order_detail và dính lỗi lint "refs during render" (React Compiler).
- **Hoạt động:** `PanResponder` kéo nút theo trục X; thả tay khi kéo ≥ 70% ⇒ chạy `onConfirm` (gọi API), xong nút tự trượt về. Mọi giá trị đổi liên tục nằm trong 1 object `ctrl` tạo 1 lần (`useState(() => ...)`), được cập nhật qua method `configure/setMaxDrag`. Có cờ `busy` chặn kéo khi đang gọi API.

### `Order_detail.jsx` (viết lại) và `Order_card.jsx` (viết lại)
- **Làm gì:** dùng chung cho **cả SENDER và DRIVER** qua prop `role`.
- **Tại sao:** bản cũ chỉ dành cho driver. Card cũ khi bấm "Xem chi tiết" **thay thế cả card** bằng màn chi tiết (mất vị trí cuộn).
- **Hoạt động:**
  - Card mở chi tiết trong `Modal`.
  - DRIVER: thấy thanh trượt (4 bước `ASSIGNED → … → DELIVERED`), nút gọi người gửi/nhận, chỉ đường.
  - SENDER: chỉ xem tiến trình + thông tin tài xế (gọi được tài xế); nút **Huỷ đơn** khi `PENDING`.
  - Đơn `CANCELLED` hiện khối "đã huỷ" thay cho timeline.
- **Bug đã sửa:** nút "Chỉ đường điểm giao" cũ mở nhầm **địa chỉ gửi**; giờ mở đúng `recipientAddress`. Trạng thái thay đổi (`updated`) chỉ áp dụng cho đúng `orderId`. Trùng key style `statusText` đã bỏ.

### `AddressPicker.jsx` (viết lại)
- **Tại sao:** bản cũ có nhiều lỗi: địa chỉ mặc định của sender không hiện đủ (xã tải sau tỉnh nhưng effect chạy trước), gửi `ward: null`, `addressDetail` thành `undefined` ⇒ `.trim()` crash; dropdown `position:absolute; top:124` hay đè lên ô khác.
- **Hoạt động:** component **controlled**: `value={province, ward, addressDetail}` + `onChange(value)` (luôn đủ 3 field). Tỉnh/xã đang chọn được *suy ra* từ tên + danh sách tải về, nên không cần effect + setState. Đổi tỉnh ⇒ xoá xã cũ. Dropdown nằm trong luồng layout.

---

## C. SENDER

| File | Làm gì / vì sao / hoạt động |
|------|-----------------------------|
| `(sender)/_layout.jsx` | JS Tabs: Trang chủ / Đơn hàng / Lịch sử (có icon). Bản cũ dùng `NativeTabs` (API unstable, không icon) + nhiều import thừa |
| `(sender)/sender_home.jsx` | Chào tên, nút **Tạo vận đơn**, 3 thống kê (chờ nhận / đang chạy / đã giao), 5 đơn gần đây, nút thông báo + cá nhân. Bỏ `verifyToken` thủ công vì `Stack.Protected` đã chặn. Kéo để làm mới |
| `(sender)/order.jsx` + `history.jsx` | Cùng dùng `SenderOrderList` với `mode="active"` / `"history"` |
| `components/orders/SenderOrderList.jsx` | `GET /orders/sender`, chia **đang xử lý** (chưa `DELIVERED`/`CANCELLED`) và **lịch sử**; ô tìm kiếm thật; chip lọc; kéo để làm mới; trạng thái rỗng/lỗi có nút thử lại |
| `create_orders.jsx` | Xem mục dưới |

### `create_orders.jsx` – các sửa đổi
- Đổi tên component `CreateOrders` (viết hoa) để hook hợp lệ; `useRouter` đưa lên đầu.
- **Múi giờ:** `JSON.stringify(Date)` ra UTC nên hạn lấy hàng lệch 7 tiếng; nay gửi `toLocalDateTimeString`.
- Ghi chú và ảnh là **tuỳ chọn** (UI ghi vậy). Thêm kiểm tra SĐT (9–15 số), tải trọng > 0, hạn lấy hàng ở tương lai.
- Chặn bấm nhiều lần (`submitting`) ⇒ không tạo trùng đơn. Nút submit đúng vùng bấm (trước đây chỉ chữ bấm được).
- iOS: dùng `DateTimePicker` (trước đây `DateTimePickerAndroid` chỉ chạy Android).
- Tạo xong chuyển sang tab **Đơn hàng**. Bỏ `alert()` → `Alert.alert`. Bỏ nút "Làm mới" không có chức năng.
- Địa chỉ mặc định: tách "chi tiết, xã, tỉnh" từ **2 phần tử cuối** (chi tiết có thể chứa dấu phẩy).
- Dropdown quy cách cont nằm dưới hàng 2 cột thay vì `absolute top:76`.

---

## D. DRIVER

| File | Làm gì / vì sao / hoạt động |
|------|-----------------------------|
| `(driver)/_layout.jsx` | Dọn import thừa; import `Tabs` từ `expo-router/js-tabs` (import từ `expo-router` đã deprecated) |
| `(driver)/driver_home.jsx` | `useFocusEffect` + `Promise.allSettled` (3 API song song, 1 cái lỗi không mất dữ liệu cái khác). **Nút trực ca gọi API thật** (`PUT /drivers/status`); `BUSY` thì báo không đổi được. Thêm khối **Chuyến đang chạy**. Thay "4.9 sao" cứng bằng **Tổng chuyến** (backend chưa có đánh giá). Thêm style `center` còn thiếu |
| `(driver)/order_driver.jsx` | 3 `useOrders` (available / driver / finish). **Ô tìm kiếm lọc thật** (trước chỉ trang trí). Tab **Đã huỷ** hiện đơn `CANCELLED` (trước bấm không có gì). Chặn nhận đơn 2 lần; giao xong tự nhảy tab "Đã hoàn thành" |

---

## E. DÙNG CHUNG (Cá nhân, Thông báo)

- **`person.jsx`:** trước đây toàn dữ liệu cứng của một tài xế ("Nguyễn Đăng Thành", 4.9 sao, Honda...) và nút trỏ về route driver ⇒ sender vào là sai. Nay lấy API theo `role`: DRIVER (`/users/search`, `/drivers/total_tk`), SENDER (`/users/search_sender`, `/orders/sender` tự đếm). Bỏ các mục không có backend (đổi avatar, giấy tờ, bật/tắt thông báo giả). Đăng xuất xoá thêm `rememberDevice`, `savedPhonenumber`.
- **`notification.jsx`:** backend chưa có bảng thông báo ⇒ dựng **dòng thời gian hoạt động** từ các mốc `createdAt/assignedAt/...` của đơn (`buildOrderEvents`), mới nhất lên đầu. Khi backend có thông báo thật chỉ cần đổi nguồn dữ liệu.

## F. LINT / TYPECHECK

- `register_driver` đổi tên component hoa; bỏ import/biến thừa. `axiosClient` bỏ import thừa. `use-color-scheme.web.ts` dùng `useSyncExternalStore` thay `useEffect+setState`.
- Xoá `components/app-tabs.tsx`, `app-tabs.web.tsx` (template Expo không dùng, trỏ route `/explore` không tồn tại ⇒ lỗi tsc).

---

## G. CHECKLIST TEST TAY (chưa chạy được ở đây)

1. Sender: đăng nhập → Trang chủ hiện đúng tên; **Tạo đơn** (có/không ảnh) → nhảy sang tab Đơn hàng, thấy đơn `Đang chờ nhận`.
2. Sender: mở chi tiết đơn `PENDING` → **Huỷ đơn** → sang tab Lịch sử, trạng thái `Đã huỷ`.
3. Driver: Trang chủ **bật trực ca** → tab Đơn hàng → **Nhận đơn** (chưa bật trực ca phải báo lỗi).
4. Driver: trượt qua 4 bước tới `DELIVERED` → tự sang "Đã hoàn thành"; Trang chủ **thu nhập / số chuyến tăng** (xác nhận fix `COMPLETED → DELIVERED`).
5. Sender: kéo làm mới → đơn đó chuyển sang Lịch sử, chi tiết hiện tên + nút gọi tài xế.
6. Hạn lấy hàng trong DB khớp giờ đã chọn (không lệch 7 tiếng).
7. Cá nhân + Thông báo hiển thị đúng ở **cả hai** vai trò.

## H. ĐỢT 2 – HOÀN THIỆN CHỨC NĂNG CÒN LẠI

Đã kiểm tra: `expo lint`, `tsc --noEmit`, `expo export --platform android`, `mvnw compile`, **chạy backend thật với SQL Server** (Hibernate tự thêm cột mới) và gọi thử mọi API mới bằng tài khoản tạm (đã xoá sau khi test).

### Backend
| API / thay đổi | Mô tả |
|---|---|
| `PUT /api/users/me` | SENDER/DRIVER tự sửa họ tên, email, địa chỉ; DRIVER thêm loại xe, biển số. Trường `null` = giữ nguyên, kiểm tra email/độ dài |
| `PUT /api/users/me/password` | Đổi mật khẩu: phải đúng mật khẩu cũ, mật khẩu mới khác cũ và đủ mạnh (cùng quy tắc với màn đăng ký) |
| `POST /api/auth/forgot-password` | Nhập SĐT + email đã đăng ký ⇒ gửi **mã 6 số** về email, hạn 10 phút, chống gửi lại trong 60 giây. Luôn trả cùng 1 thông báo (không lộ tài khoản có tồn tại hay không). Chỉ lưu **hash** của mã |
| `POST /api/auth/reset-password` | Mã + mật khẩu mới. Sai tối đa 5 lần thì huỷ mã; dùng xong mã bị xoá |
| `PUT /api/orders/{id}/rate` | Sender chấm 1–5 sao + nhận xét cho đơn **của mình, đã DELIVERED**, mỗi đơn 1 lần |
| `total_tk`, `/users/search` | Thêm `averageRating`, `ratingCount`; `/users/search*` thêm `email` |
| `GET /api/users` | Chỉ ADMIN (trước đây mọi user đăng nhập đều xem được danh sách) |
| `User.fullName` | Bỏ `unique` (2 người trùng tên đăng ký được) |
| Cột mới | `Users.ResetCodeHash/ResetCodeExpiry/ResetAttempts`, `Orders.Rating/RatingComment/RatedAt` (tự tạo bởi `ddl-auto=update`) |

**Cấu hình email:** thêm `spring-boot-starter-mail`. Đặt biến môi trường `MAIL_USERNAME`, `MAIL_PASSWORD` (Gmail dùng *App password*). **Khi chưa đặt, mã được in ra log server** (`[DEV] ... Mã đặt lại mật khẩu ...`) để vẫn test được.

#### Sửa lỗi "bấm gửi mã nhưng không có email"
- **Nguyên nhân:** khối `spring.mail.*` trong `application.properties` vẫn đang bị comment ⇒ Spring không tạo `JavaMailSender` ⇒ `EmailService` chỉ in mã ra log (app vẫn báo "đã gửi" vì backend cố ý luôn trả cùng một thông báo). Ngoài ra máy chưa có biến môi trường `MAIL_USERNAME` / `MAIL_PASSWORD`.
- **Đã sửa:**
  - `application.properties`: bỏ comment khối SMTP (Gmail, port 587, STARTTLS); `MAIL_USERNAME`/`MAIL_PASSWORD` mặc định rỗng nên server vẫn chạy khi chưa có; thêm timeout 10s để SMTP lỗi không treo request.
  - `EmailService`: kiểm tra `spring.mail.username/password` có giá trị mới gửi thật, nếu rỗng thì in mã ra log (do khi đã bật khối SMTP, `JavaMailSender` luôn được tạo nên điều kiện cũ `mailSender == null` không còn đúng). Địa chỉ `from` = `app.mail.from` nếu có, không thì dùng `spring.mail.username`.
  - `mvnw compile` backend: OK. **Chưa gửi thử email thật** vì cần tài khoản Gmail của bạn.
- **Việc bạn cần làm:**
  1. Bật xác minh 2 bước cho Gmail gửi, tạo *App password* tại https://myaccount.google.com/apppasswords.
  2. Đặt biến môi trường (PowerShell): `$env:MAIL_USERNAME="you@gmail.com"; $env:MAIL_PASSWORD="xxxxxxxxxxxxxxxx"` rồi chạy backend **trong cùng cửa sổ**. Với IntelliJ: Run Configuration ⇒ Environment variables.
  3. Nhập đúng SĐT và đúng email đã lưu trong hồ sơ tài khoản đó (không khớp thì backend lặng lẽ không gửi). Tài khoản chưa có email thì vào Cá nhân ⇒ Chỉnh sửa để thêm.
  4. Nếu vẫn không thấy mail: xem log server (`Gửi email đặt lại mật khẩu thất bại ...` kèm exception), kiểm tra thư mục Spam, và nhớ chờ 60s giữa 2 lần yêu cầu.

### App
| File | Mô tả |
|---|---|
| `login.jsx` | "Ghi nhớ thiết bị" giờ **tự điền lại SĐT** và tick sẵn. Nút "Quên mật khẩu?" mở màn mới (mang theo SĐT đang nhập) |
| `forgot_password.jsx` (mới) | 2 bước: SĐT + email ⇒ nhập mã + mật khẩu mới; đếm ngược "Gửi lại mã" 60s |
| `edit_profile.jsx` (mới) | Sửa họ tên, email, **địa chỉ** (dùng `AddressPicker`), DRIVER sửa thêm loại xe/biển số. Với SENDER đây là **địa chỉ lấy hàng mặc định** tự điền ở Tạo vận đơn |
| `change_password.jsx` (mới) | Đổi mật khẩu |
| `person.jsx` | Thêm mục "Tài khoản & bảo mật", nút "Chỉnh sửa", hiện email; DRIVER có thêm ô điểm đánh giá |
| `Order_detail.jsx` | SENDER chấm sao + nhận xét khi đơn đã giao; cả 2 vai trò xem lại đánh giá đã gửi |
| `sender_home.jsx` | Bấm đơn gần đây **mở thẳng chi tiết**; thêm khối "Chờ đánh giá tài xế" |
| `driver_home.jsx` | Bấm "Chuyến đang chạy" **mở chi tiết và trượt cập nhật tiến trình ngay tại Trang chủ**; thêm thẻ điểm đánh giá trung bình |
| `utils/address.js`, `utils/validation.js`, `components/form/FormField.jsx` (mới) | Hàm/ô nhập dùng chung (tách/ghép địa chỉ, kiểm tra mật khẩu/email, đọc lỗi API) |

### Checklist test tay bổ sung
1. Đăng nhập có tick "Ghi nhớ" ⇒ đăng xuất ⇒ mở lại: SĐT tự điền. (Đăng xuất từ màn Cá nhân sẽ xoá ghi nhớ – hành vi cũ giữ nguyên.)
2. Quên mật khẩu ⇒ nhận mã (email hoặc log server) ⇒ đặt mật khẩu mới ⇒ đăng nhập.
3. Cá nhân ⇒ Chỉnh sửa ⇒ đặt địa chỉ ⇒ Tạo vận đơn thấy địa chỉ người gửi được điền sẵn.
4. Đơn đã giao ⇒ sender chấm sao ⇒ driver thấy điểm ở Trang chủ / Cá nhân / chi tiết đơn.

## I. CÒN TỒN ĐỌNG / KHUYẾN NGHỊ

- Chưa có thông báo đẩy (push) thật và upload đổi avatar.
- `GET /api/orders` (ADMIN) vẫn trả nguyên entity `Order` kèm `User` (đã `@JsonIgnore` hash mật khẩu, nhưng nên đổi sang DTO).
- `application.properties` chứa mật khẩu DB và khoá Cloudinary; nên chuyển sang biến môi trường. (Lưu ý: `*.properties` nằm trong `.gitignore` của backend; **không** ghi mật khẩu Gmail vào file này, chỉ dùng biến môi trường.)
- Lỗi phân quyền (Access Denied) đang trả **400** thay vì 403 vì `GlobalExceptionHandler` bắt mọi `RuntimeException`.

---

## J. ĐỢT 3 – KIỂM TRA & CHUẨN BỊ DEPLOY

Trong code, mọi chỗ sửa/thêm của đợt này có comment `✏️ SỬA (đợt 3)` hoặc `✏️ MỚI (đợt 3)`.

### J1. Kết quả kiểm tra
| Lệnh | Kết quả |
|---|---|
| `npx expo lint` | Sạch |
| `npx tsc --noEmit` | Sạch |
| `npx expo-doctor` | Trước khi sửa: 20/21 (8 package lệch bản vá). Sau khi sửa: **21/21** |
| `mvnw package` (backend) | Build ra jar được |
| Chạy backend sau khi đổi cấu hình | **Chưa xác nhận** (lệnh chạy thử bị ngắt giữa chừng) |

### J2. Frontend
| File | Thay đổi | Tại sao / Hoạt động thế nào |
|---|---|---|
| `package.json`, `package-lock.json` | Chạy `npx expo install --fix`: `expo ~57.0.24 → ~57.0.33`, `expo-router ~57.0.22 → ~57.0.31`, `@expo/ui ~57.0.19 → ~57.0.26`, `expo-glass-effect ~57.0.3 → ~57.0.5`, `expo-image-picker ~57.0.20 → ~57.0.21`, `expo-linking ~57.0.10 → ~57.0.14`, `expo-splash-screen ~57.0.9 → ~57.0.11` | `expo-doctor` báo các package lệch bản vá so với SDK 57; lệch bản dễ gây lỗi khi build EAS. Lệnh này đưa từng package về đúng bản SDK 57 yêu cầu. Chỉ là nâng **bản vá** (cùng SDK 57), không đổi API nên không phải sửa code. File JSON không ghi được comment nên ghi chú ở đây |
| `expo-constants` | `package.json` vẫn ghi `~57.0.19`, nhưng bản cài trong `node_modules` là `57.0.24` | Dấu `~` cho phép nhận bản vá mới hơn nên vẫn hợp lệ; `expo-doctor` 21/21 |

**Không sửa file mã nguồn frontend nào trong đợt này**, nên không có comment `✏️ (đợt 3)` trong `src/`. Hai thay đổi khác thấy trong `git diff` — `app.json` thêm plugin `"expo-font"`, `package.json` thêm `@expo-google-fonts/inter` và `@expo-google-fonts/plus-jakarta-sans` — đã có sẵn từ **trước** khi đợt 3 bắt đầu, không phải do đợt này.

### J3. Backend
| File | Thay đổi | Tại sao / Hoạt động thế nào |
|---|---|---|
| `service/OrderService.java` (`assignDriver`) | Xoá 2 dòng `System.out.println` in `authentication.getName()` / `getPrincipal()` | Log debug in thông tin người dùng mỗi lần nhận đơn, không nên có trên production |
| `service/UserService.java` (`searchUser_driver`, `searchUser_sender`) | Xoá 2 dòng `System.out.println("Thong tin user khi request:" + user)` | In cả object `User` (SĐT, email) ra log mỗi lần gọi API |
| `resources/application.properties` | Giá trị cứng → biến môi trường dạng `${BIẾN:mặc định}` | Cú pháp: lấy từ biến môi trường, không có thì dùng giá trị sau dấu `:` |
| ↳ có mặc định | `DB_URL` (SQL Server localhost), `DB_USERNAME=sa`, `SHOW_SQL=false`, `PORT=8080` | Giữ chạy local được; `show-sql` tắt để không in SQL ra log production; `PORT` vì Render/Railway... cấp cổng qua biến này |
| ↳ **không** có mặc định | `DB_PASSWORD`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Thiếu biến thì server báo lỗi ngay khi khởi động ⇒ không chạy production với khoá yếu/mặc định |
| ↳ `spring.config.import=optional:file:./application-local.properties` | Nạp thêm file local nếu có | `optional` = không có file cũng không lỗi. Dev khỏi phải đặt biến môi trường thủ công |
| `application-local.properties` (**mới**, đặt cạnh `pom.xml`) | Chứa mật khẩu DB, khoá Cloudinary, `jwt.secret` cũ | Chỉ dùng trên máy dev; bị `.gitignore` chặn (quy tắc `*.properties`). **Clone sang máy khác phải tạo lại file này hoặc đặt biến môi trường** |
| `.gitignore` | Thêm `!src/main/resources/application.properties` | `*.properties` trước đó chặn luôn file cấu hình chính. Dấu `!` mở lại riêng file này để commit (không còn bí mật). Đã kiểm tra bằng `git check-ignore` |
| `Dockerfile` (**mới**) | Build 2 giai đoạn | GĐ1 `eclipse-temurin:17-jdk` chạy `mvnw package`; GĐ2 `eclipse-temurin:17-jre` chỉ copy jar ⇒ image nhẹ. `sed -i 's/\r$//' mvnw` bỏ CRLF Windows, nếu không script không chạy được trên Linux |
| `.dockerignore` (**mới**) | Loại `target`, `.idea`, `.git`, `.postman`, `postman`, `application-local.properties` | Giảm kích thước build context và không đưa file bí mật vào image |

### J4. Rủi ro còn lại (cần xử lý trước khi deploy)
1. **Lịch sử git đã lộ khoá:** 3 commit cũ (`1f13d48`, `34f759f`, `e188420`) từng chứa `application.properties` với mật khẩu DB và `cloudinary.api-secret`. Cần **đổi Cloudinary API secret, đổi mật khẩu DB, đặt `JWT_SECRET` mới** (dài, ngẫu nhiên).
2. **Có thể còn tiến trình `java` ở cổng 8089** do lần chạy thử bị ngắt — kiểm tra và tắt.
3. **Lỗi cũ chưa sửa:** `GET /api/orders` trả nguyên entity; phân quyền lỗi trả 400 thay vì 403; `@CrossOrigin("*")` mở cho mọi nguồn.

### J5. Chưa làm
- Chạy lại smoke test backend sau khi đổi cấu hình.
- Viết hướng dẫn deploy vào `README.md` (hiện vẫn là bản mặc định của Expo).
- Thêm `eas.json`; đổi `EXPO_PUBLIC_API_URL` (hiện `.env` là `10.0.2.2`, chỉ dùng được với emulator Android).
