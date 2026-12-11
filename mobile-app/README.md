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

Yêu cầu: Docker và tài khoản Expo đã đăng nhập trên máy host (`npx expo login`). Compose sẽ mount `~/.expo` vào container để dùng lại phiên đăng nhập đó.

```bash
cd mobile-app
docker compose up --build
```

Sau khi Metro khởi động, mã QR và URL tunnel (`exps://...on.expo.app`) sẽ hiện trong log:

```bash
docker compose logs -f mobile
```

Quét mã QR bằng **Expo Go**, hoặc mở URL tunnel trực tiếp. Điện thoại có thể ở bất kỳ mạng nào (Wi-Fi khác, 4G...), không cần cùng mạng với máy tính.

Các lệnh hữu ích:

```bash
docker compose down          # dừng container
docker compose up -d         # chạy nền
docker compose logs -f       # xem log + QR
docker compose run --rm mobile npx expo login   # nếu host chưa đăng nhập Expo
```

Ghi chú:

- Source code được mount vào container nên **Fast Refresh** vẫn hoạt động khi sửa file trên máy host.
- `node_modules` được giữ trong volume riêng, không ghi đè thư mục trên host.
- Cổng `8081` được publish để debug trong LAN; tunnel không cần mở cổng inbound.

## Cấu trúc

- `App.js` — màn hình chính (Hello Aurelia).
- `index.js` — điểm khởi tạo, đăng ký root component.
- `app.json` — cấu hình Expo (tên app, slug, icon...).

## Ghi chú

- Không cần macOS/Xcode để chạy trên Expo Go.
- Nếu thêm thư viện có native code, cần tạo development build thay vì dùng Expo Go.
