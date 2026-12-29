import type { Every, Schedule } from '@app-types';
import { addDays, parseDay, toDay } from '@utils';

const MONTHS: Record<Exclude<Every, 'week'>, number> = { month: 1, quarter: 3, year: 12 };

/** The next date after this one. A bill of the 31st goes out on the 28th of February, and on the 31st again in March. */
export function dueStep(day: string, { every, anchor }: Pick<Schedule, 'every' | 'anchor'>): string {
  if (every === 'week') return addDays(day, 7);
  const date = parseDay(day);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + MONTHS[every] + 1, 0);
  lastDay.setDate(Math.min(anchor, lastDay.getDate()));
  return toDay(lastDay);
}

/** Its next dates, for showing what it will do. */
export function nextDates(schedule: Pick<Schedule, 'every' | 'anchor' | 'nextOn' | 'untilOn'>, count: number): string[] {
  const days: string[] = [];
  for (let day = schedule.nextOn; days.length < count && (!schedule.untilOn || day <= schedule.untilOn); day = dueStep(day, schedule))
    days.push(day);
  return days;
}
