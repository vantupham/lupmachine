import type { Lesson } from './types';

/** Câu dùng trong bài và kiểm thử: kết quả của mô hình với các câu này được kiểm chứng trong lessons.test.ts. */
export const SCAM_SMS_PROBES = {
  missedScam: 'Cô giáo chủ nhiệm cần phụ huynh chuyển gấp tiền học thêm vào tài khoản cá nhân này.',
  falseAlarm: 'Em nhớ uống thuốc sau bữa ăn, ba ngày là khỏi ho.',
  sneaky: 'Con ơi mẹ đây, mẹ đang họp, con đọc cho mẹ dãy số vừa gửi về máy con nhé.',
} as const;

export const lessonScamSms: Lesson = {
  id: 'tin-nhan-lua-dao',
  minutes: 45,
  title: 'Tin nhắn này có lừa đảo không?',
  summary:
    'Dạy máy nhận ra tin nhắn lừa đảo: trúng thưởng, tài khoản sắp bị khóa, người thân xin tiền gấp. Máy dựa vào những từ nào, tin lừa nào lọt lưới, và vì sao mỗi người vẫn phải tự cảnh giác?',
  track: 'words-tables',
  start: { kind: 'text', sample: 'tin-nhan' },
  classNames: ['bình thường', 'lừa đảo'],
  goals: [
    'Nêu được các dấu hiệu hay gặp của tin nhắn lừa đảo: thúc giục, đòi chuyển tiền hay đóng phí, đòi mã OTP hay mật khẩu, đường link lạ, quà quá hời.',
    'Hiểu máy phân loại tin nhắn bằng cách đếm từ: từ hay gặp trong tin lừa đảo đẩy tin về nhóm lừa đảo.',
    'Đọc ma trận nhầm lẫn và cân nhắc lỗi nào nguy hiểm hơn: bỏ lọt tin lừa hay chặn nhầm tin thật.',
    'Thấy giới hạn của máy: kẻ lừa đảo đổi cách viết là máy có thể bị qua mặt, nên con người vẫn phải tự kiểm tra.',
  ],
  steps: [
    {
      title: 'Những tin nhắn quen mà lạ',
      body: [
        'Hầu như ai có điện thoại cũng từng nhận tin "chúc mừng bạn trúng thưởng", "tài khoản sắp bị khóa" hay "con đang cấp cứu, mẹ chuyển tiền gấp". Bài này dạy máy nhận ra những tin như vậy.',
        'Bấm "Tạo dự án mẫu cho bài này". Bộ dữ liệu có 80 tin nhắn do nhóm LUP Machine tự soạn: 40 tin lừa đảo và 40 tin bình thường từ trường, gia đình, bạn bè. Mọi tên, số tiền, đường link đều là giả.',
        'Ở bước 1 (Dữ liệu), mỗi nhóm đọc khoảng 10 tin của mỗi loại rồi ghi lại những dấu hiệu khiến em nghi một tin là lừa đảo.',
      ],
      predict: {
        question: 'Em đoán máy sẽ dựa vào những từ nào để nhận ra tin lừa đảo?',
        answer: 'Ghi lại 3 đến 5 từ. Ở phần "Tin nào lọt lưới?", ta sẽ so với danh sách "Từ đặc trưng nhất của mỗi nhóm" mà mô hình thật sự dùng.',
      },
      record: [
        {
          kind: 'lines',
          title: 'Các dấu hiệu lừa đảo nhóm em nhận ra',
          lines: 3,
          answer:
            'Thúc giục ("gấp", "ngay", "chỉ còn mười phút"); đòi chuyển tiền hoặc đóng phí trước; đòi mã OTP, mật khẩu, số thẻ, ảnh căn cước; đường link lạ hoặc bắt cài ứng dụng; quà, tiền lãi quá hời; tự xưng công an, ngân hàng, người thân vừa đổi số.',
        },
      ],
    },
    {
      title: 'Máy đọc tin nhắn như thế nào?',
      body: [
        'Ở bước 3 (Biểu diễn), chọn một tin trong "Kính hiển vi". Máy tách tin thành từng âm tiết rồi đếm: mỗi tin trở thành một dãy số dài, mỗi ô ứng với một từ trong bộ từ vựng.',
        'Xem bảng "Âm tiết hay gặp nhất trong mỗi nhóm". Có từ nào hay gặp ở cả hai nhóm không? Những từ đó có giúp máy phân biệt không?',
      ],
      predict: {
        question: 'Máy có hiểu nghĩa của tin nhắn không?',
        answer:
          'Không. Máy chỉ biết mỗi từ xuất hiện bao nhiêu lần, không biết thứ tự hay ý nghĩa. "Mẹ chuyển tiền cho con" và "con chuyển tiền cho mẹ" là cùng một dãy số với máy.',
      },
    },
    {
      title: 'Huấn luyện và chấm điểm',
      body: [
        'Ở bước 4 (Huấn luyện), giữ cài đặt mặc định (Naive Bayes) và huấn luyện. Bước 2 đã để riêng 16 tin làm tập Kiểm tra: máy không được học những tin này.',
        'Ở bước 5 (Đánh giá), ghi điểm Kiểm tra và chép ma trận nhầm lẫn. Mỗi tin Kiểm tra bằng 6,25 điểm phần trăm.',
      ],
      predict: {
        question: 'Máy sẽ đoán đúng bao nhiêu trong 16 tin Kiểm tra?',
        answer: 'Khoảng 14/16 tin (87,5%). Khá tốt khi chỉ học từ 64 tin, nhưng vẫn có một tin lừa lọt lưới và một tin thật bị báo nhầm.',
      },
      record: [
        {
          kind: 'confusion',
          title: 'Chép ma trận nhầm lẫn trên tập Kiểm tra (số tin)',
          // hàng = nhóm thật (bình thường, lừa đảo), cột = nhóm máy đoán
          answers: [
            [7, 1],
            [1, 7],
          ],
        },
        {
          kind: 'fields',
          title: 'Kết quả',
          fields: ['Điểm Kiểm tra:', 'Số tin lừa đảo máy cho là bình thường:', 'Số tin bình thường máy báo là lừa đảo:'],
          answers: ['87,5%', '1', '1'],
        },
      ],
    },
    {
      title: 'Tin nào lọt lưới? Lỗi nào nguy hiểm hơn?',
      body: [
        'Mở danh sách "Câu Kiểm tra bị đoán sai". Đọc kỹ từng tin và thử giải thích vì sao máy nhầm.',
        'Xem "Từ đặc trưng nhất của mỗi nhóm" rồi so với dự đoán của em ở đầu bài.',
        'Thảo luận: bỏ lọt một tin lừa đảo và chặn nhầm một tin thật, lỗi nào gây hại nhiều hơn? Nếu điện thoại tự chặn nhầm tin của nhà trường, người dùng mất gì?',
      ],
      predict: {
        question: 'Tin lừa đảo nào lọt lưới, và vì sao máy nhầm?',
        answer: `Tin "${SCAM_SMS_PROBES.missedScam}" bị cho là bình thường: các từ "cô", "phụ huynh", "học" hay gặp trong tin thật từ trường nên kéo tin về nhóm bình thường. Kẻ lừa đảo cũng biết mượn giọng người quen. Ngược lại, tin "${SCAM_SMS_PROBES.falseAlarm}" bị báo nhầm: các từ "ngày", "là", "sau" hay gặp trong tin lừa ("mỗi ngày", "sau một tuần"), còn "uống", "thuốc", "ho" máy chưa gặp bao giờ nên bỏ qua.`,
      },
      record: [
        {
          kind: 'lines',
          title: 'Lỗi nào nguy hiểm hơn? Vì sao?',
          lines: 3,
          answer:
            'Thường là bỏ lọt tin lừa: người nhận có thể mất tiền, mất tài khoản. Chặn nhầm tin thật cũng có hại (lỡ thông báo của trường, của gia đình) nhưng thường sửa được. Vì vậy bộ lọc thật hay để tin nghi ngờ vào mục riêng kèm cảnh báo, thay vì xóa hẳn.',
        },
      ],
    },
    {
      title: 'Thử qua mặt máy',
      body: [
        'Ở bước 6 (Sử dụng), mỗi nhóm viết một tin lừa đảo mới mà em nghĩ máy sẽ không nhận ra, rồi gõ thử. Mở "Vì sao máy đoán như vậy?" để xem từ nào kéo tin về nhóm bình thường.',
        `Thử cả tin này: "${SCAM_SMS_PROBES.sneaky}"`,
        'Đổi lượt: các nhóm thử tin của nhau. Nhóm nào qua mặt được máy? Nếu được thêm tin vào bộ dữ liệu, em sẽ thêm những tin nào để máy giỏi hơn?',
      ],
      predict: {
        question: 'Máy có nhận ra tin "Con ơi mẹ đây…" là lừa đảo không?',
        answer:
          'Không: máy cho là bình thường (khoảng 82%), vì từ "con" và "mẹ" hay gặp trong tin nhắn gia đình. Đây là kiểu lừa xin mã OTP: người lạ nhận là người thân rồi xin "dãy số vừa gửi về máy". Muốn máy bắt được, phải thêm những tin như vậy vào nhóm lừa đảo rồi huấn luyện lại.',
      },
      record: [
        {
          kind: 'table',
          title: 'Tin nhóm em viết để thử máy',
          columns: ['Tin', 'Máy đoán', 'Độ tin cậy (%)'],
          rows: ['Tin 1', 'Tin 2', 'Tin 3'],
        },
      ],
    },
    {
      title: 'Mang về nhà: quy tắc an toàn',
      body: [
        'Máy giúp lọc bớt tin lừa nhưng không bắt được hết. Mỗi nhóm viết 5 quy tắc ngắn để nhắc ông bà, bố mẹ, em nhỏ trong nhà.',
        'Gợi ý: không bấm link lạ; không bao giờ đưa mã OTP, mật khẩu cho ai, kể cả người tự xưng ngân hàng hay công an; người thân nhắn xin tiền thì gọi lại số quen để hỏi; quà quá hời thường là bẫy; nghi ngờ thì hỏi người lớn.',
      ],
      record: [
        {
          kind: 'lines',
          title: 'Năm quy tắc an toàn của nhóm em',
          lines: 5,
          answer:
            'Ví dụ: 1) Không bấm link trong tin nhắn lạ. 2) Không đưa mã OTP, mật khẩu cho bất kỳ ai. 3) Người thân xin tiền gấp: gọi lại số quen để hỏi. 4) Trúng thưởng mà phải đóng phí trước là lừa. 5) Nghi ngờ thì hỏi bố mẹ, thầy cô trước khi làm gì.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Dấu hiệu nào cho thấy một tin nhắn rất có thể là lừa đảo?',
      options: ['Tin nhắn có dấu chấm câu', 'Tin nhắn đòi mã OTP hoặc bắt chuyển tiền gấp', 'Tin nhắn gửi vào buổi tối'],
      correct: 1,
      explanation: 'Ngân hàng, nhà trường hay người thân thật không bao giờ xin mã OTP. Thúc giục chuyển tiền gấp là cách kẻ lừa đảo khiến người nhận không kịp suy nghĩ.',
    },
    {
      question: 'Máy trong bài này dựa vào đâu để đoán một tin là lừa đảo?',
      options: ['Máy hiểu ý nghĩa của cả câu', 'Máy đếm các từ: từ hay gặp trong tin lừa đảo đẩy tin về nhóm lừa đảo', 'Máy gọi điện hỏi người gửi'],
      correct: 1,
      explanation: 'Mô hình chỉ đếm từ và so với những tin đã học. Vì thế tin lừa dùng toàn từ "hiền" như "con", "mẹ", "cô giáo" có thể qua mặt được máy.',
    },
    {
      question: 'Một tin lừa đảo mượn lời cô giáo chủ nhiệm bị máy cho là bình thường. Cách nào giúp máy giỏi hơn nhiều nhất?',
      options: ['Huấn luyện lại thật nhiều lần trên đúng 64 tin cũ', 'Thêm nhiều tin lừa mượn giọng người quen vào nhóm lừa đảo', 'Xóa hết tin nhắn từ trường khỏi bộ dữ liệu'],
      correct: 1,
      explanation: 'Máy chỉ nhận ra kiểu lừa nó đã được học. Thêm ví dụ đa dạng cho đúng kiểu lừa bị bỏ lọt mới giúp được.',
    },
    {
      question: 'Có bộ lọc tin nhắn bằng AI rồi, em có cần tự cảnh giác nữa không?',
      options: ['Không, máy đã lọc hết', 'Có, vì máy vẫn có thể bỏ lọt tin lừa kiểu mới', 'Chỉ cần cảnh giác với tin nhắn tiếng Anh'],
      correct: 1,
      explanation: 'Kẻ lừa đảo liên tục đổi cách viết. AI giúp lọc bớt, còn quyết định bấm link, chuyển tiền hay đưa mã vẫn là của con người.',
    },
  ],
  wrapUp:
    'Máy nhận ra tin lừa đảo bằng cách đếm những từ hay gặp trong tin lừa đã học. Cách này bắt được phần lớn tin, nhưng tin lừa đổi giọng, mượn lời người quen vẫn có thể lọt qua. Nhớ các dấu hiệu, không đưa mã OTP cho ai, và gọi lại số quen trước khi chuyển tiền.',
  teacherNotes: [
    'Đã kiểm chứng với cài đặt mặc định (chia 20% Kiểm tra, âm tiết đơn, Naive Bayes): điểm Huấn luyện 100%, điểm Kiểm tra 87,5% (14/16 tin). Kết quả tính trên trình duyệt là phép tính tất định nên mọi máy đều ra cùng số; số liệu mẫu được kiểm thử tự động đối chiếu với mô hình thật.',
    'Hai tin bị đoán sai là tin lừa mượn lời cô giáo chủ nhiệm (bị cho là bình thường) và tin dặn uống thuốc (bị báo là lừa đảo). Hồi quy logistic cũng cho đúng kết quả này.',
    'Bộ 80 tin do nhóm LUP Machine tự soạn, hư cấu hoàn toàn: không có tên ngân hàng, nhà mạng hay người thật; link dùng tên miền .invalid. Không yêu cầu học sinh mang tin nhắn lừa đảo thật trên điện thoại gia đình vào lớp; nếu các em muốn góp tin, hãy xóa số điện thoại, tên người, số tài khoản trước.',
    'Bước "Thử qua mặt máy" có thể tổ chức thành trò chơi: nhóm A viết tin, nhóm B đoán trước máy sẽ nói gì, rồi cùng gõ thử.',
    'Có thể nối với trang Đạo đức AI (Phòng kiểm chứng, Thật hay AI tạo?) để nói thêm về ảnh giả và câu trả lời bịa của chatbot.',
  ],
};
