import type { Lesson } from './types';

/** Câu dùng trong bài và kiểm thử: kết quả của mô hình với các câu này được kiểm chứng trong text-lessons.test.ts. */
export const CANTEEN_PROBES = {
  praiseAsComplaint: 'Đồ ăn ngon mà giá lại rẻ.',
  noWaiting: 'Lấy đồ ăn nhanh, không phải chờ.',
  complaintAsPraise: 'Rau còn sạn, rửa không sạch.',
  notClean: 'Bàn ghế không sạch sẽ.',
  notTasty: 'Cơm hôm nay không ngon.',
} as const;

export const lessonCanteen: Lesson = {
  id: 'gop-y-can-tin',
  minutes: 45,
  title: 'Góp ý căng tin trường em',
  summary:
    'Nhà trường nhận hàng trăm lời góp ý về căng tin. Dạy máy chia góp ý thành khen và chê để đọc nhanh hơn, rồi tìm xem vì sao một chữ "không" đủ làm máy hiểu ngược, và cả lớp dạy thêm cho máy thế nào.',
  track: 'words-tables',
  start: { kind: 'text', sample: 'can-tin' },
  classNames: ['chê', 'khen'],
  goals: [
    'Dùng máy để phân loại nhanh nhiều lời góp ý, và biết khi nào cần người đọc lại.',
    'Giải thích vì sao đếm từ riêng lẻ làm máy hiểu sai câu có chữ "không".',
    'Thử đổi cách biểu diễn (đếm cả cặp âm tiết) và thấy cách nào cũng có giá của nó.',
    'Tự viết thêm dữ liệu để sửa đúng lỗi máy hay mắc.',
  ],
  steps: [
    {
      title: 'Hòm thư góp ý của trường em',
      body: [
        'Mỗi học kỳ, căng tin có thể nhận hàng trăm lời góp ý. Đọc hết từng câu rất lâu; nếu máy chia sẵn câu nào khen, câu nào chê, nhà trường biết ngay cần sửa gì trước.',
        'Bấm "Tạo dự án mẫu cho bài này". Bộ dữ liệu có 80 câu góp ý do nhóm LUP Machine tự soạn: 40 câu khen, 40 câu chê.',
        'Ở bước 1 (Dữ liệu), đọc lướt các câu. Câu nào em thấy khó xếp, vì vừa khen vừa chê?',
      ],
      predict: {
        question: 'Chữ "không" sẽ làm máy nghiêng về nhóm khen hay nhóm chê?',
        answer:
          'Nhóm chê: nhiều câu chê có chữ "không" ("không sạch", "không ngon"), nên "không" là một trong những từ đặc trưng nhất của nhóm chê. Nhưng câu khen cũng có thể có chữ "không", ví dụ "không phải chờ". Ta sẽ thấy điều này gây rắc rối thế nào.',
      },
    },
    {
      title: 'Huấn luyện và chấm điểm',
      body: [
        'Ở bước 4 (Huấn luyện), giữ cài đặt mặc định và huấn luyện. Máy học từ 64 câu; 16 câu còn lại để Kiểm tra.',
        'Ở bước 5 (Đánh giá), ghi điểm Kiểm tra và chép ma trận nhầm lẫn. Mỗi câu Kiểm tra bằng 6,25 điểm phần trăm.',
      ],
      record: [
        {
          kind: 'confusion',
          title: 'Chép ma trận nhầm lẫn trên tập Kiểm tra (số câu)',
          // hàng = nhóm thật (chê, khen), cột = nhóm máy đoán
          answers: [
            [7, 1],
            [2, 6],
          ],
        },
        {
          kind: 'fields',
          title: 'Kết quả',
          fields: ['Điểm Kiểm tra:', 'Số câu khen bị máy cho là chê:'],
          answers: ['81,3%', '2'],
        },
      ],
    },
    {
      title: 'Vì sao khen lại thành chê?',
      body: [
        'Mở danh sách "Câu Kiểm tra bị đoán sai". Gõ từng câu vào ô thử ở bước 6 (Sử dụng) và mở "Vì sao máy đoán như vậy?": từ nào kéo câu về nhóm sai?',
      ],
      predict: {
        question: `Vì sao câu "${CANTEEN_PROBES.noWaiting}" bị máy cho là chê?`,
        answer: `Vì có chữ "không" và chữ "chờ", hai từ hay gặp trong câu chê ("phải chờ lâu"). Máy đếm từng chữ riêng lẻ nên không biết "không phải chờ" là ý khen. Tương tự, "${CANTEEN_PROBES.praiseAsComplaint}" bị kéo về nhóm chê vì chữ "lại" (hay gặp trong "lại nguội", "lại phải xếp hàng"), còn "${CANTEEN_PROBES.complaintAsPraise}" bị cho là khen vì chữ "sạch".`,
      },
    },
    {
      title: 'Một chữ "không" làm máy hiểu ngược',
      body: [
        `Ở bước 6, gõ thử hai câu: "${CANTEEN_PROBES.notClean}" và "${CANTEEN_PROBES.notTasty}". Ghi máy đoán gì và độ tin cậy.`,
        'Ở bước 3 (Biểu diễn), đổi "Đơn vị đếm" sang "Âm tiết + cặp âm tiết liền nhau", huấn luyện lại, rồi thử lại hai câu. Xem cả điểm Kiểm tra mới.',
      ],
      predict: {
        question: 'Đếm thêm cặp âm tiết ("không ngon", "không sạch") có sửa được cả hai câu không?',
        answer:
          'Chỉ sửa được một câu. "Cơm hôm nay không ngon." chắc chắn hơn hẳn là chê, vì cặp "không ngon" đã có trong dữ liệu học. "Bàn ghế không sạch sẽ." vẫn bị cho là khen, vì cặp "không sạch" chưa từng xuất hiện, còn "sạch sẽ" là cặp của câu khen. Điểm Kiểm tra lại giảm còn khoảng 68,8%: với ít dữ liệu, thêm nhiều đơn vị đếm có thể làm máy học thuộc những cặp chữ hiếm.',
      },
      record: [
        {
          kind: 'table',
          title: 'Máy đoán gì? (nhóm và độ tin cậy)',
          columns: ['Câu', 'Đếm từng âm tiết', 'Đếm cả cặp âm tiết'],
          rows: [CANTEEN_PROBES.notClean, CANTEEN_PROBES.notTasty],
          answers: [
            ['khen (94%)', 'khen (99%)'],
            ['chê (57%)', 'chê (87%)'],
          ],
        },
      ],
    },
    {
      title: 'Cả lớp dạy thêm cho máy',
      body: [
        'Đổi "Đơn vị đếm" về "Từng âm tiết". Bấm "Sửa câu" ở bước 1, mỗi nhóm thêm 3 câu chê có chữ "không" (ví dụ "Sân căng tin không sạch.") và 3 câu khen có chữ "không" (ví dụ "Cô bán hàng không bao giờ cáu."). Huấn luyện lại.',
        'Thử lại câu "Bàn ghế không sạch sẽ." và các câu khó của nhóm em. Máy đã hiểu đúng chưa? Điểm Kiểm tra thay đổi thế nào?',
        'Thêm vài câu góp ý thật về căng tin trường em (không ghi tên người). Máy học từ câu của chính lớp mình có khác không?',
      ],
      record: [
        {
          kind: 'lines',
          title: 'Nhóm em đã thêm câu gì? Máy thay đổi ra sao?',
          lines: 3,
          answer:
            'Kết quả tùy câu các em thêm. Thường máy sẽ đoán đúng nhiều câu có "không ... sạch" hơn; điểm Kiểm tra có thể lên hoặc xuống một chút vì tập Kiểm tra cũng đổi khi thêm câu. Điều quan trọng: thêm đúng loại ví dụ mà máy đang thiếu.',
        },
      ],
    },
    {
      title: 'Máy giúp, người quyết',
      body: [
        'Ở bước 6, mở phần "Người quyết định", chọn "Duyệt kết quả" và kéo "Ngưỡng tin cậy" lên 80%. Gõ vài góp ý: câu nào máy chưa đủ chắc, em phải tự đọc và chốt?',
        'Thảo luận: nếu trường dùng máy đọc góp ý thật, nên làm gì với những câu máy không chắc? Có nên dùng máy để tìm xem ai viết câu chê không?',
      ],
      record: [
        {
          kind: 'lines',
          title: 'Quy tắc dùng máy đọc góp ý mà nhóm em đề xuất',
          lines: 3,
          answer:
            'Máy chỉ giúp chia nhóm và đếm; câu máy không chắc thì người đọc lại; định kỳ đọc ngẫu nhiên một số câu để kiểm tra máy; góp ý là ẩn danh, không dùng máy hay bất cứ cách nào để truy ra người viết.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Vì sao máy đoán câu "Bàn ghế không sạch sẽ." là khen?',
      options: [
        'Vì máy đếm từng chữ: "sạch", "sẽ" hay gặp trong câu khen, máy không hiểu "không" đảo ngược nghĩa',
        'Vì bàn ghế thật sự sạch',
        'Vì câu quá ngắn',
      ],
      correct: 0,
      explanation: 'Mô hình chỉ cộng điểm của từng chữ. Nó chưa từng gặp cặp "không sạch" nên không biết chữ "không" đổi nghĩa của "sạch".',
    },
    {
      question: 'Đếm thêm cặp âm tiết liền nhau giúp máy được gì?',
      options: [
        'Máy hiểu được mọi câu phủ định',
        'Máy phân biệt được các cặp như "không ngon" nếu cặp đó đã có trong dữ liệu học',
        'Máy luôn đạt điểm Kiểm tra cao hơn',
      ],
      correct: 1,
      explanation: 'Cặp âm tiết chỉ giúp khi cặp đó đã xuất hiện lúc học. Với dữ liệu ít, điểm Kiểm tra thậm chí có thể giảm.',
    },
    {
      question: 'Cách tốt nhất để máy hiểu đúng các câu chê có chữ "không" là gì?',
      options: ['Xóa chữ "không" khỏi mọi câu', 'Thêm nhiều câu có chữ "không" vào cả hai nhóm rồi huấn luyện lại', 'Huấn luyện lại nhiều lần trên dữ liệu cũ'],
      correct: 1,
      explanation: 'Máy chỉ học được điều có trong dữ liệu. Thêm ví dụ đúng loại máy đang thiếu là cách sửa trực tiếp nhất.',
    },
  ],
  wrapUp:
    'Máy đọc góp ý bằng cách cộng điểm từng chữ, nên đọc nhanh nhưng dễ hiểu ngược những câu có chữ "không" hay câu vừa khen vừa chê. Thêm đúng loại dữ liệu giúp máy giỏi hơn, còn những câu máy không chắc vẫn cần người đọc lại.',
  teacherNotes: [
    'Đã kiểm chứng với cài đặt mặc định (chia 20% Kiểm tra, âm tiết đơn, Naive Bayes): điểm Kiểm tra 13/16 câu. Studio hiển thị 81.3%; trên phiếu ghi kiểu Việt Nam 81,3%. Phép tính tất định nên mọi máy ra cùng số; số liệu mẫu và độ tin cậy trong bảng được kiểm thử tự động đối chiếu với mô hình thật.',
    'Khi đổi sang "Âm tiết + cặp âm tiết liền nhau", điểm Kiểm tra giảm còn 11/16 câu (68.8%). Đây là chủ ý của bài: cách biểu diễn phức tạp hơn không phải lúc nào cũng tốt hơn khi dữ liệu ít.',
    'Bước "Cả lớp dạy thêm cho máy" cho kết quả khác nhau giữa các nhóm. Nên cho các nhóm so sánh với nhau thay vì tìm một đáp án đúng.',
    'Nhắc học sinh không ghi tên người (cô bán hàng, bạn cùng lớp) khi viết góp ý thật, và góp ý nên mang tính xây dựng.',
  ],
};
