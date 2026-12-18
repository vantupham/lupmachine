import type { QaPair } from '@/core/text/retrieval';

/** Bộ hỏi–đáp mẫu về nội quy một trường học (soạn sẵn để luyện tập; học sinh sửa theo trường mình). */
export const SAMPLE_PAIRS: readonly QaPair[] = [
  { question: 'Mấy giờ vào học buổi sáng?', answer: 'Buổi sáng vào học lúc 7 giờ. Em có mặt trước 6 giờ 50 để sinh hoạt đầu giờ.' },
  { question: 'Có được mang điện thoại đến trường không?', answer: 'Được mang nhưng phải tắt chuông và cất trong cặp. Chỉ dùng trong giờ học khi thầy cô cho phép.' },
  { question: 'Thư viện mở cửa lúc nào?', answer: 'Thư viện mở vào giờ ra chơi và sau giờ học buổi chiều tới 17 giờ.' },
  { question: 'Nghỉ học thì xin phép thế nào?', answer: 'Bố mẹ báo giáo viên chủ nhiệm trước buổi học, bằng tin nhắn hoặc giấy xin phép.' },
  { question: 'Mặc đồng phục vào những ngày nào?', answer: 'Thứ Hai mặc áo trắng. Hôm có tiết thể dục thì mặc đồng phục thể dục.' },
  { question: 'Đi xe đạp đến trường thì gửi xe ở đâu?', answer: 'Gửi ở nhà xe phía sau trường và khóa xe cẩn thận.' },
  { question: 'Bị mất đồ thì báo ai?', answer: 'Báo giáo viên chủ nhiệm hoặc phòng bảo vệ. Đồ nhặt được để ở phòng bảo vệ.' },
  { question: 'Căng tin bán những gì?', answer: 'Căng tin bán đồ ăn sáng, bánh và nước uống. Không bán nước ngọt có ga.' },
  { question: 'Khi bị bắt nạt em nên làm gì?', answer: 'Nói ngay với thầy cô, bố mẹ hoặc người lớn em tin. Em không có lỗi và không phải chịu một mình.' },
  { question: 'Phòng y tế ở đâu?', answer: 'Phòng y tế ở tầng 1, cạnh phòng hội đồng.' },
];

export const MAX_PAIRS = 60;
export const QUESTION_MAX_LENGTH = 200;
export const ANSWER_MAX_LENGTH = 400;
