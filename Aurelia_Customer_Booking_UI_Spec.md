# SPEC --- Thiết kế lại khu vực đặt phòng Customer (Aurelia)

**Repository:** `HuongCaoHUST/aurelia-hotel-management-v2`\
**Branch được rà soát:** `khanh`\
**Phạm vi:** `frontend-customer` --- trang chủ Customer, luồng tìm và
gửi yêu cầu đặt phòng\
**Trạng thái:** Đặc tả thiết kế trước triển khai\
**Nguyên tắc làm việc:** Chỉ tạo spec để thống nhất; chưa sửa mã nguồn,
không commit, không push.

------------------------------------------------------------------------

## 1. Mục tiêu

Thiết kế lại phần đầu trang và luồng đặt phòng để:

-   Chỉ có **một điểm vào đặt phòng**, không còn hai form đặt phòng độc
    lập.
-   Giữ được Hero/Slider và nội dung giới thiệu khách sạn.
-   Cho phép người dùng nhập ngày lưu trú, số khách và số phòng nhanh
    chóng.
-   Trình bày kết quả phòng rõ ràng, dễ so sánh và chọn số lượng.
-   Tách việc xem chi tiết phòng khỏi bước nhập thông tin khách.
-   Có luồng đặt phòng nhất quán trên desktop và mobile.
-   Giữ nhận diện Customer hiện tại của Aurelia, không tạo một bộ giao
    diện khác biệt.

## 2. Hiện trạng phát hiện trong nhánh `khanh`

### 2.1. Có hai khu vực đặt phòng trong cùng `index.html`

Hiện tại:

1.  Một khu vực đặt phòng nằm ngay sau header/navbar và trước
    `#section-intro` (Hero). Khu vực này dùng các ID như
    `booking-search-form`, `booking-results`, `booking-guest-step`,
    `booking-review-step`.
2.  Một khu vực đặt phòng khác nằm sau phần giới thiệu các loại phòng.
    Khu vực này dùng `aurelia-search-form`, `aurelia-room-results`,
    `aurelia-guest-section` và các ID `booking-*` khác.

Cả hai khu vực đều khai báo `id="section_form"`. Đây là ID trùng lặp,
khiến các liên kết như `href="#section_form"` không có đích duy nhất.

### 2.2. Khu vực đầu trang chưa đồng bộ với CSS và JavaScript hiện tại

Khu vực đầu trang dùng bộ tên như:

-   `booking-search-form`
-   `aurelia-search-field`
-   `aurelia-search-button`
-   `booking-results`
-   `booking-room-list`

Trong khi `public/js/customer-booking.js` hiện truy vấn:

-   `aurelia-search-form`
-   `aurelia-guest-form`
-   `booking-checkin`, `booking-checkout`
-   `booking-adults`, `booking-children`, `booking-rooms`
-   `aurelia-room-results`

JavaScript sẽ thoát sớm nếu không tìm thấy `aurelia-search-form` hoặc
`aurelia-guest-form`. Vì vậy, bộ form đầu trang không được điều khiển
bởi file JavaScript hiện tại.

CSS `customer-booking.css` chủ yếu định dạng bộ class cũ như
`.aurelia-field`, `.aurelia-search-grid`, `.aurelia-primary-button`;
không đồng nhất với `.aurelia-search-field` và `.aurelia-search-button`
của khu vực đầu trang.

### 2.3. Modal chi tiết phòng đang nằm trong phần thông tin khách

Trong markup của khu vực đặt phòng thứ hai, `#aurelia-room-modal` đang
là phần tử con của `#aurelia-guest-section`. Phần này được ẩn trong lúc
người dùng chọn phòng. Do đó modal có thể bị ẩn theo phần tử cha, dù
JavaScript thêm class mở modal.

Modal cần được đặt ngoài các vùng có thể ẩn/hiện theo từng bước, nhưng
vẫn nằm trong phạm vi trang Customer.

### 2.4. CSS đặt phòng có phần định dạng lặp

`customer-booking.css` hiện có phần CSS cơ bản và một phần "BOOKING PAGE
ENHANCEMENTS" được nối thêm. Một số selector của card/modal được khai
báo lại. Khi triển khai cần hợp nhất và loại bỏ định nghĩa trùng, không
tiếp tục nối thêm các bản vá chồng chéo.

### 2.5. Backend chưa đủ API cho đặt phòng công khai theo ngày

Những gì đã xác nhận từ mã nguồn:

-   `RoomTypeController` cung cấp `GET /room-types`, nhưng controller
    yêu cầu quyền `ROOM_MANAGE_TYPES`.
-   `RoomController` cung cấp `GET /rooms`, nhưng controller yêu cầu
    quyền `ROOM_MANAGE_ROOMS`.
-   `SecurityConfig` hiện yêu cầu xác thực cho mọi request, ngoại trừ
    một số endpoint đăng nhập/lỗi được cho phép.
-   `RoomTypeResponse` có thông tin tên loại phòng, mô tả, giá cơ bản,
    sức chứa tối đa, diện tích và loại giường.
-   `RoomResponse` có thông tin phòng, trạng thái, loại phòng và danh
    sách ảnh.
-   Model `Reservation` và `ReservationRoom` đã tồn tại.
-   Trong cây mã nguồn đã rà soát, chưa thấy controller/service API công
    khai để tìm phòng trống theo khoảng ngày hoặc tạo reservation từ
    Customer.

**Kết luận:** Không được coi `GET /rooms` hiện tại là API tìm phòng
trống công khai. Cần bổ sung thiết kế backend riêng trước khi kết nối
đặt phòng thật. Giao diện demo không được thông báo rằng đã đặt phòng
thành công nếu chưa có phản hồi thành công từ API.

------------------------------------------------------------------------

## 3. Định hướng bố cục đề xuất

### 3.1. Thứ tự trang

Chỉ giữ một khu vực tìm đặt phòng. Bố cục đề xuất:

1.  Header / Navbar
2.  Booking search bar dạng gọn
3.  Hero / Slider
4.  About / giới thiệu khách sạn
5.  Room showcase --- phần giới thiệu hình ảnh các hạng phòng
6.  Booking results --- chỉ xuất hiện sau khi người dùng tìm kiếm; đặt
    tại một vùng kết quả riêng, không tạo thêm form tìm kiếm thứ hai
7.  Facilities
8.  Các nội dung còn lại và Footer

Booking search bar đặt ngay dưới navbar để người dùng dễ tiếp cận, nhưng
phải là một thanh tìm kiếm gọn, không phải một section cao chiếm toàn bộ
màn hình và đẩy Hero xuống sâu.

### 3.2. Booking search bar

Trên desktop, bố trí thành một hàng hoặc một panel ngang gọn gồm:

-   Ngày nhận phòng
-   Ngày trả phòng
-   Người lớn
-   Trẻ em
-   Số phòng
-   Nút "Tìm phòng"

Yêu cầu:

-   Nền sáng, bo góc vừa phải, viền mảnh và bóng đổ nhẹ.
-   Chiều cao các trường đồng nhất.
-   Label rõ ràng, không dùng quá nhiều chữ in hoa hoặc eyebrow lớn.
-   Bộ đếm khách/phòng có nút giảm/tăng dễ bấm.
-   Không đặt heading dài và đoạn mô tả lớn phía trên thanh tìm kiếm.
-   Trên mobile, chuyển thành các hàng/cột dễ thao tác; nút tìm phòng
    rộng toàn phần.
-   Không để các nút counter vô tình submit form.

### 3.3. Hero

-   Giữ nguyên Hero/Slider hiện có, ảnh nền và nội dung thương hiệu.
-   Không để toàn bộ danh sách phòng, thông tin khách và modal xuất hiện
    trước Hero.
-   CTA trong Hero có thể dẫn đến booking search bar bằng đúng một
    anchor ID duy nhất.

### 3.4. Room showcase và Booking results là hai chức năng khác nhau

**Room showcase** là phần giới thiệu phòng của khách sạn: ảnh đẹp, tên
hạng phòng, mô tả ngắn và tiện nghi nổi bật. Nó không phải kết quả tìm
kiếm theo ngày.

**Booking results** là kết quả theo điều kiện tìm kiếm: loại phòng phù
hợp, sức chứa, số lượng có thể đặt, giá theo đêm và thao tác chọn số
lượng. Không được dùng nội dung showcase tĩnh để giả lập tình trạng
phòng trống thực tế.

------------------------------------------------------------------------

## 4. Luồng đặt phòng đề xuất

### Bước 1 --- Tìm kiếm

Người dùng nhập:

-   Check-in
-   Check-out
-   Số người lớn
-   Số trẻ em
-   Số phòng cần đặt

Kiểm tra đầu vào:

-   Check-in không được trước ngày hiện tại.
-   Check-out phải sau check-in.
-   Số người lớn tối thiểu là 1.
-   Số trẻ em có thể bằng 0.
-   Số phòng tối thiểu là 1.
-   Giá trị số phải nằm trong giới hạn hợp lệ.

Sau khi tìm kiếm, lưu điều kiện tìm kiếm để dùng xuyên suốt các bước
sau.

### Bước 2 --- Hiển thị loại phòng phù hợp

Mỗi kết quả cần thể hiện:

-   Ảnh đại diện.
-   Tên loại phòng.
-   Mô tả ngắn.
-   Sức chứa tối đa.
-   Diện tích và loại giường nếu có dữ liệu.
-   Giá mỗi đêm.
-   Số lượng phòng còn có thể đặt trong khoảng ngày đã chọn (chỉ hiển
    thị khi backend cung cấp dữ liệu chính xác).
-   Bộ chọn số lượng hoặc nút chọn phòng.
-   Nút xem chi tiết.

Bên cạnh danh sách (desktop) hoặc ở vị trí phù hợp trên mobile, hiển thị
booking summary:

-   Ngày nhận/trả phòng.
-   Số đêm.
-   Tổng số khách.
-   Số phòng yêu cầu.
-   Các loại phòng và số lượng đã chọn.
-   Tổng tiền tạm tính.

Chỉ cho phép tiếp tục khi số phòng đã chọn bằng số phòng yêu cầu và sức
chứa đáp ứng tổng số khách. Nếu chưa đủ, hiển thị thông báo cụ thể.

### Bước 3 --- Xem chi tiết phòng

Modal chi tiết hiển thị:

-   Ảnh lớn và ảnh phụ (nếu có).
-   Tên và mô tả.
-   Sức chứa, diện tích, loại giường.
-   Tiện nghi và điều kiện đặt phòng nếu dữ liệu backend có.
-   Giá tham khảo hoặc giá theo kết quả tìm kiếm.

Modal phải nằm ngoài các container được ẩn/hiện theo bước. Đóng modal
bằng nút đóng, click backdrop và phím Escape. Không làm mất lựa chọn
phòng trước đó khi mở/đóng modal.

### Bước 4 --- Thông tin người đặt

Thu thập:

-   Họ tên
-   Email
-   Số điện thoại
-   Yêu cầu đặc biệt (không bắt buộc)

Có nút quay lại chọn phòng. Khi quay lại, giữ nguyên dữ liệu đã nhập và
lựa chọn phòng nếu không có thay đổi điều kiện tìm kiếm.

### Bước 5 --- Kiểm tra và xác nhận

Hiển thị lại toàn bộ thông tin:

-   Ngày lưu trú và số đêm.
-   Số khách.
-   Các loại phòng và số lượng.
-   Giá từng loại phòng.
-   Tổng tiền.
-   Thông tin người đặt.
-   Yêu cầu đặc biệt.

Cho phép quay lại chỉnh sửa trước khi gửi.

### Bước 6 --- Kết quả

-   Chỉ hiển thị trạng thái đặt/gửi yêu cầu thành công khi backend trả
    về kết quả thành công.
-   Mã đặt phòng phải lấy từ backend, không tự tăng ở frontend.
-   Nếu chưa tích hợp API, phải ghi rõ đây là bản demo/preview và không
    tạo cảm giác đã có reservation thật.
-   Nếu API lỗi hoặc phòng vừa hết, giữ dữ liệu người dùng và hiển thị
    thông báo để họ điều chỉnh.

------------------------------------------------------------------------

## 5. Quy tắc giao diện

### 5.1. Màu sắc

Tiếp tục sử dụng design tokens trong `customer-theme.css`:

  Vai trò          Token / màu
  ---------------- -------------------------------------------
  Primary          `--customer-primary` --- `#AB8965`
  Hover            `--customer-primary-hover` --- `#876847`
  Background       `--customer-bg` --- `#F7F4EF`
  Surface          `--customer-surface` --- `#FFFDF9`
  Text             `--customer-text` --- `#252321`
  Secondary text   `--customer-text-secondary` --- `#77716B`
  Border           `--customer-border` --- `#E4DED6`
  Success          `--customer-success`
  Warning          `--customer-warning`
  Danger           `--customer-danger`

Không tạo thêm bảng màu độc lập cho booking. CSS mới nên dùng biến CSS
hiện có thay vì lặp lại mã màu trực tiếp.

### 5.2. Typography và khoảng cách

-   Giữ font chữ và hệ thống typography của trang Customer hiện tại.
-   Heading section không quá lớn so với Hero.
-   Ưu tiên khoảng trắng vừa đủ, tránh panel quá cao.
-   Các card kết quả phải đồng nhất về chiều cao và cách căn chỉnh.
-   Tránh dùng quá nhiều đường kẻ, nhãn in hoa hoặc hiệu ứng hover mạnh.

### 5.3. Responsive

-   Desktop: booking search bar ngang; kết quả dạng danh sách + summary.
-   Tablet: search bar chia 2--3 cột; summary có thể chuyển xuống dưới.
-   Mobile: các trường xếp dọc; card ảnh nằm trên nội dung; summary dễ
    truy cập; modal cuộn được và không tràn màn hình.
-   Các nút tăng/giảm phải có vùng chạm đủ lớn.

------------------------------------------------------------------------

## 6. Phạm vi kỹ thuật khi triển khai

### 6.1. Frontend files

Dự kiến chỉ chỉnh sửa các file hiện có:

-   `frontend-customer/index.html`
-   `frontend-customer/public/css/customer-booking.css`
-   `frontend-customer/public/js/customer-booking.js`

`customer-theme.css` là nguồn design tokens chung. Chỉ sửa file này nếu
thực sự cần bổ sung token dùng chung, không sao chép toàn bộ style
booking vào đây.

### 6.2. Dọn cấu trúc HTML

-   Xóa một trong hai booking flow hiện tại sau khi hợp nhất thành một
    flow duy nhất.
-   Chỉ giữ một `id="section_form"` hoặc đổi sang một ID có ý nghĩa và
    cập nhật tất cả anchor liên quan.
-   Không để trùng ID trong DOM.
-   Modal nằm ngoài các step panel có thuộc tính `hidden`.
-   Không giữ song song các form cũ chỉ để tránh phải sửa JavaScript.
-   Không thêm một bộ class `ab-*` mới nếu các class `aurelia-*` hiện có
    đáp ứng được.

### 6.3. Đồng bộ JavaScript

-   Chọn một bộ ID/class duy nhất, thống nhất với HTML.
-   Không để JavaScript `return` âm thầm khi thiếu phần tử bắt buộc;
    trong quá trình phát triển cần có cảnh báo dễ xác định.
-   Không gắn sự kiện vào selector không tồn tại.
-   Khi người dùng thay đổi ngày/số khách/số phòng sau khi đã tìm kiếm,
    phải yêu cầu tìm kiếm lại hoặc cập nhật kết quả và reset lựa chọn
    một cách nhất quán.
-   Tách các hàm: validate search, calculate nights, render results,
    update selection, update summary, modal, guest validation, review,
    submit.
-   Không tính tổng tiền từ dữ liệu tĩnh nếu đang hiển thị như giá thật.

### 6.4. Backend/API --- phần cần thiết kế riêng

Để có đặt phòng thật, cần xác định và bổ sung tối thiểu:

1.  API công khai hoặc cơ chế truy cập phù hợp để lấy loại phòng được
    phép hiển thị cho khách.
2.  API tìm số lượng phòng còn trống theo check-in/check-out và số
    khách.
3.  API gửi yêu cầu đặt phòng, có kiểm tra lại tình trạng phòng và giá ở
    backend.
4.  Backend tạo reservation code và trả về cho frontend.
5.  Quy tắc xử lý đồng thời khi hai khách cùng chọn phòng cuối cùng.

Các API quản trị hiện có không nên được mở công khai chỉ để tái sử dụng
cho Customer. Cần endpoint Customer riêng và phân quyền rõ ràng.

------------------------------------------------------------------------

## 7. Dữ liệu demo và dữ liệu thật

Trong giai đoạn chỉ làm giao diện:

-   Có thể dùng dữ liệu mẫu để dựng card và kiểm tra luồng.
-   Phải ghi rõ giá và tình trạng phòng là dữ liệu minh họa.
-   Không tự nhận số lượng phòng còn trống là dữ liệu thực.
-   Không tạo mã đặt phòng giả.
-   Không hiển thị thông báo "đặt phòng thành công" nếu chưa gọi API.

Khi tích hợp backend:

-   Giá phải lấy từ backend.
-   Số lượng có thể đặt phải được tính theo khoảng ngày.
-   Backend phải kiểm tra lại giá và tình trạng trước khi tạo
    reservation.
-   Frontend chỉ hiển thị kết quả backend xác nhận.

------------------------------------------------------------------------

## 8. Tiêu chí nghiệm thu

### Bố cục

-   [ ] Chỉ còn một booking search bar.
-   [ ] Không còn hai `id="section_form"`.
-   [ ] Hero vẫn là nội dung nổi bật của phần đầu trang.
-   [ ] Booking bar gọn, không chiếm toàn bộ màn hình đầu tiên.
-   [ ] Room showcase không bị nhầm với kết quả tìm kiếm.

### Hành vi

-   [ ] Date validation hoạt động.
-   [ ] Counter người lớn/trẻ em/phòng hoạt động đúng giới hạn.
-   [ ] Tìm kiếm hiển thị đúng vùng kết quả.
-   [ ] Có trạng thái không có kết quả.
-   [ ] Chọn nhiều loại phòng và số lượng hoạt động đúng.
-   [ ] Tổng số phòng và sức chứa được kiểm tra.
-   [ ] Summary cập nhật chính xác.
-   [ ] Modal mở/đóng được ngay cả khi đang ở bước chọn phòng.
-   [ ] Quay lại giữa các bước không làm mất dữ liệu ngoài ý muốn.
-   [ ] Không hiển thị thành công giả khi API chưa tích hợp.

### Responsive và chất lượng mã

-   [ ] Không tràn ngang ở mobile.
-   [ ] Modal không vượt chiều cao màn hình.
-   [ ] Không có ID trùng.
-   [ ] Selector CSS/JS khớp với HTML.
-   [ ] CSS không còn các khối khai báo chồng chéo không cần thiết.
-   [ ] `npm run build` của frontend-customer chạy thành công.

------------------------------------------------------------------------

## 9. Những việc chưa thực hiện trong giai đoạn viết spec

-   Chưa sửa `index.html`.
-   Chưa sửa CSS hoặc JavaScript.
-   Chưa thay đổi backend/API.
-   Chưa tạo commit.
-   Chưa push lên GitHub.

**Bước tiếp theo sau khi thống nhất spec:** mới bắt đầu chỉnh một
booking flow duy nhất, kiểm tra giao diện ở desktop/mobile, sau đó mới
đánh giá phần API cần bổ sung.
