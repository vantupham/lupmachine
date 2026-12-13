import { connectSerial, createSerialSender, serialMessage, serialPanel, serialSupported } from './serial';

/** Cổng Serial giả: ghi lại các dòng đã gửi, có thể giả lập rút cáp. */
function fakePort() {
  const lines: string[] = [];
  const decoder = new TextDecoder();
  let onDisconnect: (() => void) | null = null;
  const stream = () =>
    new WritableStream<Uint8Array>({
      write(chunk) {
        lines.push(decoder.decode(chunk));
      },
    });
  const port = {
    opened: null as number | null,
    closed: false,
    // Như cổng thật: mỗi lần mở có luồng ghi mới.
    open: vi.fn(async ({ baudRate }: { baudRate: number }) => {
      port.opened = baudRate;
      port.closed = false;
      port.writable = stream();
    }),
    close: vi.fn(async () => {
      port.closed = true;
    }),
    writable: stream(),
    addEventListener: (_type: 'disconnect', listener: () => void) => {
      onDisconnect = listener;
    },
  };
  return { port, lines, unplug: () => onDisconnect?.() };
}

function installSerial(requestPort: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'serial', { value: { requestPort }, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serial');
});

describe('Web Serial: gửi kết quả tới mạch', () => {
  test('mở cổng ở 115200 baud, mỗi lần gửi một dòng kết thúc bằng \\n, đúng thứ tự; đóng cổng khi ngắt', async () => {
    const { port, lines } = fakePort();
    installSerial(async () => port);
    const link = await connectSerial();
    expect(port.opened).toBe(115_200);
    await Promise.all([link.send('tay_trai'), link.send('tay_phai'), link.send('a\nb')]);
    expect(lines).toEqual(['tay_trai\n', 'tay_phai\n', 'a b\n']);
    await link.close();
    expect(port.closed).toBe(true);
    expect(link.connected).toBe(false);
  });

  test('trình duyệt không có Web Serial: báo rõ, bảng chỉ hiện lời nhắc', async () => {
    expect(serialSupported()).toBe(false);
    await expect(connectSerial()).rejects.toThrow('Chrome hoặc Edge');
    const box = document.createElement('div');
    serialPanel(box).send({ slug: 'x' });
    expect(box.querySelector('button')).toBeNull();
    expect(box.textContent).toContain('Chrome hoặc Edge');
  });

  test('chữ gửi đi: tên không dấu, hoặc con số làm tròn 2 chữ số', () => {
    expect(serialMessage({ slug: 'tay_trai' })).toBe('tay_trai');
    expect(serialMessage({ value: 23.456 })).toBe('23.46');
    expect(serialMessage({ value: Number.NaN })).toBeNull();
    expect(serialMessage({})).toBeNull();
  });

  test('kết quả đang hiện được gửi khi mạch khởi động xong; sau đó chỉ gửi khi kết quả đổi; bấm lần nữa thì ngắt', async () => {
    const { port, lines } = fakePort();
    installSerial(async () => port);
    const box = document.createElement('div');
    const panel = serialPanel(box, { stableMs: 0, bootMs: 60 });
    panel.send({ slug: 'truoc_khi_noi' });
    const button = box.querySelector('button')!;
    button.click();
    await vi.waitFor(() => expect(button.textContent).toBe('Ngắt kết nối mạch'));
    expect(lines).toEqual([]); // mạch đang khởi động lại
    await vi.waitFor(() => expect(lines).toEqual(['truoc_khi_noi\n']));
    for (const slug of ['a', 'a', 'b', 'b']) {
      panel.send({ slug });
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    await vi.waitFor(() => expect(lines).toEqual(['truoc_khi_noi\n', 'a\n', 'b\n']));
    expect(box.textContent).toContain('Đã gửi: b');
    button.click();
    expect(button.textContent).toBe('Kết nối mạch (Serial)');
    await vi.waitFor(() => expect(port.closed).toBe(true));
  });

  test('camera đổi kết quả liên tục: chỉ gửi kết quả cuối cùng đã giữ nguyên đủ lâu', async () => {
    const { port, lines } = fakePort();
    installSerial(async () => port);
    const box = document.createElement('div');
    const panel = serialPanel(box, { stableMs: 40, bootMs: 0 });
    box.querySelector('button')!.click();
    await vi.waitFor(() => expect(box.querySelector('button')!.textContent).toBe('Ngắt kết nối mạch'));
    for (const slug of ['a', 'b', 'a', 'b']) panel.send({ slug });
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(lines).toEqual(['b\n']);
  });

  test('bấm Hủy trong hộp chọn cổng không báo lỗi; rút cáp thì đóng cổng, báo mất kết nối và kết nối lại được', async () => {
    const { port, lines, unplug } = fakePort();
    const cancelled = Object.assign(new Error('No port selected'), { name: 'NotFoundError' });
    const requestPort = vi.fn().mockRejectedValueOnce(cancelled).mockResolvedValue(port);
    installSerial(requestPort);
    const box = document.createElement('div');
    const panel = serialPanel(box, { stableMs: 0, bootMs: 0 });
    const button = box.querySelector('button')!;
    const hint = box.textContent;
    button.click();
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(box.textContent).toBe(hint);
    button.click();
    await vi.waitFor(() => expect(button.textContent).toBe('Ngắt kết nối mạch'));
    unplug();
    await vi.waitFor(() => expect(port.closed).toBe(true));
    panel.send({ slug: 'a' });
    await vi.waitFor(() => expect(box.textContent).toContain('Mất kết nối với mạch'));
    expect(button.textContent).toBe('Kết nối mạch (Serial)');
    button.click();
    await vi.waitFor(() => expect(button.textContent).toBe('Ngắt kết nối mạch'));
    expect(port.open).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(lines).toEqual(['a\n']));
  });

  test('mạch không đọc (lần ghi treo): ngắt kết nối vẫn đóng được cổng, nút không bị khóa', async () => {
    let closed = false;
    const port = {
      open: async () => undefined,
      close: async () => {
        closed = true;
      },
      addEventListener: () => undefined,
      writable: new WritableStream<Uint8Array>({ write: () => new Promise<void>(() => undefined) }),
    };
    installSerial(async () => port);
    const link = await connectSerial();
    void link.send('a').catch(() => undefined);
    await link.close();
    expect(closed).toBe(true);
    expect(link.connected).toBe(false);
  });

  test('đóng trang (hay mở gói khác) khi hộp chọn cổng còn mở: cổng vừa chọn được đóng ngay, không bị chiếm', async () => {
    const { port } = fakePort();
    let choose: (value: unknown) => void = () => undefined;
    installSerial(() => new Promise((resolve) => (choose = resolve)));
    const statuses: string[] = [];
    const sender = createSerialSender((s) => statuses.push(s.state));
    const pending = sender.connect();
    sender.disconnect();
    choose(port);
    await pending;
    await vi.waitFor(() => expect(port.closed).toBe(true));
    expect(sender.connected).toBe(false);
    expect(statuses).toEqual(['connecting']);
  });
});
