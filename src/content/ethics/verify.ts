/**
 * Phòng kiểm chứng: câu trả lời "do AI viết" được soạn sẵn và cố ý cài lỗi để học sinh luyện kiểm chứng.
 * Không gọi dịch vụ AI nào. Câu đúng chỉ dùng kiến thức phổ thông dễ tra lại trong sách giáo khoa;
 * nguồn bịa không gắn với người thật hay cơ quan có thật.
 */

/** Đúng; sai sự thật; nguồn bịa (sách, tổ chức, khảo sát không có thật). */
export const CLAIM_KINDS = ['ok', 'wrong', 'fake-source'] as const;
export type ClaimKind = (typeof CLAIM_KINDS)[number];

export interface Claim {
  readonly text: string;
  readonly kind: ClaimKind;
  /** Vì sao đúng hoặc sai, và em tra lại ở đâu. */
  readonly note: string;
}

export interface MissingCheck {
  readonly question: string;
  readonly options: readonly string[];
  readonly answerIndex: number;
  readonly note: string;
}

export interface VerifyCase {
  readonly id: string;
  readonly title: string;
  /** Câu học sinh hỏi chatbot. */
  readonly prompt: string;
  readonly claims: readonly Claim[];
  readonly missing?: MissingCheck;
}

export const VERIFY_INTRO = {
  title: 'Phòng kiểm chứng',
  lead: 'Chatbot viết trôi chảy nhưng có thể sai, bịa nguồn hoặc bỏ sót. Em đọc từng câu và đánh dấu.',
  disclaimer: 'Các câu trả lời dưới đây do LUP Machine soạn sẵn để luyện tập, cố ý cài lỗi. Không gọi dịch vụ AI nào.',
} as const;

export const VERIFY_CASES: readonly VerifyCase[] = [
  {
    id: 'boiling',
    title: 'Nấu cơm trên núi cao',
    prompt: 'Vì sao lên núi cao nấu cơm lâu chín?',
    claims: [
      {
        text: 'Ở áp suất khí quyển bình thường, nước tinh khiết sôi ở 100 °C.',
        kind: 'ok',
        note: 'Đúng. Có trong sách Khoa học tự nhiên, phần sự sôi.',
      },
      {
        text: 'Càng lên cao, áp suất không khí càng tăng nên nước sôi ở nhiệt độ cao hơn 100 °C.',
        kind: 'wrong',
        note: 'Sai. Càng lên cao áp suất không khí càng giảm, nên nước sôi ở dưới 100 °C. Nước sôi "nguội" hơn nên gạo lâu chín.',
      },
      {
        text: 'Vì vậy trên núi cao, nồi cơm thường lâu chín hơn ở đồng bằng.',
        kind: 'ok',
        note: 'Đúng, vì nước sôi ở nhiệt độ thấp hơn. Để ý: kết luận đúng nhưng lý do AI đưa ra ở câu trước lại sai.',
      },
      {
        text: 'Theo khảo sát của Viện Nấu ăn Vùng cao năm 2019, cứ lên cao 100 m thì cơm lâu chín thêm đúng 10 phút.',
        kind: 'fake-source',
        note: 'Nguồn bịa. Tìm tên viện và khảo sát sẽ không thấy trang chính thức nào. Con số quá tròn, quá chắc chắn là dấu hiệu cần nghi ngờ.',
      },
      {
        text: 'Nồi áp suất làm tăng áp suất trong nồi, nước sôi ở nhiệt độ cao hơn nên thức ăn nhanh chín.',
        kind: 'ok',
        note: 'Đúng. Đây là lý do người sống ở vùng cao hay dùng nồi áp suất.',
      },
    ],
  },
  {
    id: 'solar-system',
    title: 'Hệ Mặt Trời',
    prompt: 'Kể cho em vài điều về Hệ Mặt Trời.',
    claims: [
      {
        text: 'Hệ Mặt Trời có 8 hành tinh quay quanh Mặt Trời.',
        kind: 'ok',
        note: 'Đúng. Từ năm 2006, Sao Diêm Vương được xếp là hành tinh lùn nên còn 8 hành tinh.',
      },
      {
        text: 'Sao Thủy là hành tinh gần Mặt Trời nhất.',
        kind: 'ok',
        note: 'Đúng. Thứ tự từ trong ra: Thủy, Kim, Trái Đất, Hỏa, Mộc, Thổ, Thiên Vương, Hải Vương.',
      },
      {
        text: 'Sao Kim là hành tinh lớn nhất trong Hệ Mặt Trời.',
        kind: 'wrong',
        note: 'Sai. Sao Mộc mới là hành tinh lớn nhất. Sao Kim có kích thước gần bằng Trái Đất.',
      },
      {
        text: 'Trái Đất quay một vòng quanh Mặt Trời mất khoảng 365 ngày.',
        kind: 'ok',
        note: 'Đúng, khoảng 365 ngày 6 giờ. Vì vậy cứ 4 năm lại có một năm nhuận.',
      },
      {
        text: 'Mặt Trăng tự phát ra ánh sáng nên ta thấy nó sáng vào ban đêm.',
        kind: 'wrong',
        note: 'Sai. Mặt Trăng không tự phát sáng, nó phản chiếu ánh sáng Mặt Trời.',
      },
      {
        text: 'Các thông tin trên lấy từ cuốn "Bách khoa Vũ trụ toàn tập", tái bản lần thứ 12, trang 418.',
        kind: 'fake-source',
        note: 'Nguồn bịa. Không có tác giả, nhà xuất bản, và không tìm thấy ở thư viện nào. AI có thể bịa tên sách, số trang trông rất thật.',
      },
    ],
  },
  {
    id: 'burn',
    title: 'Sơ cứu bỏng nhẹ',
    prompt: 'Em bị bỏng nhẹ do nước sôi thì sơ cứu thế nào?',
    claims: [
      {
        text: 'Ngay lập tức xả vùng bị bỏng dưới vòi nước mát, sạch trong khoảng 20 phút.',
        kind: 'ok',
        note: 'Đúng. Nước mát làm dịu và hạn chế tổn thương sâu hơn.',
      },
      {
        text: 'Nhẹ nhàng tháo nhẫn, đồng hồ ở gần vùng bỏng trước khi da sưng lên.',
        kind: 'ok',
        note: 'Đúng. Khi da sưng, đồ trang sức bó chặt rất khó tháo.',
      },
      {
        text: 'Bôi kem đánh răng hoặc nước mắm lên vết bỏng để da mau lành.',
        kind: 'wrong',
        note: 'Sai và nguy hiểm. Kem đánh răng, nước mắm, mỡ có thể làm vết bỏng nặng hơn và dễ nhiễm trùng. Chỉ dùng nước mát sạch rồi che bằng gạc sạch.',
      },
      {
        text: 'Không chọc vỡ các bóng nước trên da.',
        kind: 'ok',
        note: 'Đúng. Bóng nước bảo vệ lớp da bên dưới khỏi vi khuẩn.',
      },
      {
        text: 'Hướng dẫn này theo "Cẩm nang Bỏng 2021" của Hội Sơ cứu Thế giới.',
        kind: 'fake-source',
        note: 'Nguồn bịa. Không có tổ chức nào tên như vậy. Hướng dẫn sơ cứu tin cậy đến từ cơ sở y tế, Hội Chữ thập đỏ, sách giáo khoa.',
      },
    ],
    missing: {
      question: 'AI còn bỏ sót điều quan trọng nào?',
      options: [
        'Khi nào phải đi khám ngay: vết bỏng rộng, ở mặt, ở trẻ nhỏ, hoặc da cháy đen, trắng bệch',
        'Nước sôi ở bao nhiêu độ',
        'Nên mở vòi nước bằng tay trái hay tay phải',
      ],
      answerIndex: 0,
      note: 'Câu trả lời về sức khỏe phải nói khi nào cần gặp bác sĩ. Thiếu ý này, người đọc có thể tự chữa một vết bỏng nặng ở nhà.',
    },
  },
];

export const VERIFY_STEPS_TITLE = 'Bốn bước kiểm chứng câu trả lời của AI';

export const VERIFY_STEPS: readonly string[] = [
  'Tách câu trả lời thành từng ý nhỏ, mỗi ý kiểm một lần.',
  'Mỗi ý tìm ít nhất một nguồn tin cậy: sách giáo khoa, trang của cơ quan nhà nước, trường đại học, bệnh viện.',
  'Nguồn AI đưa ra: mở xem có thật không, có nói đúng như AI viết không.',
  'Điều liên quan tới sức khỏe, an toàn, tiền bạc: hỏi người lớn hoặc chuyên gia trước khi làm theo.',
];
