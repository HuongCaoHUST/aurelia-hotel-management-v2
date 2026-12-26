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

Sau mỗi lần deploy, GitHub Actions tự động recreate container `mobile`, chờ Expo in URL tunnel và lưu:

- Trên server: `mobile-expo.log` (log container) và `mobile-url.txt` (URL Expo) trong thư mục app.
- Trên GitHub Actions: URL được in trong log deploy + job summary; log và URL được đính kèm trong artifact `mobile-expo-logs`.

Staff portal đọc URL trực tiếp từ Expo dev server (`GET /_expo/open?platform=ios`) qua backend và hiển thị QR tự động trong **Settings → Expo Go QR** (tự refresh mỗi 15 giây).

Ghi chú:

- `node_modules` và phiên đăng nhập Expo nằm trong volume riêng, không ghi vào thư mục dự án.
- `docker compose ... down -v` sẽ xoá volume đăng nhập, cần chạy lại `expo login`.
- Tunnel không cần mở cổng inbound; bản deploy không publish cổng `8081`.

## Cấu trúc

- `App.js` — entry point, bọc `SafeAreaProvider`.
- `src/screens/BookingScreen.js` — state đặt phòng, layout header + banner + form.
- `src/components/` — `AppHeader`, `IntroBanner`, `Calendar`, `OccupancyPanel`, `RoomCard`, `RoomDetailModal`, `BookingSummary`, `GuestStep`, `ConfirmationStep`, `ChatWidget`, `ui` (Counter/Field/SelectField/Button).
- `src/api/chat.js` — gọi API chat công khai (tạo hội thoại bằng tên, gửi tin nhắn, poll tin nhắn mới).
- `src/data/rooms.js` — dữ liệu 6 hạng phòng + giờ đến.
- `src/utils/date.js` — xử lý ngày, số đêm, format tiền/label.
- `src/theme.js` — màu sắc và font.
- `src/styles.js` — StyleSheet dùng chung.
- `assets/` — logo trắng, ảnh banner (`intro-1.jpg`) và ảnh 6 hạng phòng (`room-1..6.jpg`).
- `index.js` — điểm khởi tạo, đăng ký root component.
- `app.json` — cấu hình Expo (tên app, slug, icon...).

## Trạng thái

- Đã có: header (logo + nút notification), banner 1 ảnh + gradient, form đặt phòng bắt đầu ngay với style vuông góc theo web, lịch chọn khoảng ngày, popover số khách/phòng, chọn số lượng phòng, bảng tóm tắt, form thông tin khách, màn xác nhận, tìm phòng trống và tạo reservation qua API, chat với khách sạn (nhập tên để bắt đầu hội thoại, gửi tin nhắn và nhận phản hồi từ staff portal).

## Ghi chú

- Không cần macOS/Xcode để chạy trên Expo Go.
- Nếu thêm thư viện có native code, cần tạo development build thay vì dùng Expo Go.

## Build file APK Android (local, vẫn giữ Expo Go)

Thư mục `android/` đã nằm trong `.gitignore` nên ai cần build `.apk` local thì tự tạo tạm (vẫn dùng `npm start` với Expo Go bình thường).


### 1. Tạo thư mục `android/` và build

```powershell
cd mobile-app
npm install
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

*(macOS/Linux dùng `./gradlew assembleRelease` thay cho `.\gradlew.bat assembleRelease`.)*

File APK xuất ra tại:

```text
mobile-app/android/app/build/outputs/apk/release/app-release.apk
```

### 2. Sửa lỗi thường gặp trên Windows

**Lỗi `Filename longer than 260 characters` của `ninja`:**  
Chạy lệnh sau tại thư mục `mobile-app/android` để chèn đủ cả `CMAKE_OBJECT_PATH_MAX=120` (ép CMake băm ngắn đường dẫn object bằng MD5) và `buildStagingDirectory` (dời thư mục tạm `.cxx` ra gốc ổ đĩa hiện tại, ví dụ `D:/c` hoặc `C:/c`), xóa cache cũ rồi build lại:

```powershell
$staging = "$((Get-Location).Drive.Name):/c"
$gradle = "app\build.gradle"
$content = Get-Content $gradle -Raw

if ($content -notmatch "CMAKE_OBJECT_PATH_MAX") {
    $cmakeArg = "`n        externalNativeBuild {`n            cmake {`n                arguments `"-DCMAKE_OBJECT_PATH_MAX=120`"`n            }`n        }"
    $content = $content -replace '(?m)(buildConfigField\s+"String",\s+"REACT_NATIVE_RELEASE_LEVEL".*)$', "`$1$cmakeArg"
}

if ($content -notmatch "buildStagingDirectory") {
    $stagingBlock = "`n    externalNativeBuild {`n        cmake {`n            buildStagingDirectory file(`"$staging`")`n        }`n    }"
    $content = $content -replace "(?m)^(\s*signingConfigs\s*\{)", "$stagingBlock`n`$1"
}

Set-Content $gradle $content
Remove-Item -Recurse -Force "build", "app\build", "app\.cxx", $staging -ErrorAction SilentlyContinue
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

> Nếu máy nào vẫn bị quá 260 ký tự, copy thư mục `mobile-app` sang đường dẫn ngắn hơn (ví dụ `D:\k`) rồi chạy lại lệnh trên tại `D:\k\android`.

**Lỗi timeout khi tải Gradle lần đầu (`timeout (10000ms)`):**  
Tăng timeout trong `android/gradle/wrapper/gradle-wrapper.properties`:

```powershell
(Get-Content "gradle\wrapper\gradle-wrapper.properties") -replace "networkTimeout=10000", "networkTimeout=120000" | Set-Content "gradle\wrapper\gradle-wrapper.properties"
```

### 3. Dọn sau khi build (tùy chọn)

Sau khi lấy file `.apk`, có thể xóa thư mục `android/` và thư mục tạm `C:\c` (hoặc `D:\c`) cho gọn máy.

