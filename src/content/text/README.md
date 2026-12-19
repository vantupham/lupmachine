# Bộ câu tiếng Việt mẫu

Toàn bộ câu do nhóm phát triển LUP Machine tự soạn cho mục đích dạy học, phát hành theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) như nội dung bài học (xem `CONTENT_LICENSE.md`). Không lấy từ báo chí, mạng xã hội hay bộ dữ liệu có bản quyền.

| Tệp | Nhóm | Số câu |
|---|---|---|
| `chu-de.csv` | thời tiết / thể thao / ẩm thực | 72 (24 mỗi nhóm) |
| `can-tin.csv` | khen / chê (góp ý về căng tin trường) | 80 (40 mỗi nhóm) |
| `tin-nhan.csv` | lừa đảo / bình thường (tin nhắn điện thoại) | 80 (40 mỗi nhóm) |

Đo trên 10 cách chia (20% Kiểm tra, âm tiết đơn), độ chính xác Kiểm tra trung bình: chủ đề khoảng 82–83%, căng tin khoảng 77% với cả Naive Bayes lẫn hồi quy logistic. Dữ liệu nhỏ nên kết quả dao động theo cách chia — đây cũng là điều học sinh nên quan sát.

`tin-nhan.csv` mô phỏng các kiểu tin lừa đảo hay gặp (trúng thưởng, khóa tài khoản, người thân xin tiền gấp, xin mã OTP, việc nhẹ lương cao) và tin nhắn thường ngày từ trường, gia đình, bạn bè. Mọi tin đều hư cấu: không có tên ngân hàng, nhà mạng hay người thật; đường link dùng tên miền `.invalid` (không bao giờ mở được). Bộ dữ liệu cố ý có tin "khó": tin thật có chữ tài khoản, mã OTP, link; tin lừa mượn giọng cô giáo, bạn bè.
