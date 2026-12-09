export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Project {
  id: string;
  name: string;
  color: string;
  description: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string;
  tags: string[];
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId: string;
  tags?: string[];
  dueDate?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: string;
  tags?: string[];
  dueDate?: string | null;
}

export interface CreateProjectInput {
  name: string;
  color?: string;
  description?: string;
}

export type StorageMode = 'kv-rest' | 'local-file' | 'tmp-ephemeral';

export interface HealthResponse {
  ok: boolean;
  runtime: string;
  storage: StorageMode;
  timestamp: string;
}

export interface WorkspaceData {
  projects: Project[];
  tasks: Task[];
}
