import { lessonPixels } from './lesson-1-pixels';
import { lessonTraining } from './lesson-2-training';
import { lessonShortcut } from './lesson-3-shortcut';
import { lessonPlantDisease } from './lesson-4-plant-disease';
import { lessonScamSms } from './lesson-5-scam-sms';
import { lessonCanteen } from './lesson-6-canteen';
import { lessonWeather } from './lesson-7-weather';
import { lessonVoice } from './lesson-8-voice';
import type { Lesson } from './types';

export type { Lesson, LessonStart, LessonStep, LessonTrack, QuizQuestion, WorksheetRecord } from './types';
export { LESSON_TRACKS } from './types';

export const LESSONS: readonly Lesson[] = [lessonPixels, lessonTraining, lessonShortcut, lessonPlantDisease, lessonScamSms, lessonCanteen, lessonWeather, lessonVoice];

export function findLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
