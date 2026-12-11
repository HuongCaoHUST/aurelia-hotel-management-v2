# Aurelia Mobile

Ứng dụng Expo (React Native) giao diện khách hàng của **Aurelia Hotel**: tìm phòng, chọn ngày/số khách, xem danh sách phòng và form đặt phòng. Hiện tại mới gồm **giao diện + tương tác cục bộ**, chưa nối API/xử lý đặt phòng.

## Yêu cầu

- Điện thoại iPhone đã cài **Expo Go** (tải từ App Store, bản mới nhất để hỗ trợ Expo SDK 58).
- Máy tính và iPhone dùng **cùng một mạng Wi-Fi** (khuyến nghị).

## Chạy app

```bash
cd mobile-app
npm install
npm start
```

Sau khi Metro Bundler khởi động:

1. Mở app **Camera** trên iPhone.
2. Quét mã QR hiển thị trong terminal.
3. Chạm vào thông báo **Open in Expo Go**.

Nếu điện thoại không kết nối được với máy tính (khác mạng, firewall, mạng công ty...), chạy qua tunnel:

```bash
npm run start:tunnel
```

rồi quét lại mã QR.

## Chạy bằng Docker (chế độ tunnel)

### Local

Service `mobile` nằm trong `docker-compose.yml` ở thư mục gốc. Source được mount để Fast Refresh hoạt động.

```bash
docker compose build mobile
docker compose up -d mobile
docker compose logs -f mobile   # QR + URL tunnel exps://...on.expo.app
```

### Server (deploy bằng GitHub Actions)

Workflow build và push image `aurelia-mobile:latest`; `docker-compose.deploy.yml` pull image này và chạy container cùng stack. Lần đầu cần đăng nhập Expo trên server để lưu phiên vào volume `mobile_expo`:

```bash
docker compose -f docker-compose.deploy.yml run --rm mobile npx expo login
docker compose -f docker-compose.deploy.yml up -d --force-recreate mobile
docker compose -f docker-compose.deploy.yml logs -f mobile
```

Hoặc đặt `EXPO_TOKEN` (tạo tại https://expo.dev/settings/access-tokens) trong `.env` trên server để tunnel tự khởi động, không cần login tương tác.

Quét mã QR bằng **Expo Go**. Container vẫn chạy nền sau khi thoát SSH; điện thoại có thể ở bất kỳ mạng nào.

Ghi chú:

- `node_modules` và phiên đăng nhập Expo nằm trong volume riêng, không ghi vào thư mục dự án.
- `docker compose ... down -v` sẽ xoá volume đăng nhập, cần chạy lại `expo login`.
- Tunnel không cần mở cổng inbound; bản deploy không publish cổng `8081`.

## Cấu trúc

- `App.js` — toàn bộ giao diện: navbar, hero, form tìm phòng, lịch chọn ngày, danh sách phòng, form liên hệ và màn xác nhận.
- `assets/` — ảnh hero và ảnh các hạng phòng.
- `index.js` — điểm khởi tạo, đăng ký root component.
- `app.json` — cấu hình Expo (tên app, slug, icon...).

## Trạng thái

- Đã có: giao diện và tương tác cục bộ (chọn ngày, số khách, chọn phòng, xem trước màn xác nhận).
- Chưa có: gọi API, validate email/số điện thoại và lưu reservation.

## Ghi chú

- Không cần macOS/Xcode để chạy trên Expo Go.
- Nếu thêm thư viện có native code, cần tạo development build thay vì dùng Expo Go.
