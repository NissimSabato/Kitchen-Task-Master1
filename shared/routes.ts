import { z } from 'zod';
import { insertTaskSchema, insertMessageSchema } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  unauthorized: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  tasks: {
    list:   { method: 'GET' as const,    path: '/api/tasks' as const },
    get:    { method: 'GET' as const,    path: '/api/tasks/:id' as const },
    create: { method: 'POST' as const,   path: '/api/tasks' as const, input: insertTaskSchema },
    update: { method: 'PUT' as const,    path: '/api/tasks/:id' as const, input: insertTaskSchema.partial() },
    delete: { method: 'DELETE' as const, path: '/api/tasks/:id' as const },
  },
  messages: {
    conversation: { method: 'GET' as const,  path: '/api/messages/:userId' as const },
    send:         { method: 'POST' as const,  path: '/api/messages' as const, input: insertMessageSchema },
    markRead:     { method: 'PUT' as const,   path: '/api/messages/:userId/read' as const },
  },
  users: {
    list:   { method: 'GET' as const,  path: '/api/users' as const },
    update: { method: 'PUT' as const,  path: '/api/users/:id' as const },
    delete: { method: 'DELETE' as const, path: '/api/users/:id' as const },
  },
  notifications: {
    list:    { method: 'GET' as const, path: '/api/notifications' as const },
    markRead: { method: 'PUT' as const, path: '/api/notifications/read' as const },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) url = url.replace(`:${key}`, String(value));
    });
  }
  return url;
}
