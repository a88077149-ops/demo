import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CreateProjectInput,
  CreateTaskInput,
  HealthResponse,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '../shared/types';
import { ListView } from './components/ListView';
import { ProjectModal } from './components/ProjectModal';
import { TaskCard } from './components/TaskCard';
import { TaskModal } from './components/TaskModal';
import { api } from './lib/api';
import { PRIORITY_META, STATUS_COLUMNS } from './lib/constants';

type ViewMode = 'board' | 'list';

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'error';
}

const STORAGE_LABELS: Record<HealthResponse['storage'], string> = {
  'kv-rest': 'Redis KV (Persistent)',
  'local-file': 'Local JSON (.data)',
  'tmp-ephemeral': 'Serverless /tmp',
};

export function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalDefaultStatus, setModalDefaultStatus] =
    useState<TaskStatus>('todo');
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'error' = 'info') => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    [],
  );

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [healthRes, projRes, taskRes] = await Promise.all([
        api.health(),
        api.listProjects(),
        api.listTasks(),
      ]);
      setHealth(healthRes);
      setProjects(projRes.projects);
      setTasks(taskRes.tasks);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load workspace.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const projectsById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (selectedProjectId !== 'all' && task.projectId !== selectedProjectId) {
        return false;
      }
      if (statusFilter !== 'all' && task.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }
      if (q) {
        const matches =
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q) ||
          task.tags.some((t) => t.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [tasks, selectedProjectId, statusFilter, priorityFilter, searchQuery]);

  const stats = useMemo(() => {
    const scoped =
      selectedProjectId === 'all'
        ? tasks
        : tasks.filter((t) => t.projectId === selectedProjectId);
    const total = scoped.length;
    const done = scoped.filter((t) => t.status === 'done').length;
    const active = scoped.filter(
      (t) => t.status === 'in_progress' || t.status === 'review',
    ).length;
    const urgentOrHigh = scoped.filter(
      (t) =>
        t.status !== 'done' &&
        (t.priority === 'urgent' || t.priority === 'high'),
    ).length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;

    return { total, done, active, urgentOrHigh, completionPct };
  }, [tasks, selectedProjectId]);

  const hasActiveFilters =
    selectedProjectId !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const openCreateTaskModal = (status: TaskStatus = 'todo') => {
    setEditingTask(null);
    setModalDefaultStatus(status);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setModalDefaultStatus(task.status);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (
    payload: CreateTaskInput | UpdateTaskInput,
    editId?: string,
  ) => {
    if (editId) {
      const { task } = await api.updateTask(editId, payload as UpdateTaskInput);
      setTasks((prev) => prev.map((t) => (t.id === editId ? task : t)));
      showToast('Task updated');
    } else {
      const { task } = await api.createTask(payload as CreateTaskInput);
      setTasks((prev) => [task, ...prev]);
      showToast('Task created');
    }
  };

  const handleUpdateTaskField = async (
    id: string,
    patch: UpdateTaskInput,
  ) => {
    const snapshot = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, ...patch, updatedAt: new Date().toISOString() }
          : t,
      ),
    );
    try {
      const { task } = await api.updateTask(id, patch);
      setTasks((prev) => prev.map((t) => (t.id === id ? task : t)));
    } catch (err) {
      setTasks(snapshot);
      showToast(
        err instanceof Error ? err.message : 'Failed to update task.',
        'error',
      );
    }
  };

  const handleDeleteTask = async (id: string) => {
    const snapshot = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await api.deleteTask(id);
      showToast('Task deleted');
    } catch (err) {
      setTasks(snapshot);
      showToast(
        err instanceof Error ? err.message : 'Failed to delete task.',
        'error',
      );
    }
  };

  const handleCreateProject = async (input: CreateProjectInput) => {
    const { project } = await api.createProject(input);
    setProjects((prev) => [...prev, project]);
    setSelectedProjectId(project.id);
    showToast(`Project "${project.name}" created`);
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await api.deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setTasks((prev) => prev.filter((t) => t.projectId !== id));
      if (selectedProjectId === id) {
        setSelectedProjectId('all');
      }
      showToast('Project deleted');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete project.',
        'error',
      );
    }
  };

  const handleResetDemo = async () => {
    try {
      const data = await api.resetWorkspace();
      setProjects(data.projects);
      setTasks(data.tasks);
      setSelectedProjectId('all');
      setStatusFilter('all');
      setPriorityFilter('all');
      setSearchQuery('');
      showToast('Demo workspace reset');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to reset workspace.',
        'error',
      );
    }
  };

  const handleDropOnColumn = (targetStatus: TaskStatus, taskId?: string) => {
    const resolvedId = taskId || draggedTaskId;
    setDragOverColumn(null);
    setDraggedTaskId(null);
    if (!resolvedId) return;

    const current = tasks.find((t) => t.id === resolvedId);
    if (!current || current.status === targetStatus) return;
    void handleUpdateTaskField(resolvedId, { status: targetStatus });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-600/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  TaskFlow
                </h1>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  React + Hono
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Full-stack Kanban &amp; CRUD API ready for single-repo Vercel deploy
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {health && (
              <span
                title={`Runtime: ${health.runtime}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300"
              >
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                {STORAGE_LABELS[health.storage]}
              </span>
            )}

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo projects and tasks"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => setProjectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Project
            </button>

            <button
              type="button"
              onClick={() => openCreateTaskModal('todo')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Project Switcher & Metrics */}
        <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedProjectId('all')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedProjectId === 'all'
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              All Projects ({tasks.length})
            </button>

            {projects.map((project) => {
              const count = tasks.filter(
                (t) => t.projectId === project.id,
              ).length;
              const isSelected = selectedProjectId === project.id;
              return (
                <div
                  key={project.id}
                  className={`group inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-indigo-500/60 bg-indigo-500/15 text-white'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    className="inline-flex items-center gap-2"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span>{project.name}</span>
                    <span className="text-[11px] text-slate-400">
                      {count}
                    </span>
                  </button>
                  {projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(project.id)}
                      title={`Delete ${project.name}`}
                      className="ml-0.5 rounded p-0.5 text-slate-500 opacity-0 transition-opacity hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compact stats bar */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-1.5">
              <span className="text-slate-400">Total: </span>
              <span className="font-semibold text-white">{stats.total}</span>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-1.5">
              <span className="text-slate-400">Active: </span>
              <span className="font-semibold text-indigo-300">
                {stats.active}
              </span>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-1.5">
              <span className="text-slate-400">Priority: </span>
              <span className="font-semibold text-orange-300">
                {stats.urgentOrHigh}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span className="font-semibold">{stats.completionPct}% done</span>
            </div>
          </div>
        </section>

        {/* Filter & View Toolbar */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, notes, or #tag..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-1.5 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as TaskStatus | 'all')
              }
              aria-label="Filter by status"
              className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {STATUS_COLUMNS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as TaskPriority | 'all')
              }
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedProjectId('all');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="inline-flex self-start rounded-xl border border-slate-800 bg-slate-950 p-1 sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'board'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </section>

        {/* Main Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUS_COLUMNS.map((col) => (
              <div
                key={col.id}
                className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/40"
              />
            ))}
          </div>
        ) : viewMode === 'list' ? (
          <ListView
            tasks={filteredTasks}
            projectsById={projectsById}
            onEdit={openEditTaskModal}
            onDelete={handleDeleteTask}
            onUpdateStatus={(id, status) =>
              void handleUpdateTaskField(id, { status })
            }
            onUpdatePriority={(id, priority) =>
              void handleUpdateTaskField(id, { priority })
            }
          />
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUS_COLUMNS.map((column) => {
              const columnTasks = filteredTasks.filter(
                (t) => t.status === column.id,
              );
              const isDropTarget = dragOverColumn === column.id;

              return (
                <div
                  key={column.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverColumn !== column.id) {
                      setDragOverColumn(column.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverColumn === column.id) {
                      setDragOverColumn(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData('text/plain');
                    handleDropOnColumn(column.id, droppedId);
                  }}
                  className={`flex min-h-[380px] flex-col rounded-2xl border border-t-2 bg-slate-900/45 transition-colors ${
                    column.accentBorder
                  } ${
                    isDropTarget
                      ? 'border-indigo-500 bg-indigo-500/5'
                      : 'border-slate-800/90'
                  }`}
                >
                  {/* Column header */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${column.dotClass}`}
                      />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                        {column.label}
                      </h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${column.badgeClass}`}
                      >
                        {columnTasks.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openCreateTaskModal(column.id)}
                      title={`Add task to ${column.label}`}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Cards */}
                  <div className="flex flex-1 flex-col gap-3 p-3">
                    {columnTasks.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800/80 p-6 text-center">
                        <p className="text-xs text-slate-500">
                          Drop a task here or{' '}
                          <button
                            type="button"
                            onClick={() => openCreateTaskModal(column.id)}
                            className="text-indigo-400 hover:underline"
                          >
                            add one
                          </button>
                        </p>
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          project={projectsById.get(task.projectId)}
                          onEdit={openEditTaskModal}
                          onDelete={handleDeleteTask}
                          onMove={(id, status) =>
                            void handleUpdateTaskField(id, { status })
                          }
                          onDragStart={setDraggedTaskId}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* Modals */}
      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        defaultStatus={modalDefaultStatus}
        defaultProjectId={
          selectedProjectId !== 'all'
            ? selectedProjectId
            : (projects[0]?.id ?? '')
        }
        projects={projects}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onCreate={handleCreateProject}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
              toast.tone === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                : 'border-slate-700 bg-slate-900/95 text-slate-100'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
