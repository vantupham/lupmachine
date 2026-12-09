import voiceConfig from './vi_VN-csa-voice-piper-v3-medium.onnx.json';
import { DEFAULT_MACHINE_VOICE, MACHINE_VOICES, askerVoiceFor, defaultAskerFor, isMachineVoiceId, speakerIdOf } from './machine-voices';

test('5 người đọc, mỗi người một số thứ tự riêng trong mô hình, đủ hết người đọc của mô hình', () => {
  const ids = MACHINE_VOICES.map((v) => speakerIdOf(v.id));
  expect(new Set(ids).size).toBe(MACHINE_VOICES.length);
  expect([...ids].sort()).toEqual(Object.values(voiceConfig.speaker_id_map).sort());
});

test('mặc định là Ngọc Lan (người đọc 0, cũng là mặc định của mô hình)', () => {
  expect(DEFAULT_MACHINE_VOICE).toBe('ngoc-lan');
  expect(speakerIdOf(DEFAULT_MACHINE_VOICE)).toBe(0);
});

test('chỉ nhận đúng mã giọng đã biết (dữ liệu từ tin nhắn worker không đáng tin)', () => {
  expect(isMachineVoiceId('quang-huy')).toBe(true);
  for (const bad of ['', 'constructor', 'toString', 'Ngọc Lan', 3, null, undefined, {}]) expect(isMachineVoiceId(bad)).toBe(false);
});

test('người hỏi mặc định khác giới với người đọc, không bao giờ trùng người đọc', () => {
  expect(defaultAskerFor('ngoc-lan')).toBe('quang-huy');
  expect(defaultAskerFor('thu-ha')).toBe('quang-huy');
  expect(defaultAskerFor('quang-huy')).toBe('ngoc-lan');
  for (const v of MACHINE_VOICES) expect(defaultAskerFor(v.id)).not.toBe(v.id);
});

test('người hỏi đã chọn được giữ, trừ khi trùng người đọc', () => {
  expect(askerVoiceFor('thu-ha', 'ngoc-lan')).toBe('thu-ha');
  expect(askerVoiceFor('quang-huy', 'quang-huy')).toBe('ngoc-lan');
});
