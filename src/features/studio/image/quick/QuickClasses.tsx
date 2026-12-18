import { useTranslation } from 'react-i18next';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { ACCEPTED_IMAGE_TYPES } from '../image-file';
import { useObjectUrl } from '../useObjectUrl';
import { Camera, ImageUp, Plus, Trash2, X } from '@/ui/icons';
import { InlineClassName } from '@/features/studio/quick/InlineClassName';
import { PendingLine, PendingTiles, pendingCount, type PendingSamples } from '../pending-samples';

/** Số ảnh thu nhỏ hiện cho mỗi lớp (ảnh mới nhất), đủ để thấy vừa chụp được gì. */
const THUMBS_PER_CLASS = 4;

interface QuickClassesProps {
  readonly classes: readonly ClassRecord[];
  readonly samplesByClass: ReadonlyMap<string, readonly SampleRecord[]>;
  readonly onWebcam: (cls: ClassRecord) => void;
  readonly onUpload: (cls: ClassRecord, files: readonly File[]) => void;
  readonly onAddClass: () => void;
  readonly onRename: (cls: ClassRecord, name: string) => Promise<boolean>;
  /** Xóa lớp (người gọi hỏi lại trước khi xóa). */
  readonly onDeleteClass: (cls: ClassRecord, sampleCount: number) => void;
  readonly onDeleteSample: (sample: SampleRecord) => void;
  /** Việc thêm ảnh đang chạy nền (null: không có): hiện ở đúng lớp, khóa nút thêm ảnh của mọi lớp. */
  readonly pending: PendingSamples | null;
}

/** Cột 1: mỗi lớp một dòng gọn, chụp hoặc tải ảnh thẳng vào ngăn Huấn luyện. */
export function QuickClasses({ classes, samplesByClass, onWebcam, onUpload, onAddClass, onRename, onDeleteClass, onDeleteSample, pending }: QuickClassesProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {classes.map((cls, i) => {
        const list = samplesByClass.get(cls.id) ?? [];
        const mine = pending?.classId === cls.id ? pending : null;
        const placeholders = mine ? Math.min(THUMBS_PER_CLASS, pendingCount(mine)) : 0;
        // Ô chờ chiếm chỗ các ảnh cũ nhất trong dãy (lưu ý slice(-0) trả về CẢ danh sách).
        const shown = list.slice(Math.max(0, list.length - (THUMBS_PER_CLASS - placeholders)));
        return (
          <div key={cls.id} role="group" aria-label={cls.name} aria-busy={mine !== null} data-flow-source="" className="border-t border-rule pt-3 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between gap-2">
              <InlineClassName name={cls.name} markerIndex={i} onRename={(name) => onRename(cls, name)} />
              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono text-xs text-muted">{t('project.quick.count', { count: list.length })}</span>
                <button
                  type="button"
                  disabled={pending !== null}
                  onClick={() => onDeleteClass(cls, list.length)}
                  aria-label={t('project.class.deleteAria', { name: cls.name })}
                  title={t('project.class.delete')}
                  className="rounded p-1 text-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-50"
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            {(list.length > 0 || placeholders > 0) && (
              <ul aria-label={t('project.quick.thumbsLabel', { name: cls.name })} className="mt-2 flex gap-1">
                {shown.map((sample) => (
                  <Thumb
                    key={sample.id}
                    sample={sample}
                    deleteLabel={t('project.quick.deleteSampleAria', { n: list.indexOf(sample) + 1, name: cls.name })}
                    onDelete={onDeleteSample}
                  />
                ))}
                <PendingTiles count={placeholders} className="size-10" />
              </ul>
            )}
            {mine && <div className="mt-2"><PendingLine pending={mine} /></div>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost px-2.5 py-1 text-sm" disabled={pending !== null} onClick={() => onWebcam(cls)} aria-label={t('project.quick.capture', { name: cls.name })}>
                <Camera /> {t('project.quick.captureShort')}
              </button>
              <label aria-disabled={pending !== null} className="btn btn-ghost cursor-pointer px-2.5 py-1 text-sm aria-disabled:pointer-events-none aria-disabled:opacity-50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                <ImageUp /> {t('project.quick.uploadShort')}
                <input
                  type="file"
                  multiple
                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                  aria-label={t('project.quick.upload', { name: cls.name })}
                  className="sr-only"
                  disabled={pending !== null}
                  onChange={(e) => {
                    // Chép danh sách tệp TRƯỚC khi xóa giá trị ô chọn: FileList sẽ rỗng sau đó.
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    if (files.length > 0) onUpload(cls, files);
                  }}
                />
              </label>
            </div>
          </div>
        );
      })}
      <button type="button" className="btn btn-ghost w-full justify-center border-dashed text-sm" onClick={onAddClass}>
        <Plus /> {t('project.quick.addClass')}
      </button>
    </div>
  );
}

interface ThumbProps {
  readonly sample: SampleRecord;
  readonly deleteLabel: string;
  readonly onDelete: (sample: SampleRecord) => void;
}

/** Ảnh thu nhỏ; nút xóa (dấu X) ở góc hiện khi rê chuột / đưa phím Tab tới (màn hình cảm ứng: luôn hiện). */
function Thumb({ sample, deleteLabel, onDelete }: ThumbProps) {
  const { t } = useTranslation();
  const url = useObjectUrl(sample.image);
  return (
    <li className="group relative size-10 overflow-hidden rounded-sm border border-rule">
      <img src={url} alt="" width={40} height={40} loading="lazy" className="h-full w-full object-cover" />
      <button
        type="button"
        onClick={() => onDelete(sample)}
        aria-label={deleteLabel}
        title={t('project.class.deleteSample')}
        className="absolute top-0 right-0 flex size-4 items-center justify-center rounded-bl-sm bg-ink/75 text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-danger focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <X />
      </button>
    </li>
  );
}
