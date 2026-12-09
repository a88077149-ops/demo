import { serve } from '@hono/node-server';
import app from './api/index.js';

const port = Number(process.env.API_PORT || 3001);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`Hono API listening at http://localhost:${info.port}/api`);
  },
);
