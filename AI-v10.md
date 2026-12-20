# Siêu Di Động AI v10
Bản đầy đủ dựa trên Admin v9. Giữ các biến môi trường hiện có, bao gồm GEMINI_API_KEY hoặc OPENAI_API_KEY. Có thể đặt GEMINI_CHAT_MODEL và OPENAI_CHAT_MODEL. Không đưa khóa vào app.js.
  
Nếu cập nhật thủ công từ v9, thay app.js, index.html, lib/public-api/ai-chat.js và lib/admin-api/analytics.js. Triển khai lại cả giao diện và API. Không cần đổi cấu trúc Redis.
  
Giá và tình trạng dựa trên danh sách trang web gửi ở từng lượt. Hãy kiểm tra lại trên hệ thống bán hàng trước khi nhận đơn. Khi dịch vụ AI lỗi, bộ lọc vẫn trả danh sách theo thông tin sẵn có.

Kiểm thử bằng Node 24 từ thư mục chứa package.json với dữ liệu giả lập.

    node tests/chat.mjs
    node tests/shopping.mjs
