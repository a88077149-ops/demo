import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Project, Task, TaskStatus } from '../../shared/types';
import { PRIORITY_META, STATUS_COLUMNS } from '../lib/constants';

interface TaskCardProps {
  task: Task;
  project?: Project;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, status: TaskStatus) => void;
  onDragStart: (taskId: string) => void;
}

function getDueMeta(dueDate: string | null, status: TaskStatus) {
  if (!dueDate) return null;
  const today = new Date().toISOString().slice(0, 10);
  const isDone = status === 'done';
  const isOverdue = !isDone && dueDate < today;
  const isToday = !isDone && dueDate === today;

  const formatted = new Date(`${dueDate}T00:00:00`).toLocaleDateString(
    undefined,
    { month: 'short', day: 'numeric' },
  );

  return {
    label: isToday ? 'Today' : formatted,
    className: isOverdue
      ? 'text-rose-300 bg-rose-500/10 border-rose-500/30'
      : isToday
        ? 'text-amber-300 bg-amber-500/10 border-amber-500/30'
        : 'text-slate-400 bg-slate-800/70 border-slate-700/70',
  };
}

export function TaskCard({
  task,
  project,
  onEdit,
  onDelete,
  onMove,
  onDragStart,
}: TaskCardProps) {
  const priority = PRIORITY_META[task.priority];
  const dueMeta = getDueMeta(task.dueDate, task.status);
  const colIdx = STATUS_COLUMNS.findIndex((c) => c.id === task.status);
  const prevStatus = colIdx > 0 ? STATUS_COLUMNS[colIdx - 1].id : null;
  const nextStatus =
    colIdx >= 0 && colIdx < STATUS_COLUMNS.length - 1
      ? STATUS_COLUMNS[colIdx + 1].id
      : null;

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(task.id);
      }}
      onClick={() => onEdit(task)}
      className="group relative cursor-grab active:cursor-grabbing rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-sm transition-all hover:border-slate-700 hover:bg-slate-900 hover:shadow-md"
    >
      {/* Top row: priority + project + quick actions */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${priority.pillClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${priority.dotClass}`} />
            {priority.label}
          </span>
          {project && (
            <span className="inline-flex items-center gap-1.5 truncate rounded-md bg-slate-800/80 px-1.5 py-0.5 text-[11px] text-slate-300">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              <span className="truncate">{project.name}</span>
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onEdit(task)}
            title="Edit task"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            title="Delete task"
            className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Title & description */}
      <h3
        className={`text-sm font-semibold leading-snug mb-1 ${
          task.status === 'done'
            ? 'text-slate-400 line-through decoration-slate-600'
            : 'text-slate-100'
        }`}
      >
        {task.title}
      </h3>
      {task.description && (
        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
          {task.description}
        </p>
      )}

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-400"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer: due date + quick move arrows */}
      <div
        className="flex items-center justify-between pt-2 border-t border-slate-800/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          {dueMeta ? (
            <span
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] ${dueMeta.className}`}
            >
              <Calendar className="h-3 w-3" />
              {dueMeta.label}
            </span>
          ) : (
            <span className="text-[11px] text-slate-500">No due date</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {prevStatus && (
            <button
              type="button"
              onClick={() => onMove(task.id, prevStatus)}
              title={`Move to ${STATUS_COLUMNS[colIdx - 1].label}`}
              className="rounded border border-slate-800 bg-slate-800/60 p-1 text-slate-400 hover:border-slate-700 hover:text-slate-100 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
          )}
          {nextStatus && (
            <button
              type="button"
              onClick={() => onMove(task.id, nextStatus)}
              title={`Move to ${STATUS_COLUMNS[colIdx + 1].label}`}
              className="rounded border border-slate-800 bg-slate-800/60 p-1 text-slate-400 hover:border-slate-700 hover:text-slate-100 transition-colors"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
