import type { Lesson } from './types';

/** Tên cột dùng trong bài; kiểm thử dùng chung để chạy lại đúng các thí nghiệm. */
export const WEATHER_COLUMNS = {
  target: 'Ngày mai có mưa?',
  rainToday: 'Lượng mưa hôm nay (mm)',
  humidity: 'Độ ẩm trung bình (%)',
  cloud: 'Mây che phủ (%)',
} as const;

/** Bảng "cây càng sâu": độ sâu tối đa → [điểm Huấn luyện, điểm Kiểm tra]. */
export const WEATHER_DEPTHS = ['3', '5', '8'] as const;

export const lessonWeather: Lesson = {
  id: 'ngay-mai-co-mua',
  minutes: 45,
  title: 'Ngày mai có mưa không?',
  summary:
    'Dùng số liệu thời tiết thật của Hà Nội, Đà Nẵng và TP.HCM để dạy máy đoán ngày mai có mưa. Máy có giỏi hơn kinh nghiệm "hôm nay mưa thì mai mưa" không, cột nào quan trọng nhất, và vì sao cây quyết định càng sâu chưa chắc càng giỏi?',
  track: 'words-tables',
  start: { kind: 'tabular', sample: 'thoi-tiet' },
  classNames: ['có', 'không'],
  goals: [
    'Đọc một bảng dữ liệu thật: mỗi dòng là một ngày, mỗi cột là một số đo thời tiết.',
    'So sánh mô hình với một quy tắc đơn giản để biết máy giỏi hơn thật bao nhiêu.',
    'Đọc cây quyết định và độ quan trọng của từng cột để biết máy dựa vào đâu.',
    'Nhận ra quá khớp: cây quá sâu học thuộc tập Huấn luyện nhưng đoán kém hơn với ngày mới.',
  ],
  steps: [
    {
      title: 'Ông bà đoán mưa thế nào?',
      body: [
        'Ông bà ta có nhiều kinh nghiệm đoán mưa: "chuồn chuồn bay thấp thì mưa", trời oi nồm, mây đen kéo đến. Hôm nay ta thử dạy máy đoán mưa bằng số liệu.',
        'Bấm "Tạo dự án mẫu cho bài này". Bảng có 1098 dòng: mỗi dòng là một ngày năm 2024 ở Hà Nội, Đà Nẵng hoặc TP.HCM, với nhiệt độ, độ ẩm, áp suất, gió, mây và lượng mưa hôm đó. Cột cuối "Ngày mai có mưa?" ghi "có" nếu ngày hôm sau mưa từ 1 mm trở lên.',
        'Số liệu do Open-Meteo cung cấp (giấy phép CC BY 4.0), tính lại từ dữ liệu khí tượng toàn cầu, nên có thể lệch đôi chút so với trạm đo ở thành phố em.',
      ],
      predict: {
        question: 'Theo em, cột nào giúp đoán mưa ngày mai tốt nhất?',
        answer: 'Ghi lại dự đoán. Ở bước tiếp theo ta sẽ xem máy tự chọn cột nào để hỏi đầu tiên.',
      },
    },
    {
      title: 'Huấn luyện cây quyết định',
      body: [
        'Ở bước 4 (Huấn luyện), giữ mô hình mặc định là Cây quyết định với độ sâu tối đa 3, rồi huấn luyện. Máy học từ 878 ngày; 220 ngày còn lại để Kiểm tra, mỗi ngày bằng khoảng 0,45 điểm phần trăm.',
        'Ở bước 5 (Đánh giá), ghi điểm Kiểm tra, chép ma trận nhầm lẫn và xem cây: câu hỏi đầu tiên của cây là về cột nào?',
        'Xem bảng "Độ quan trọng của từng cột". Có khớp với dự đoán của em không?',
      ],
      predict: {
        question: 'Máy hỏi gì đầu tiên?',
        answer:
          'Máy hỏi về "Lượng mưa hôm nay": hôm nay gần như không mưa thì phần lớn ngày mai cũng không mưa. Cột này chiếm khoảng 80% độ quan trọng; cột quan trọng thứ hai là độ ẩm.',
      },
      record: [
        {
          kind: 'confusion',
          title: 'Chép ma trận nhầm lẫn trên tập Kiểm tra (số ngày)',
          // hàng = thật (có mưa, không mưa), cột = máy đoán
          answers: [
            [96, 19],
            [17, 88],
          ],
        },
        {
          kind: 'fields',
          title: 'Kết quả',
          fields: ['Điểm Kiểm tra:', 'Cột máy hỏi đầu tiên:'],
          answers: ['83,6%', 'Lượng mưa hôm nay (mm)'],
        },
      ],
    },
    {
      title: 'Máy có giỏi hơn một quy tắc đơn giản?',
      body: [
        'Ở bước 2, trong "Các cột máy được dùng", bỏ chọn mọi cột, chỉ giữ "Lượng mưa hôm nay (mm)". Huấn luyện lại. Lúc này máy gần như chỉ học được một quy tắc: hôm nay mưa thì mai mưa.',
        'So sánh điểm Kiểm tra với lúc dùng đủ các cột.',
        'Rồi làm ngược lại: dùng mọi cột trừ "Lượng mưa hôm nay (mm)". Điểm còn bao nhiêu? Cột nào trở thành quan trọng nhất?',
      ],
      predict: {
        question: 'Chỉ dùng lượng mưa hôm nay thì điểm Kiểm tra là bao nhiêu?',
        answer:
          'Khoảng 82,3%, chỉ kém mô hình đủ cột khoảng 1,4 điểm (3 ngày trên 220). Phần lớn "tài đoán mưa" của máy đến từ một quy tắc rất đơn giản. Khi bỏ cột lượng mưa, điểm giảm còn khoảng 74,5% và máy chuyển sang dựa vào độ ẩm và mây, giống kinh nghiệm "trời oi, nhiều mây thì sắp mưa".',
      },
      record: [
        {
          kind: 'table',
          title: 'Thử với các nhóm cột khác nhau',
          columns: ['Các cột máy được dùng', 'Điểm Kiểm tra (%)'],
          rows: ['Tất cả các cột', 'Chỉ lượng mưa hôm nay', 'Tất cả trừ lượng mưa hôm nay'],
          answers: [['83,6'], ['82,3'], ['74,5']],
        },
      ],
    },
    {
      title: 'Cây càng sâu càng giỏi?',
      body: [
        'Chọn lại tất cả các cột. Ở bước 4, đổi "Độ sâu tối đa" lần lượt sang 3, 5 và 8, mỗi lần huấn luyện lại và ghi cả hai điểm.',
      ],
      predict: {
        question: 'Cây sâu 8 tầng sẽ đạt điểm Kiểm tra cao hơn hay thấp hơn cây 5 tầng?',
        answer:
          'Thấp hơn. Cây 8 tầng đúng tới 94% trên tập Huấn luyện nhưng chỉ khoảng 78% trên tập Kiểm tra: nó học thuộc cả những ngày "lạ" chỉ xảy ra một lần. Cây 5 tầng cân bằng hơn (khoảng 85%).',
      },
      record: [
        {
          kind: 'table',
          title: 'Độ sâu tối đa và điểm số',
          columns: ['Độ sâu tối đa', 'Điểm Huấn luyện (%)', 'Điểm Kiểm tra (%)'],
          rows: [...WEATHER_DEPTHS],
          answers: [
            ['82,5', '83,6'],
            ['86,9', '85'],
            ['94,2', '78,2'],
          ],
        },
      ],
    },
    {
      title: 'Dự báo của máy dùng vào việc gì?',
      body: [
        'Ở bước 6 (Sử dụng), nhập số liệu của một ngày (có thể lấy từ ứng dụng thời tiết trên điện thoại) và xem máy đoán.',
        'Thảo luận: máy đoán "không mưa" nhưng trời mưa, và máy đoán "có mưa" nhưng trời nắng, lỗi nào phiền hơn với em khi đi học? Với người phơi lúa, phơi cà phê thì sao?',
        'Dự báo thời tiết thật dùng ảnh vệ tinh, ra-đa và mô hình vật lý của cả bầu khí quyển. Với bão, lũ, luôn theo dõi bản tin của cơ quan khí tượng, không dựa vào một mô hình tự làm.',
      ],
      record: [
        {
          kind: 'lines',
          title: 'Lỗi nào phiền hơn, với ai?',
          lines: 3,
          answer:
            'Học sinh đi học: đoán "không mưa" mà mưa thì bị ướt, phiền hơn. Người phơi nông sản: bỏ sót cơn mưa có thể làm hỏng cả mẻ lúa, cà phê. Người tổ chức sự kiện ngoài trời có thể nghĩ khác. Cùng một mô hình, lỗi nào nghiêm trọng hơn tùy người dùng.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Chỉ dùng "Lượng mưa hôm nay", máy đạt khoảng 82%; dùng đủ các cột được khoảng 84%. Điều đó cho thấy gì?',
      options: [
        'Các cột khác vô dụng hoàn toàn',
        'Phần lớn khả năng đoán đến từ một quy tắc đơn giản; các cột khác chỉ giúp thêm một chút',
        'Mô hình đủ cột bị lỗi',
      ],
      correct: 1,
      explanation: 'So với một cách làm đơn giản là cách trung thực để biết mô hình giỏi thật bao nhiêu. Một con số "84%" đứng riêng dễ làm ta tưởng máy giỏi hơn thực tế.',
    },
    {
      question: 'Cây sâu 8 tầng đúng 94% trên tập Huấn luyện nhưng 78% trên tập Kiểm tra. Đó là hiện tượng gì?',
      options: ['Quá khớp: học thuộc dữ liệu đã thấy', 'Dữ liệu bị sai', 'Mô hình quá đơn giản'],
      correct: 0,
      explanation: 'Cây càng sâu càng tạo được nhiều quy tắc nhỏ cho từng ngày đã học. Những quy tắc đó không đúng với ngày mới.',
    },
    {
      question: 'Khi bỏ cột lượng mưa hôm nay, máy dựa vào cột nào nhiều nhất?',
      options: ['Thành phố', 'Độ ẩm trung bình', 'Tháng'],
      correct: 1,
      explanation: 'Độ ẩm và mây che phủ trở thành quan trọng nhất, giống kinh nghiệm "trời oi ẩm, nhiều mây thì sắp mưa".',
    },
    {
      question: 'Có bão sắp vào, em nên dựa vào đâu?',
      options: ['Mô hình lớp em tự làm', 'Bản tin của cơ quan khí tượng', 'Đoán theo hôm nay có mưa không'],
      correct: 1,
      explanation: 'Mô hình trong bài chỉ học từ một năm số liệu của ba thành phố. Dự báo chính thức dùng nhiều nguồn đo hơn và được chuyên gia kiểm tra.',
    },
  ],
  wrapUp:
    'Máy học được đoán mưa từ số liệu, nhưng phần lớn đến từ một quy tắc đơn giản: hôm nay mưa thì mai dễ mưa. Muốn biết mô hình giỏi thật bao nhiêu, hãy so với một cách làm đơn giản, xem máy dựa vào cột nào, và cảnh giác với cây quá sâu học thuộc dữ liệu.',
  teacherNotes: [
    'Đã kiểm chứng với cài đặt mặc định (chia 20% Kiểm tra theo cách chia số 1, Cây quyết định độ sâu 3, tiêu chí Gini): điểm Kiểm tra 184/220 ngày. Studio hiển thị 83.6%; phiếu ghi kiểu Việt Nam 83,6%. Mọi số trong bài được kiểm thử tự động đối chiếu với mô hình thật.',
    'Bỏ cột "Thành phố" và "Tháng" không làm đổi kết quả của cây độ sâu 3, vì cây không dùng đến chúng. Có thể hỏi thêm học sinh: vì sao mùa mưa ở Đà Nẵng (khoảng tháng 9 đến 12) khác Hà Nội (khoảng tháng 5 đến 9) và TP.HCM (khoảng tháng 5 đến 10), mà cây vẫn không cần cột tháng?',
    'Dữ liệu: Open-Meteo Historical Weather API (Weather data by Open-Meteo.com, CC BY 4.0), tái phân tích ERA5 của Copernicus Climate Change Service. Đây là số liệu tính lại cho cả vùng, không phải số đo của một trạm cụ thể.',
    'Mở rộng: học sinh ghi số liệu thời tiết ở trường trong 2 đến 3 tuần (nhiệt kế, ẩm kế, quan sát mây) và tự làm bảng của lớp.',
  ],
};
