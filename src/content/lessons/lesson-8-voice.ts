import type { Lesson } from './types';

export const lessonVoice: Lesson = {
  id: 'bat-den-bang-giong-noi',
  minutes: 45,
  title: 'Bật đèn bằng giọng nói: máy có nghe được mọi giọng?',
  summary:
    'Cả lớp tự thu lệnh "Bật đèn", "Mở quạt" để dạy máy nghe. Máy chỉ học giọng vài bạn thì có hiểu bạn khác, thầy cô hay người nói giọng miền khác không? Bài về dữ liệu đa dạng và sự công bằng.',
  track: 'sound-motion',
  start: { kind: 'new', projectType: 'audio' },
  classNames: ['Bật đèn', 'Mở quạt', 'Tiếng ồn nền'],
  goals: [
    'Tự thu một bộ dữ liệu âm thanh nhỏ, có xin phép người được ghi âm.',
    'Thấy máy "nghe" bằng con số: dạng sóng, phổ tần số, ảnh phổ mel.',
    'Nhận ra máy học từ ít giọng nói thì nghe kém những giọng chưa từng gặp.',
    'Đề xuất cách thu dữ liệu đa dạng hơn để trợ lý giọng nói công bằng với mọi người.',
  ],
  steps: [
    {
      title: 'Trợ lý giọng nói quanh em',
      body: [
        'Điện thoại, loa thông minh, ti vi ngày nay có thể bật nhạc, gọi điện, bật đèn khi ta ra lệnh bằng giọng nói. Người Bắc, người Trung, người Nam nói cùng một câu với thanh điệu và cách phát âm khác nhau: máy có nghe hiểu tất cả không?',
        'Bấm "Tạo dự án mới cho bài này". Tạo ba nhóm theo đúng thứ tự: "Bật đèn", "Mở quạt", "Tiếng ồn nền".',
        'Đọc lời nhắc về giọng nói: chỉ ghi âm bạn đã đồng ý, không nói họ tên hay chuyện riêng. Âm thanh được lưu ngay trên máy này, không gửi đi đâu.',
      ],
    },
    {
      title: 'Thu giọng của hai bạn',
      body: [
        'Mỗi nhóm chọn đúng 2 bạn làm "người thu". Mỗi bạn bấm "Thu 1 giây" và nói "Bật đèn" 5 lần, rồi "Mở quạt" 5 lần. Nói rõ, gần micro, mỗi lần trong đúng 1 giây.',
        'Nhóm "Tiếng ồn nền": thu 10 đoạn khi không ai ra lệnh (tiếng lớp học, tiếng quạt, im lặng). Không có nhóm này, máy sẽ cố xếp mọi tiếng động vào "Bật đèn" hoặc "Mở quạt".',
        'Ở bước 3 (Biểu diễn), chọn một đoạn và xem dạng sóng, phổ tần số và ảnh phổ mel. So sánh ảnh phổ của "Bật đèn" và "Mở quạt".',
      ],
      predict: {
        question: 'Ảnh phổ của hai lệnh khác nhau ở đâu?',
        answer:
          'Câu trả lời tùy giọng các bạn. Thường thấy: các nguyên âm "e" trong "đèn" và "ua", "a" trong "quạt" tạo các vệt sáng ở dải tần khác nhau; tiếng ồn nền thì mờ, trải đều, không có vệt rõ.',
      },
      record: [
        {
          kind: 'table',
          title: 'Số đoạn âm thanh đã thu',
          columns: ['Nhóm', 'Số đoạn'],
          rows: ['Bật đèn', 'Mở quạt', 'Tiếng ồn nền'],
          answers: [['10'], ['10'], ['10']],
        },
      ],
    },
    {
      title: 'Huấn luyện và chấm điểm',
      body: [
        'Ở bước 4, huấn luyện với cài đặt mặc định. Ở bước 5, ghi điểm Kiểm tra và chép ma trận nhầm lẫn.',
        'Xem "Mô hình nghe vào đâu?": máy chú ý tới dải tần trầm hay cao, đầu hay cuối đoạn 1 giây?',
      ],
      predict: {
        question: 'Điểm Kiểm tra sẽ cao hay thấp?',
        answer:
          'Thường khá cao, vì tập Kiểm tra cũng là giọng của chính 2 bạn người thu. Điểm này chưa cho biết máy có nghe được người khác hay không.',
      },
      record: [
        { kind: 'confusion', title: 'Chép ma trận nhầm lẫn trên tập Kiểm tra (số đoạn)' },
        { kind: 'fields', title: 'Kết quả', fields: ['Điểm Kiểm tra:'] },
      ],
    },
    {
      title: 'Thử với người máy chưa từng nghe',
      body: [
        'Ở bước 6 (Sử dụng), mời từng người nói "Bật đèn" 3 lần và "Mở quạt" 3 lần vào micro: một bạn người thu, hai bạn chưa thu (chọn bạn có giọng khác hẳn: cao, trầm, nói nhanh, giọng quê), và thầy cô. Đếm số lần máy đoán đúng trên 6.',
        'Nếu trong lớp có bạn nói giọng miền khác, hoặc em có đoạn ghi âm ông bà, người thân ở quê (đã xin phép), hãy thử cả giọng đó.',
      ],
      predict: {
        question: 'Máy sẽ đoán đúng với ai nhiều nhất?',
        answer:
          'Thường là với chính bạn người thu. Với giọng máy chưa gặp (giọng thầy cô trầm hơn, giọng miền khác, cách nói nhanh), máy hay đoán sai hoặc lẫn sang "Tiếng ồn nền". Máy không "hiểu" lời nói, nó chỉ so với những âm thanh đã học.',
      },
      record: [
        {
          kind: 'table',
          title: 'Số lần máy đoán đúng (trên 6 lần)',
          columns: ['Người nói', 'Giọng (cao, trầm, miền…)', 'Số lần đúng'],
          rows: ['Bạn người thu', 'Bạn chưa thu 1', 'Bạn chưa thu 2', 'Thầy / cô'],
        },
      ],
    },
    {
      title: 'Cho máy nghe nhiều giọng hơn',
      body: [
        'Thêm giọng của 4 đến 5 bạn khác (mỗi bạn 2 đến 3 đoạn cho mỗi lệnh), cố tìm các giọng khác nhau nhất. Huấn luyện lại.',
        'Thử lại với đúng những người ở bước trước, cùng cách nói. Ghi kết quả mới và so sánh.',
      ],
      record: [
        {
          kind: 'table',
          title: 'Sau khi thêm giọng: số lần đúng (trên 6 lần)',
          columns: ['Người nói', 'Trước', 'Sau'],
          rows: ['Bạn người thu', 'Bạn chưa thu 1', 'Bạn chưa thu 2', 'Thầy / cô'],
        },
      ],
    },
    {
      title: 'Trợ lý giọng nói công bằng',
      body: [
        'Thảo luận: một trợ lý giọng nói chỉ học từ người nói giọng một vùng thì người ở vùng khác, người lớn tuổi, trẻ nhỏ, người nói ngọng sẽ gặp gì? Ai có thể bị bỏ lại?',
        'Nếu em làm trợ lý giọng nói cho cả nước, em sẽ thu giọng của những ai, và xin phép họ thế nào?',
      ],
      record: [
        {
          kind: 'lines',
          title: 'Kế hoạch thu dữ liệu giọng nói công bằng của nhóm em',
          lines: 4,
          answer:
            'Thu giọng ở nhiều tỉnh của cả ba miền, nhiều lứa tuổi (trẻ em, người già), nam và nữ, nhiều tốc độ nói, nhiều môi trường (trong nhà, ngoài đường); xin phép rõ ràng, nói dùng để làm gì, cho người được ghi âm quyền rút lại; kiểm tra độ chính xác riêng cho từng nhóm người chứ không chỉ một con số chung.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Máy học từ giọng 2 bạn, đạt điểm Kiểm tra cao, nhưng nghe kém giọng thầy cô. Vì sao?',
      options: [
        'Vì tập Kiểm tra cũng chỉ có giọng 2 bạn đó, nên chưa đo được máy nghe người khác thế nào',
        'Vì giọng thầy cô sai',
        'Vì micro bị hỏng',
      ],
      correct: 0,
      explanation: 'Điểm Kiểm tra chỉ nói về những gì giống dữ liệu đã thu. Muốn biết máy có dùng được cho mọi người không, phải thử với người mới.',
    },
    {
      question: 'Vì sao cần nhóm "Tiếng ồn nền"?',
      options: ['Để máy chạy nhanh hơn', 'Để máy có chỗ xếp những âm thanh không phải lệnh, thay vì đoán bừa là "Bật đèn" hay "Mở quạt"', 'Để điểm Huấn luyện thấp đi'],
      correct: 1,
      explanation: 'Máy luôn chọn một trong các nhóm đã học. Không có nhóm "không phải lệnh" thì tiếng ồn nào cũng có thể làm đèn bật lên.',
    },
    {
      question: 'Cách nào giúp trợ lý giọng nói công bằng hơn với người ở mọi vùng miền?',
      options: ['Chỉ thu giọng người đọc bản tin', 'Thu giọng đa dạng: nhiều vùng miền, lứa tuổi, cách nói, và có xin phép', 'Bắt mọi người nói cùng một giọng'],
      correct: 1,
      explanation: 'Máy chỉ nghe tốt những giọng có trong dữ liệu. Dữ liệu đa dạng, thu có đồng ý, là nền tảng của một trợ lý công bằng.',
    },
    {
      question: 'Trước khi ghi âm giọng một bạn, em cần làm gì?',
      options: ['Không cần làm gì', 'Hỏi và được bạn đồng ý, không ghi họ tên hay chuyện riêng', 'Ghi âm lén cho tự nhiên'],
      correct: 1,
      explanation: 'Giọng nói là dữ liệu cá nhân: có thể nhận ra một người qua giọng. Luôn xin phép trước khi ghi âm.',
    },
  ],
  wrapUp:
    'Máy nghe bằng cách so âm thanh mới với những âm thanh đã học. Học từ ít giọng thì máy nghe tốt người quen và nghe kém người lạ: đó là lý do trợ lý giọng nói cần dữ liệu đa dạng, được thu có sự đồng ý của người nói.',
  teacherNotes: [
    'Bài dùng dữ liệu học sinh tự thu nên không có số liệu mẫu cố định. Bản giáo viên chỉ ghi số đoạn nên thu và đáp án các câu hỏi mở.',
    'Nên làm ở phòng tương đối yên tĩnh và chia nhóm ra các góc lớp. Mỗi nhóm cần một máy có micro (máy tính hoặc điện thoại mở trang bằng Chrome hoặc Edge).',
    'Ba nhóm được chọn để phân biệt được bằng 160 con số của studio. Hai lệnh quá giống nhau (như "bật đèn" và "tắt đèn") thường làm máy lẫn lộn: có thể dùng làm thử thách thêm cho nhóm khá.',
    'Không ép học sinh ghi âm; bạn không muốn thu có thể làm người ghi chép, người thử. Đoạn ghi âm người thân chỉ dùng khi đã được người đó đồng ý.',
  ],
};
