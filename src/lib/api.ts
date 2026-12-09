import type {
  CreateProjectInput,
  CreateTaskInput,
  HealthResponse,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '../../shared/types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // Ignore parse error and fall back to status message
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export interface TaskFilters {
  status?: TaskStatus | 'all';
  priority?: TaskPriority | 'all';
  projectId?: string | 'all';
  q?: string;
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),

  listProjects: () => request<{ projects: Project[] }>('/api/projects'),

  createProject: (input: CreateProjectInput) =>
    request<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listTasks: (filters?: TaskFilters) => {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'all') {
      params.set('status', filters.status);
    }
    if (filters?.priority && filters.priority !== 'all') {
      params.set('priority', filters.priority);
    }
    if (filters?.projectId && filters.projectId !== 'all') {
      params.set('projectId', filters.projectId);
    }
    if (filters?.q?.trim()) {
      params.set('q', filters.q.trim());
    }
    const qs = params.toString();
    return request<{ tasks: Task[] }>(`/api/tasks${qs ? `?${qs}` : ''}`);
  },

  createTask: (input: CreateTaskInput) =>
    request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateTask: (id: string, input: UpdateTaskInput) =>
    request<{ task: Task }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteTask: (id: string) =>
    request<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  resetWorkspace: () =>
    request<{ projects: Project[]; tasks: Task[] }>('/api/workspace/reset', {
      method: 'POST',
    }),
};
