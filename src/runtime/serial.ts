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

export interface SerialPanel {
  /** Gọi sau MỖI lần dự đoán: chỉ gửi khi kết quả khác lần gửi trước và đã giữ nguyên đủ lâu. */
  send(prediction: { readonly slug?: string; readonly value?: number }): void;
}

export interface SerialPanelOptions {
  readonly stableMs?: number;
  readonly bootMs?: number;
}

const CONNECT_LABEL = 'Kết nối mạch (Serial)';

/**
 * Dựng nút "Kết nối mạch" và dòng trạng thái trong `container` (chỉ dùng textContent).
 * Trình duyệt không có Web Serial: chỉ hiện lời nhắc.
 */
export function serialPanel(container: HTMLElement, options: SerialPanelOptions = {}): SerialPanel {
  const stableMs = options.stableMs ?? STABLE_MS;
  const bootMs = options.bootMs ?? BOARD_BOOT_MS;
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
  button.textContent = CONNECT_LABEL;
  status.textContent = 'Cắm mạch vào cổng USB rồi bấm nút: mỗi lần kết quả đổi, trang gửi một dòng tên lớp không dấu (115200 baud).';
  container.replaceChildren(button, status);

  let link: SerialLink | null = null;
  /** Kết quả mới nhất trang muốn gửi, và kết quả mạch đã nhận. */
  let latest: string | null = null;
  let sent: string | null = null;
  let readyAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const drop = (message: string) => {
    clearTimeout(timer);
    const old = link;
    link = null;
    button.textContent = CONNECT_LABEL;
    status.textContent = message;
    void old?.close();
  };
  const fail = (error: unknown) => drop(`Mất kết nối với mạch: ${error instanceof Error ? error.message : String(error)}`);

  const flush = () => {
    if (!link || latest === null || latest === sent) return;
    if (!link.connected) {
      fail(new Error('mạch đã bị rút ra'));
      return;
    }
    sent = latest;
    status.textContent = `Đã gửi: ${latest}`;
    link.send(latest).catch(fail);
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(stableMs, readyAt - Date.now()));
  };

  button.addEventListener('click', () => {
    if (link) {
      drop('Đã ngắt kết nối với mạch.');
      return;
    }
    button.disabled = true;
    connectSerial()
      .then((opened) => {
        link = opened;
        sent = null;
        readyAt = Date.now() + bootMs;
        button.textContent = 'Ngắt kết nối mạch';
        status.textContent = 'Đã kết nối. Chờ mạch khởi động rồi gửi kết quả…';
        schedule(); // gửi lại kết quả đang hiện khi mạch đã sẵn sàng
      })
      .catch((error: unknown) => {
        // Bấm "Hủy" trong hộp chọn cổng không phải lỗi.
        if (error instanceof Error && error.name === 'NotFoundError') return;
        status.textContent = `Không kết nối được với mạch: ${error instanceof Error ? error.message : String(error)}`;
      })
      .finally(() => {
        button.disabled = false;
      });
  });

  return {
    send(prediction) {
      const message = serialMessage(prediction);
      if (message === null) return;
      latest = message;
      if (link) schedule();
    },
  };
}
