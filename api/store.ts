import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  Project,
  StorageMode,
  Task,
  WorkspaceData,
} from '../shared/types.js';

const KV_KEY = 'taskflow:workspace:v1';

let memoryCache: WorkspaceData | null = null;

function getKvConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

export function getStorageMode(): StorageMode {
  if (getKvConfig()) {
    return 'kv-rest';
  }
  return process.env.VERCEL ? 'tmp-ephemeral' : 'local-file';
}

function getDataFilePath(): string {
  if (process.env.VERCEL) {
    return path.join('/tmp', 'taskflow-workspace.json');
  }
  return path.join(process.cwd(), '.data', 'workspace.json');
}

function offsetDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createSeedData(): WorkspaceData {
  const now = new Date().toISOString();

  const projects: Project[] = [
    {
      id: 'proj-platform',
      name: 'Core Platform',
      color: '#6366f1',
      description: 'API, authentication, and core web application',
      createdAt: now,
    },
    {
      id: 'proj-growth',
      name: 'Docs & Launch',
      color: '#10b981',
      description: 'Landing page, onboarding guides, and release notes',
      createdAt: now,
    },
    {
      id: 'proj-infra',
      name: 'Edge & CI/CD',
      color: '#f59e0b',
      description: 'Vercel deployments, observability, and automation',
      createdAt: now,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task-1',
      title: 'Design Hono REST API routes',
      description:
        'Implement CRUD endpoints for projects and tasks with input validation and unified error handling.',
      status: 'done',
      priority: 'high',
      projectId: 'proj-platform',
      tags: ['backend', 'hono'],
      dueDate: offsetDaysIso(-1),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-2',
      title: 'Configure Vercel single-repo rewrites',
      description:
        'Route /api/* to the Hono serverless function and serve the Vite React SPA for all other paths.',
      status: 'done',
      priority: 'medium',
      projectId: 'proj-infra',
      tags: ['vercel', 'devops'],
      dueDate: offsetDaysIso(0),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-3',
      title: 'Add drag-and-drop Kanban columns',
      description:
        'Allow moving task cards smoothly across To Do, In Progress, In Review, and Done columns with optimistic updates.',
      status: 'in_progress',
      priority: 'high',
      projectId: 'proj-platform',
      tags: ['react', 'ux'],
      dueDate: offsetDaysIso(2),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-4',
      title: 'Wire Upstash Redis / Vercel KV fallback',
      description:
        'Support persistent KV storage via env vars while keeping local JSON and /tmp fallback zero-config.',
      status: 'review',
      priority: 'urgent',
      projectId: 'proj-infra',
      tags: ['storage', 'serverless'],
      dueDate: offsetDaysIso(1),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-5',
      title: 'Write interactive deployment checklist',
      description:
        'Document git push, Vercel CLI deploy, and optional KV environment variables in the README.',
      status: 'todo',
      priority: 'medium',
      projectId: 'proj-growth',
      tags: ['docs'],
      dueDate: offsetDaysIso(4),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-6',
      title: 'Implement keyboard shortcuts & quick filters',
      description:
        'Add instant search by keyword, priority filter pills, and list/board view toggle.',
      status: 'in_progress',
      priority: 'medium',
      projectId: 'proj-platform',
      tags: ['frontend', 'polish'],
      dueDate: offsetDaysIso(3),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-7',
      title: 'Set up preview deployment health checks',
      description:
        'Verify /api/health returns runtime metadata and active storage driver on every Vercel preview URL.',
      status: 'todo',
      priority: 'low',
      projectId: 'proj-infra',
      tags: ['testing', 'ci'],
      dueDate: offsetDaysIso(6),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-8',
      title: 'Publish v1.0 changelog banner',
      description:
        'Add release highlights and shareable demo board reset control for evaluators.',
      status: 'review',
      priority: 'low',
      projectId: 'proj-growth',
      tags: ['launch'],
      dueDate: offsetDaysIso(5),
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { projects, tasks };
}

async function kvRequest<T>(command: unknown[]): Promise<T | null> {
  const kv = getKvConfig();
  if (!kv) return null;

  const res = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });

  if (!res.ok) {
    throw new Error(`KV REST error: ${res.status} ${res.statusText}`);
  }

  const payload = (await res.json()) as { result: T };
  return payload.result ?? null;
}

export async function loadWorkspace(): Promise<WorkspaceData> {
  const mode = getStorageMode();

  if (mode === 'kv-rest') {
    const raw = await kvRequest<string>(['GET', KV_KEY]);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceData;
      memoryCache = parsed;
      return parsed;
    }
    const seeded = createSeedData();
    await saveWorkspace(seeded);
    return seeded;
  }

  if (memoryCache) {
    return memoryCache;
  }

  const filePath = getDataFilePath();
  try {
    const content = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(content) as WorkspaceData;
    memoryCache = parsed;
    return parsed;
  } catch {
    const seeded = createSeedData();
    await saveWorkspace(seeded);
    return seeded;
  }
}

export async function saveWorkspace(data: WorkspaceData): Promise<void> {
  memoryCache = data;
  const mode = getStorageMode();

  if (mode === 'kv-rest') {
    await kvRequest(['SET', KV_KEY, JSON.stringify(data)]);
    return;
  }

  const filePath = getDataFilePath();
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Keep memoryCache intact even if filesystem is unavailable
  }
}

export async function resetWorkspace(): Promise<WorkspaceData> {
  const seeded = createSeedData();
  await saveWorkspace(seeded);
  return seeded;
}
