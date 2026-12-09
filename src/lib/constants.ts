import type { TaskPriority, TaskStatus } from '../../shared/types';

export interface StatusColumnMeta {
  id: TaskStatus;
  label: string;
  dotClass: string;
  accentBorder: string;
  badgeClass: string;
}

export const STATUS_COLUMNS: StatusColumnMeta[] = [
  {
    id: 'todo',
    label: 'To Do',
    dotClass: 'bg-slate-400',
    accentBorder: 'border-t-slate-500/70',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    dotClass: 'bg-indigo-400',
    accentBorder: 'border-t-indigo-500',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'review',
    label: 'In Review',
    dotClass: 'bg-amber-400',
    accentBorder: 'border-t-amber-500',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'done',
    label: 'Done',
    dotClass: 'bg-emerald-400',
    accentBorder: 'border-t-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; pillClass: string; dotClass: string; rank: number }
> = {
  urgent: {
    label: 'Urgent',
    pillClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
    rank: 4,
  },
  high: {
    label: 'High',
    pillClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dotClass: 'bg-orange-400',
    rank: 3,
  },
  medium: {
    label: 'Medium',
    pillClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-400',
    rank: 2,
  },
  low: {
    label: 'Low',
    pillClass: 'bg-slate-700/60 text-slate-300 border-slate-600/60',
    dotClass: 'bg-slate-400',
    rank: 1,
  },
};

export const PROJECT_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#ef4444',
];
