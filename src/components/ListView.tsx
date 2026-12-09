import { Calendar, Pencil, Trash2 } from 'lucide-react';
import type {
  Project,
  Task,
  TaskPriority,
  TaskStatus,
} from '../../shared/types';
import { PRIORITY_META, STATUS_COLUMNS } from '../lib/constants';

interface ListViewProps {
  tasks: Task[];
  projectsById: Map<string, Project>;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onUpdateStatus: (id: string, status: TaskStatus) => void;
  onUpdatePriority: (id: string, priority: TaskPriority) => void;
}

export function ListView({
  tasks,
  projectsById,
  onEdit,
  onDelete,
  onUpdateStatus,
  onUpdatePriority,
}: ListViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-sm text-slate-400">
        No tasks match the current filters.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/90 text-xs font-medium uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {tasks.map((task) => {
              const project = projectsById.get(task.projectId);
              return (
                <tr
                  key={task.id}
                  className="transition-colors hover:bg-slate-800/35"
                >
                  <td className="px-4 py-3 max-w-md">
                    <button
                      type="button"
                      onClick={() => onEdit(task)}
                      className="text-left group"
                    >
                      <div
                        className={`font-medium group-hover:text-indigo-300 ${
                          task.status === 'done'
                            ? 'text-slate-400 line-through'
                            : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </div>
                      {task.description && (
                        <div className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                          {task.description}
                        </div>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {project ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: project.color }}
                        />
                        {project.name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        onUpdateStatus(task.id, e.target.value as TaskStatus)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                    >
                      {STATUS_COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      value={task.priority}
                      onChange={(e) =>
                        onUpdatePriority(
                          task.id,
                          e.target.value as TaskPriority,
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                    >
                      {(Object.keys(PRIORITY_META) as TaskPriority[]).map(
                        (p) => (
                          <option key={p} value={p}>
                            {PRIORITY_META[p].label}
                          </option>
                        ),
                      )}
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-400">
                    {task.dueDate ? (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        {task.dueDate}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(task)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(task.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
