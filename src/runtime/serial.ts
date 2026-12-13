/**
 * Gửi kết quả của mô hình tới mạch (micro:bit, Yolo:Bit, Arduino…) qua cổng Serial của trình duyệt (Web Serial,
 * có trên Chrome / Edge máy tính, kể cả khi mở index.html bằng file://).
 *
 * Giao thức chung cho mọi mạch: mỗi lần kết quả ĐỔI (và giữ nguyên ít nhất 0,3 giây), gửi một dòng chữ không dấu
 * rồi xuống dòng, tốc độ 115200:
 *   "tay_trai\n"   (tên lớp không dấu — xem README của gói)
 *   "23.5\n"       (mô hình dự đoán số)
 */

export const SERIAL_BAUD_RATE = 115_200;
/** Kết quả phải giữ nguyên chừng này mới gửi: camera đổi kết quả liên tục không làm "ngập" mạch. */
export const STABLE_MS = 300;
/** Nhiều mạch (Arduino Uno, ESP32, Yolo:Bit) tự khởi động lại khi trang mở cổng: chờ rồi mới gửi. */
export const BOARD_BOOT_MS = 2000;
const ABORT_WAIT_MS = 500;

/** Phần Web Serial dùng tới (trình duyệt chưa có kiểu sẵn trong TypeScript). */
interface WebSerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly writable: WritableStream<Uint8Array> | null;
  addEventListener(type: 'disconnect', listener: () => void): void;
}
interface WebSerial {
  requestPort(): Promise<WebSerialPort>;
}

export interface SerialLink {
  /** Gửi một dòng (tự thêm "\n"); các lần gửi nối đuôi nhau theo thứ tự. */
  send(line: string): Promise<void>;
  /** Đóng cổng (bỏ dữ liệu chưa gửi kịp). Gọi nhiều lần cũng được. */
  close(): Promise<void>;
  readonly connected: boolean;
}

function webSerial(): WebSerial | null {
  const nav = typeof navigator === 'undefined' ? null : (navigator as Navigator & { serial?: WebSerial });
  return nav?.serial ?? null;
}

export function serialSupported(): boolean {
  return webSerial() !== null;
}

/** Hỏi người dùng chọn cổng (phải gọi khi bấm nút), mở ở 115200 baud. */
export async function connectSerial(options: { readonly baudRate?: number } = {}): Promise<SerialLink> {
  const serial = webSerial();
  if (!serial) throw new Error('Trình duyệt này không có Web Serial: hãy dùng Chrome hoặc Edge trên máy tính');
  const port = await serial.requestPort();
  await port.open({ baudRate: options.baudRate ?? SERIAL_BAUD_RATE });
  const writer = port.writable?.getWriter();
  if (!writer) {
    await port.close();
    throw new Error('Cổng Serial này không gửi được dữ liệu');
  }
  const encoder = new TextEncoder();
  let connected = true;
  let queue: Promise<void> = Promise.resolve();
  let shutdown: Promise<void> | null = null;

  // Một đường đóng duy nhất cho mọi trường hợp (bấm ngắt, rút cáp, lỗi ghi): hủy phần chưa gửi (mạch không đọc thì
  // write có thể treo mãi), nhả khóa rồi đóng cổng — để lần "Kết nối mạch" sau mở lại được đúng cổng đó.
  const close = (): Promise<void> => {
    shutdown ??= (async () => {
      connected = false;
      // abort chờ lần ghi đang dở; mạch không đọc thì lần ghi đó treo mãi → chỉ chờ tối đa ABORT_WAIT_MS.
      await Promise.race([writer.abort().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, ABORT_WAIT_MS))]);
      try {
        writer.releaseLock();
      } catch {
        // đã nhả khóa
      }
      await port.close().catch(() => undefined);
    })();
    return shutdown;
  };
  port.addEventListener('disconnect', () => void close());

  return {
    get connected() {
      return connected;
    },
    send(line) {
      if (!connected) return Promise.reject(new Error('Mạch đã ngắt kết nối'));
      const bytes = encoder.encode(`${line.replace(/[\r\n]/g, ' ')}\n`);
      queue = queue.catch(() => undefined).then(() => writer.write(bytes));
      queue.catch(() => void close());
      return queue;
    },
    close,
  };
}

/** Chữ gửi đi cho một kết quả: tên lớp không dấu, hoặc con số (làm tròn 2 chữ số sau dấu chấm). */
export function serialMessage(prediction: { readonly slug?: string; readonly value?: number }): string | null {
  if (typeof prediction.slug === 'string') return prediction.slug;
  if (typeof prediction.value === 'number' && Number.isFinite(prediction.value)) return String(Math.round(prediction.value * 100) / 100);
  return null;
}

type PredictionLike = { readonly slug?: string; readonly value?: number };

/** Trạng thái kết nối với mạch, để giao diện (trang trong gói hay trang LUP Machine) tự viết lời. */
export type SerialStatus =
  | { readonly state: 'idle' }
  | { readonly state: 'connecting' }
  /** Đã mở cổng, đang chờ mạch khởi động lại. */
  | { readonly state: 'waiting' }
  | { readonly state: 'sent'; readonly message: string }
  /** Không mở được cổng. */
  | { readonly state: 'failed'; readonly error: string }
  /** Đang chạy thì mất kết nối (rút cáp, lỗi ghi). */
  | { readonly state: 'lost'; readonly error: string }
  | { readonly state: 'closed' };

export interface SerialSender {
  /** Hỏi chọn cổng (phải gọi khi bấm nút). Bấm "Hủy" trong hộp chọn cổng: trở về 'idle', không báo lỗi. */
  connect(): Promise<void>;
  disconnect(): void;
  /** Gọi sau MỖI lần dự đoán: chỉ gửi khi kết quả khác lần gửi trước và đã giữ nguyên đủ lâu. */
  send(prediction: PredictionLike): void;
  readonly connected: boolean;
}

export interface SerialSenderOptions {
  readonly stableMs?: number;
  readonly bootMs?: number;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Phần chung của nút "Kết nối mạch" (không có giao diện): giữ cổng, chỉ gửi kết quả ĐÃ ĐỔI và giữ nguyên `stableMs`,
 * sau khi mở cổng chờ `bootMs` rồi gửi lại kết quả đang hiện.
 */
export function createSerialSender(onStatus: (status: SerialStatus) => void, options: SerialSenderOptions = {}): SerialSender {
  const stableMs = options.stableMs ?? STABLE_MS;
  const bootMs = options.bootMs ?? BOARD_BOOT_MS;
  let link: SerialLink | null = null;
  let connecting = false;
  /** Tăng mỗi lần ngắt: lần kết nối đang chờ (hộp chọn cổng còn mở) biết mình đã bị hủy. */
  let generation = 0;
  /** Kết quả mới nhất trang muốn gửi, và kết quả mạch đã nhận. */
  let latest: string | null = null;
  let sent: string | null = null;
  let readyAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const drop = (status: SerialStatus) => {
    clearTimeout(timer);
    const old = link;
    link = null;
    onStatus(status);
    void old?.close();
  };
  const fail = (error: unknown) => drop({ state: 'lost', error: messageOf(error) });

  const flush = () => {
    if (!link || latest === null || latest === sent) return;
    if (!link.connected) {
      fail(new Error('mạch đã bị rút ra'));
      return;
    }
    sent = latest;
    onStatus({ state: 'sent', message: latest });
    link.send(latest).catch(fail);
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(stableMs, readyAt - Date.now()));
  };

  return {
    get connected() {
      return link !== null;
    },
    async connect() {
      if (link || connecting) return;
      connecting = true;
      onStatus({ state: 'connecting' });
      const attempt = generation;
      try {
        const opened = await connectSerial();
        // Đã bấm ngắt / đóng trang trong lúc chọn cổng: đóng ngay cổng vừa mở, không giữ chiếm cổng.
        if (attempt !== generation) {
          void opened.close();
          return;
        }
        link = opened;
        sent = null;
        readyAt = Date.now() + bootMs;
        onStatus({ state: 'waiting' });
        schedule(); // gửi lại kết quả đang hiện khi mạch đã sẵn sàng
      } catch (error: unknown) {
        onStatus(error instanceof Error && error.name === 'NotFoundError' ? { state: 'idle' } : { state: 'failed', error: messageOf(error) });
      } finally {
        connecting = false;
      }
    },
    disconnect() {
      generation += 1;
      if (link) drop({ state: 'closed' });
    },
    send(prediction) {
      const message = serialMessage(prediction);
      if (message === null) return;
      latest = message;
      if (link) schedule();
    },
  };
}

export interface SerialPanel {
  send(prediction: PredictionLike): void;
}

const CONNECT_LABEL = 'Kết nối mạch (Serial)';

/** Lời trạng thái (tiếng Việt) của trang index.html trong gói. */
function statusText(status: SerialStatus): string {
  switch (status.state) {
    case 'idle':
      return 'Cắm mạch vào cổng USB rồi bấm nút: mỗi lần kết quả đổi, trang gửi một dòng tên lớp không dấu (115200 baud).';
    case 'connecting':
      return 'Chọn cổng của mạch trong hộp thoại của trình duyệt…';
    case 'waiting':
      return 'Đã kết nối. Chờ mạch khởi động rồi gửi kết quả…';
    case 'sent':
      return `Đã gửi: ${status.message}`;
    case 'failed':
      return `Không kết nối được với mạch: ${status.error}`;
    case 'lost':
      return `Mất kết nối với mạch: ${status.error}`;
    case 'closed':
      return 'Đã ngắt kết nối với mạch.';
  }
}

/**
 * Dựng nút "Kết nối mạch" và dòng trạng thái trong `container` (chỉ dùng textContent).
 * Trình duyệt không có Web Serial: chỉ hiện lời nhắc.
 */
export function serialPanel(container: HTMLElement, options: SerialSenderOptions = {}): SerialPanel {
  const status = document.createElement('p');
  status.className = 'muted';
  status.setAttribute('role', 'status');
  if (!serialSupported()) {
    status.textContent = 'Muốn gửi kết quả tới micro:bit, Yolo:Bit hay Arduino? Hãy mở trang này bằng Chrome hoặc Edge trên máy tính (trình duyệt này không có Web Serial).';
    container.replaceChildren(status);
    return { send: () => undefined };
  }
  const button = document.createElement('button');
  button.type = 'button';
  const sender = createSerialSender((s) => {
    status.textContent = statusText(s);
    button.disabled = s.state === 'connecting';
    button.textContent = s.state === 'waiting' || s.state === 'sent' ? 'Ngắt kết nối mạch' : CONNECT_LABEL;
  }, options);
  button.textContent = CONNECT_LABEL;
  status.textContent = statusText({ state: 'idle' });
  container.replaceChildren(button, status);
  button.addEventListener('click', () => {
    if (sender.connected) sender.disconnect();
    else void sender.connect();
  });
  return { send: (prediction) => sender.send(prediction) };
}
