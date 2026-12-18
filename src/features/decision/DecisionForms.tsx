import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClassMarker } from '@/ui/ClassMarker';
import { TRIED_MAX_LENGTH } from './decision-log';

interface ReviewFormProps {
  readonly classNames: readonly string[];
  readonly suggested: number;
  readonly onRecord: (final: number) => void;
}

/** Duyệt kết quả: mặc định chọn sẵn gợi ý của máy, em giữ nguyên hoặc sửa rồi bấm ghi. */
export function ReviewForm({ classNames, suggested, onRecord }: ReviewFormProps) {
  const { t } = useTranslation();
  const name = useId();
  const [final, setFinal] = useState(suggested);

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onRecord(final);
      }}
    >
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t('decision.review.legend')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {classNames.map((cls, k) => (
            <label key={k} className="inline-flex items-center gap-1.5 text-sm">
              <input type="radio" name={name} checked={final === k} onChange={() => setFinal(k)} />
              <ClassMarker index={k} />
              {cls}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary text-sm">{t('decision.review.record')}</button>
    </form>
  );
}

interface HuntFormProps {
  readonly classNames: readonly string[];
  readonly suggested: number;
  readonly onRecord: (truth: number, tried: string) => void;
}

/** Săn lỗi: em ghi đáp án đúng của mẫu vừa thử và em đã thử gì để làm máy nhầm. */
export function HuntForm({ classNames, suggested, onRecord }: HuntFormProps) {
  const { t } = useTranslation();
  const truthId = useId();
  const triedId = useId();
  const [truth, setTruth] = useState(suggested);
  const [tried, setTried] = useState('');

  return (
    <form
      className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        onRecord(truth, tried.trim());
        setTried('');
      }}
    >
      <label htmlFor={truthId} className="text-sm font-medium">
        {t('decision.hunt.truth')}
        <select id={truthId} value={truth} onChange={(e) => setTruth(Number(e.target.value))} className="mt-1 w-full rounded border border-rule bg-surface px-2 py-1">
          {classNames.map((cls, k) => <option key={k} value={k}>{cls}</option>)}
        </select>
      </label>
      <label htmlFor={triedId} className="text-sm font-medium">
        {t('decision.hunt.tried')}
        <input
          id={triedId}
          value={tried}
          maxLength={TRIED_MAX_LENGTH}
          placeholder={t('decision.hunt.triedPlaceholder')}
          onChange={(e) => setTried(e.target.value)}
          className="mt-1 w-full rounded border border-rule bg-paper px-2 py-1"
        />
      </label>
      <button type="submit" className="btn btn-primary text-sm">{t('decision.hunt.record')}</button>
    </form>
  );
}
