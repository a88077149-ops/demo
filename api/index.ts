import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import type {
  CreateProjectInput,
  CreateTaskInput,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '../shared/types.js';
import {
  getStorageMode,
  loadWorkspace,
  resetWorkspace,
  saveWorkspace,
} from './store.js';

const VALID_STATUSES = new Set<TaskStatus>([
  'todo',
  'in_progress',
  'review',
  'done',
]);

const VALID_PRIORITIES = new Set<TaskPriority>([
  'low',
  'medium',
  'high',
  'urgent',
]);

const app = new Hono().basePath('/api');

app.get('/health', (c) => {
  return c.json({
    ok: true,
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'local-node',
    storage: getStorageMode(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/projects', async (c) => {
  const workspace = await loadWorkspace();
  return c.json({ projects: workspace.projects });
});

app.post('/projects', async (c) => {
  const body = (await c.req.json().catch(() => null)) as
    | Partial<CreateProjectInput>
    | null;

  const name = body?.name?.trim();
  if (!name) {
    return c.json({ error: 'Project name is required.' }, 400);
  }
  if (name.length > 60) {
    return c.json({ error: 'Project name must be 60 characters or fewer.' }, 400);
  }

  const workspace = await loadWorkspace();
  const project: Project = {
    id: `proj-${randomUUID().slice(0, 8)}`,
    name,
    color: body?.color?.trim() || '#6366f1',
    description: body?.description?.trim() || '',
    createdAt: new Date().toISOString(),
  };

  workspace.projects.push(project);
  await saveWorkspace(workspace);
  return c.json({ project }, 201);
});

app.delete('/projects/:id', async (c) => {
  const id = c.req.param('id');
  const workspace = await loadWorkspace();

  if (workspace.projects.length <= 1) {
    return c.json(
      { error: 'At least one project must remain in the workspace.' },
      400,
    );
  }

  const exists = workspace.projects.some((p) => p.id === id);
  if (!exists) {
    return c.json({ error: 'Project not found.' }, 404);
  }

  workspace.projects = workspace.projects.filter((p) => p.id !== id);
  workspace.tasks = workspace.tasks.filter((t) => t.projectId !== id);
  await saveWorkspace(workspace);

  return c.json({ ok: true });
});

app.get('/tasks', async (c) => {
  const workspace = await loadWorkspace();
  const status = c.req.query('status');
  const priority = c.req.query('priority');
  const projectId = c.req.query('projectId');
  const q = c.req.query('q')?.trim().toLowerCase();

  let tasks = workspace.tasks;

  if (status && VALID_STATUSES.has(status as TaskStatus)) {
    tasks = tasks.filter((t) => t.status === status);
  }
  if (priority && VALID_PRIORITIES.has(priority as TaskPriority)) {
    tasks = tasks.filter((t) => t.priority === priority);
  }
  if (projectId) {
    tasks = tasks.filter((t) => t.projectId === projectId);
  }
  if (q) {
    tasks = tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  }

  return c.json({ tasks });
});

app.post('/tasks', async (c) => {
  const body = (await c.req.json().catch(() => null)) as
    | Partial<CreateTaskInput>
    | null;

  const title = body?.title?.trim();
  if (!title) {
    return c.json({ error: 'Task title is required.' }, 400);
  }
  if (title.length > 140) {
    return c.json({ error: 'Task title must be 140 characters or fewer.' }, 400);
  }

  const status: TaskStatus =
    body?.status && VALID_STATUSES.has(body.status) ? body.status : 'todo';
  const priority: TaskPriority =
    body?.priority && VALID_PRIORITIES.has(body.priority)
      ? body.priority
      : 'medium';

  const workspace = await loadWorkspace();
  const targetProjectId =
    body?.projectId && workspace.projects.some((p) => p.id === body.projectId)
      ? body.projectId
      : workspace.projects[0]?.id;

  if (!targetProjectId) {
    return c.json({ error: 'No valid project available.' }, 400);
  }

  const now = new Date().toISOString();
  const tags = Array.isArray(body?.tags)
    ? body.tags
        .map((t) => String(t).trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const task: Task = {
    id: `task-${randomUUID().slice(0, 8)}`,
    title,
    description: body?.description?.trim() || '',
    status,
    priority,
    projectId: targetProjectId,
    tags,
    dueDate: body?.dueDate ? String(body.dueDate).slice(0, 10) : null,
    createdAt: now,
    updatedAt: now,
  };

  workspace.tasks.unshift(task);
  await saveWorkspace(workspace);

  return c.json({ task }, 201);
});

app.patch('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => null)) as
    | Partial<UpdateTaskInput>
    | null;

  if (!body) {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const workspace = await loadWorkspace();
  const index = workspace.tasks.findIndex((t) => t.id === id);
  if (index === -1) {
    return c.json({ error: 'Task not found.' }, 404);
  }

  const current = workspace.tasks[index];
  const nextTitle =
    body.title !== undefined ? body.title.trim() : current.title;

  if (!nextTitle) {
    return c.json({ error: 'Task title cannot be empty.' }, 400);
  }

  if (body.status !== undefined && !VALID_STATUSES.has(body.status)) {
    return c.json({ error: 'Invalid task status.' }, 400);
  }

  if (body.priority !== undefined && !VALID_PRIORITIES.has(body.priority)) {
    return c.json({ error: 'Invalid task priority.' }, 400);
  }

  if (
    body.projectId !== undefined &&
    !workspace.projects.some((p) => p.id === body.projectId)
  ) {
    return c.json({ error: 'Referenced project not found.' }, 400);
  }

  const nextTags =
    body.tags !== undefined
      ? body.tags
          .map((t) => String(t).trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8)
      : current.tags;

  const updated: Task = {
    ...current,
    title: nextTitle,
    description:
      body.description !== undefined
        ? body.description.trim()
        : current.description,
    status: body.status ?? current.status,
    priority: body.priority ?? current.priority,
    projectId: body.projectId ?? current.projectId,
    tags: nextTags,
    dueDate:
      body.dueDate !== undefined
        ? body.dueDate
          ? String(body.dueDate).slice(0, 10)
          : null
        : current.dueDate,
    updatedAt: new Date().toISOString(),
  };

  workspace.tasks[index] = updated;
  await saveWorkspace(workspace);

  return c.json({ task: updated });
});

app.delete('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const workspace = await loadWorkspace();
  const exists = workspace.tasks.some((t) => t.id === id);

  if (!exists) {
    return c.json({ error: 'Task not found.' }, 404);
  }

  workspace.tasks = workspace.tasks.filter((t) => t.id !== id);
  await saveWorkspace(workspace);

  return c.json({ ok: true });
});

app.post('/workspace/reset', async (c) => {
  const workspace = await resetWorkspace();
  return c.json(workspace);
});

app.notFound((c) => c.json({ error: 'API route not found.' }, 404));

app.onError((err, c) => {
  console.error('API Error:', err);
  return c.json({ error: 'Internal server error.' }, 500);
});

export default app;
