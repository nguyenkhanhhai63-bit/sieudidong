# Siêu Di Động AI — Cập nhật V95 → V96 (17/12/2026)

## Cài đặt
1. Sao lưu thư mục source đang chạy, database Redis và cấu hình môi trường.
2. Giải nén ZIP cập nhật vào thư mục gốc của dự án (nơi có package.json, admin-specs.html, lib/), giữ nguyên cấu trúc. Chấp nhận thay các file trùng tên.
3. Commit/push lên GitHub đang kết nối Vercel hoặc deploy lại theo quy trình hiện có. Không xóa dữ liệu Redis. Không yêu cầu đổi cấu trúc Redis hiện tại, cài thêm package hay khai báo API key mới.
4. Vào /admin → Đào tạo AI → Kho kiến thức → Kiểm tra kiến thức AI & nguồn dữ liệu. Nhập câu hỏi và xem kiến thức được tìm thấy. Nếu KiotViet hoặc máy cũ báo chưa có dữ liệu mới, mở website/bảng giá để cơ chế đồng bộ hiện có cập nhật snapshot, sau đó kiểm tra lại.
5. Thử chat khách thật bằng câu hỏi kiểm tra (không nhập thông tin khách thật): báo giá theo model/phiên bản, hỏi màu, hỏi pin/màn hình đã đồng bộ trong admin, hỏi ROM, gửi góp ý. Duyệt góp ý từ Kho kiến thức nếu chính xác.

## Thay đổi
- Tìm tối đa 5 kiến thức liên quan từ toàn bộ tối đa 500 câu đã duyệt hiện lưu trong Redis. Chuẩn hóa tiếng Việt không dấu, từ đồng nghĩa, đánh trọng số từ khóa và kiểm tra hậu tố tên máy để giảm nhầm model. Không đưa kiến thức pending/ignored vào prompt.
- Chỉ dùng dữ liệu giá/tồn từ Redis snapshot KiotViet và cache Google Sheet máy cũ đã cấu hình. Tối đa 15 phút tuổi; không có nguồn phù hợp sẽ không lấy dữ liệu giá/tồn từ payload trình duyệt. Dữ liệu là snapshot, không phải cam kết giữ hàng. Khách vẫn cần nhân viên xác nhận lúc chốt đơn.
- Nhóm biến thể dựa vào thuộc tính server; ưu tiên giá của biến thể đang còn hàng. Máy cũ đã bán bị loại. Không đổi các API đồng bộ KiotViet/Google Sheet hiện có.
- Hỏi thông số rõ ràng: dùng bảng cấu hình đã lưu trong Admin đúng model nếu khớp nhãn; không tải Browserless trực tiếp. Nếu cần tổng hợp, đưa cấu hình đã xác minh vào ngữ cảnh AI. Hạn chế suy đoán thông số.
- Chat bổ sung cơ chế lấy câu trả lời FAQ khớp chính xác khi nhà cung cấp AI không khả dụng với các chủ đề ổn định, không dùng cho giá, tồn kho, lãi suất hoặc khuyến mãi.
- Giữ ngữ cảnh chat server/trình duyệt hiện có; ẩn một số định dạng số điện thoại, email, số định danh trước các lượt gọi LLM, ngoại trừ hotline công khai của shop. Không bảo đảm ẩn mọi dạng thông tin cá nhân. Không gửi thêm lịch sử bảo hành đã gắn nguồn bảo hành vào phần ngữ cảnh trả lời LLM.
- Kết nối chức năng góp ý có sẵn trên website với token ngẫu nhiên dùng một lần, thời hạn 24h; góp ý lưu tối đa 30 ngày. Quản trị chọn Soạn câu đúng rồi lưu, hoặc Đã xem. Không tự biến ý kiến khách thành kiến thức đã duyệt.
- Quản trị có ô kiểm tra truy xuất: chỉ chạy tra cứu, không gọi mô hình, không tính phí LLM hoặc gửi tin nhắn cho khách. Điểm liên quan không phải độ tin cậy/phần trăm chính xác của AI.
- Hiển thị V96 ở Tổng quan và màn hình đăng nhập; API chat tự báo chatVersion 96.

## Kiểm thử
Node 24 (không cần Redis thật, chỉ dùng mock module):
  node --experimental-test-module-mocks --test tests/ai-v96.test.mjs

Đã đạt 13 kiểm thử: tìm kiến thức cũ, loại pending, tránh nhầm hậu tố, lãi suất, từ đồng nghĩa, ẩn dữ liệu định danh, lọc phụ kiện, snapshot hết hạn, loại máy bán, góp ý dùng một lần, không tin giá do client gửi, admin yêu cầu xác thực, nhóm biến thể, trả cấu hình trực tiếp, FAQ khi provider lỗi, preview admin.
Đã kiểm tra cú pháp toàn bộ script inline admin, thử giao diện panel 390px và 1180px với API giả lập: nhập và gửi câu hỏi, hiển thị nguồn dữ liệu/kết quả, không tràn chiều ngang.

## Giới hạn
Bản cập nhật dùng RAG truy xuất từ khóa/ngữ nghĩa theo bộ từ đồng nghĩa, không phải huấn luyện lại GPT/Gemini, không dùng vector embedding có phí, không tự tìm kiếm Internet. Các mô hình/khóa API đang cài trên server tiếp tục được dùng. Chưa chạy thử với Redis, KiotViet, Google Sheet, Gemini hay OpenAI thật của cửa hàng; cần kiểm tra staging sau deploy. Tên và cách nhóm sản phẩm có thể khác nhẹ so với storefront trong trường hợp KiotViet nhập tên/thuộc tính bất thường. Không thay API tra cứu bảo hành, tài khoản admin và các tính năng ngoài AI. Không sửa các file HTML/bak/ZIP lưu cũ.
Nếu cần quay lại: khôi phục 3 file ghi đè (admin-specs.html, lib/public-api/ai-chat.js, lib/admin-api/ai-knowledge.js) từ source V95, redeploy. Các file module mới và dữ liệu góp ý V96 có thể giữ lại, không xóa database.
