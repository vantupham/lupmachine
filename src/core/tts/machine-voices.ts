/**
 * Các người đọc của giọng máy (mô hình Piper VPBank, 5 người đọc giọng Bắc).
 * `speakerId` là số thứ tự người đọc trong mô hình (đầu vào `sid`); tên riêng giữ nguyên ở mọi ngôn ngữ.
 */
export const MACHINE_VOICES = [
  { id: 'ngoc-lan', name: 'Ngọc Lan', gender: 'female', speakerId: 0 },
  { id: 'minh-anh', name: 'Minh Anh', gender: 'female', speakerId: 1 },
  { id: 'quang-huy', name: 'Quang Huy', gender: 'male', speakerId: 2 },
  { id: 'thu-ha', name: 'Thu Hà', gender: 'female', speakerId: 3 },
  { id: 'yen-nhi', name: 'Yến Nhi', gender: 'female', speakerId: 4 },
] as const;

export type MachineVoiceId = (typeof MACHINE_VOICES)[number]['id'];

export const DEFAULT_MACHINE_VOICE: MachineVoiceId = 'ngoc-lan';

const BY_ID: ReadonlyMap<string, (typeof MACHINE_VOICES)[number]> = new Map(MACHINE_VOICES.map((v) => [v.id, v]));

/** Dùng Map, không dùng object: chuỗi như "constructor" không được lọt qua (xem bảng âm vị). */
export function isMachineVoiceId(value: unknown): value is MachineVoiceId {
  return typeof value === 'string' && BY_ID.has(value);
}

export function speakerIdOf(id: MachineVoiceId): number {
  const voice = BY_ID.get(id);
  if (!voice) throw new Error(`Không có giọng máy "${id}"`);
  return voice.speakerId;
}

/** Người hỏi mặc định trong hỏi–đáp: khác giới với người đọc cho dễ phân biệt hai giọng. */
export function defaultAskerFor(narrator: MachineVoiceId): MachineVoiceId {
  return BY_ID.get(narrator)?.gender === 'male' ? 'ngoc-lan' : 'quang-huy';
}

/** Người hỏi thật sự dùng: người đã chọn, trừ khi trùng người đọc thì lấy người hỏi mặc định. */
export function askerVoiceFor(chosen: MachineVoiceId, narrator: MachineVoiceId): MachineVoiceId {
  return chosen === narrator ? defaultAskerFor(narrator) : chosen;
}
