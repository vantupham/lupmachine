import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { createTabularPredictor, createTextPredictor, type Prediction } from '@/core/model-export/predict';
import type { TabularModelFile, TextModelFile } from '@/core/model-export/schema';
import { fromPrediction, runSafely, type RunnerOutput } from './runner-output';

interface FormPanelProps {
  readonly file: TextModelFile | TabularModelFile;
  readonly onOutput: (output: RunnerOutput) => void;
}

/** Văn bản: ô nhập câu. Bảng số: một ô cho mỗi cột (cột phân loại là danh sách chọn). */
export function FormPanel({ file, onOutput }: FormPanelProps) {
  const { t } = useTranslation();
  const predict = useMemo((): ((text: string, row: Record<string, string>) => Prediction) => {
    if (file.kind === 'text') {
      const predictor = createTextPredictor(file);
      return (text) => predictor.predict(text);
    }
    const predictor = createTabularPredictor(file);
    return (_text, row) => predictor.predict(row);
  }, [file]);
  const [text, setText] = useState('');
  const [row, setRow] = useState<Record<string, string>>(() =>
    file.kind === 'tabular' ? Object.fromEntries(file.columns.map((c) => [c.name, c.kind === 'categorical' ? (c.categories[0] ?? '') : ''])) : {},
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onOutput(runSafely(() => fromPrediction(predict(text, row), file.classNames)));
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {file.kind === 'text' ? (
        <label className="block space-y-1">
          <span className="text-sm font-medium">{t('runner.textLabel')}</span>
          <textarea className="min-h-24 w-full rounded border border-rule bg-paper p-2" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {file.columns.map((col) => (
            <label key={col.name} className="block space-y-1">
              <span className="text-sm font-medium">{col.name}</span>
              {col.kind === 'categorical' ? (
                <select className="w-full rounded border border-rule bg-paper px-2 py-1" value={row[col.name] ?? ''} onChange={(e) => setRow({ ...row, [col.name]: e.target.value })}>
                  {col.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="w-full rounded border border-rule bg-paper px-2 py-1"
                  inputMode="decimal"
                  placeholder={t('runner.numberPlaceholder', { mean: Math.round(col.mean * 100) / 100 })}
                  value={row[col.name] ?? ''}
                  onChange={(e) => setRow({ ...row, [col.name]: e.target.value })}
                />
              )}
            </label>
          ))}
        </div>
      )}
      <button type="submit" className="btn btn-primary">
        {t('runner.predict')}
      </button>
    </form>
  );
}
