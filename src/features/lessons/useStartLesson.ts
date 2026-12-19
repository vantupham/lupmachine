import { useState } from 'react';
import type { Lesson } from '@/content/lessons';
import { useCreateSampleProject } from '@/features/samples/useCreateSampleProject';
import { findTabularSample } from '@/features/studio/tabular/tabular-samples';
import { findTextSample } from '@/features/studio/text/text-samples';
import { useCreateProject } from '@/features/studio/quick-start/useCreateProject';
import { useProjectRepository, useTableRepository } from '@/storage/repository-context';

export type StartState =
  | { readonly phase: 'idle' }
  | { readonly phase: 'busy'; readonly done?: number; readonly total?: number }
  | { readonly phase: 'error'; readonly message: string };

/**
 * Nút chính của bài: tạo dự án đúng loại (nạp sẵn dữ liệu mẫu nếu có) và trả về đường dẫn để mở.
 * Bài làm trên một trang có sẵn không dùng hook này: nút là một liên kết.
 */
export function useStartLesson() {
  const sample = useCreateSampleProject();
  const createEmpty = useCreateProject();
  const projects = useProjectRepository();
  const tables = useTableRepository();
  const [state, setState] = useState<StartState>({ phase: 'idle' });

  /** Dự án văn bản / bảng nạp sẵn bảng mẫu; lỗi giữa chừng thì xóa dự án để không để lại dự án rỗng. */
  const createWithTable = async (lesson: Lesson, projectType: 'text' | 'tabular', load: () => Promise<string>, fileName: string, sampleId: string) => {
    const csv = await load();
    const project = await projects.create({ name: lesson.title, projectType });
    try {
      await tables.saveTable({ projectId: project.id, csv, fileName, sampleId });
      return project.id;
    } catch (error: unknown) {
      await projects.delete(project.id).catch((cleanupError: unknown) => console.error('Không dọn được dự án lỗi', cleanupError));
      throw error;
    }
  };

  const createFor = async (lesson: Lesson): Promise<string | null> => {
    const { start } = lesson;
    switch (start.kind) {
      case 'image':
        return sample.create(start.dataset);
      case 'text': {
        const def = findTextSample(start.sample);
        if (!def) throw new Error(`Không có bộ câu ${start.sample}`);
        return createWithTable(lesson, 'text', def.load, def.fileName, def.id);
      }
      case 'tabular': {
        const def = findTabularSample(start.sample);
        if (!def) throw new Error(`Không có bảng ${start.sample}`);
        return createWithTable(lesson, 'tabular', def.load, def.fileName, def.id);
      }
      case 'new':
        return (await createEmpty(start.projectType, lesson.title)).id;
      case 'page':
        return null;
    }
  };

  const start = async (lesson: Lesson): Promise<string | null> => {
    setState({ phase: 'busy' });
    try {
      const projectId = await createFor(lesson);
      setState({ phase: 'idle' });
      return projectId;
    } catch (error: unknown) {
      console.error('Không tạo được dự án cho bài học', error);
      setState({ phase: 'error', message: error instanceof Error ? error.message : String(error) });
      return null;
    }
  };

  // Bộ ảnh mẫu báo tiến độ và lỗi riêng: ưu tiên trạng thái của nó khi đang tạo dự án ảnh.
  const merged: StartState =
    sample.state.phase === 'rendering'
      ? { phase: 'busy', done: sample.state.done, total: sample.state.total }
      : sample.state.phase === 'error'
        ? { phase: 'error', message: sample.state.message }
        : state.phase === 'busy' || state.phase === 'error'
          ? state
          : { phase: 'idle' };
  return { state: merged, start };
}
