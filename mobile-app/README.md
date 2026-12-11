# Aurelia Mobile

Ứng dụng Expo (React Native) tối giản hiển thị màn hình **Hello Aurelia**, dùng để chạy thử trên **Expo Go** cho iOS.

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

Service `mobile` đã được tích hợp vào `docker-compose.yml` ở thư mục gốc dự án. Tunnel cho phép điện thoại kết nối từ bất kỳ mạng nào (Wi-Fi khác, 4G...), nên rất phù hợp khi chạy trên server.

Đăng nhập Expo một lần trên server (phiên được lưu vào volume `mobile_expo`), hoặc đặt `EXPO_TOKEN` trong `.env`:

```bash
docker compose build mobile
docker compose run --rm mobile npx expo login
```

Sau đó khởi động và lấy mã QR:

```bash
docker compose up -d --build mobile
docker compose logs -f mobile   # QR + URL tunnel exps://...on.expo.app
```

Quét mã QR bằng **Expo Go**, hoặc mở URL tunnel trực tiếp.

Dừng service:

```bash
docker compose stop mobile
docker compose rm -f mobile
```

Ghi chú:

- Source code được mount vào container nên **Fast Refresh** vẫn hoạt động khi sửa file trên host.
- `node_modules` và phiên đăng nhập Expo (`mobile_expo`) nằm trong volume riêng, không ghi vào thư mục dự án.
- `docker compose down -v` sẽ xoá volume đăng nhập, cần chạy lại `expo login`.
- Cổng `8081` được publish để debug; tunnel không cần mở cổng inbound.

## Cấu trúc

- `App.js` — màn hình chính (Hello Aurelia).
- `index.js` — điểm khởi tạo, đăng ký root component.
- `app.json` — cấu hình Expo (tên app, slug, icon...).

## Ghi chú

- Không cần macOS/Xcode để chạy trên Expo Go.
- Nếu thêm thư viện có native code, cần tạo development build thay vì dùng Expo Go.
