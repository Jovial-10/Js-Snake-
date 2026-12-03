// Vite plugin: serves /api/scores during `npm run dev` and `npm run preview`
// with an in-memory store, so the leaderboard works locally without Netlify.
// Scores reset when the dev server restarts.
import { handleScores, createMemoryStore } from './leaderboard.js';

export function devLeaderboardApi() {
  const store = createMemoryStore();

  async function middleware(req, res, next) {
    if (!req.url.startsWith('/api/scores')) return next();
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const request = new Request(`http://localhost${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      });
      const response = await handleScores(request, store);
      res.statusCode = response.status;
      response.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await response.text());
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: String(err) }));
    }
  }

  return {
    name: 'dev-leaderboard-api',
    // Block bodies on purpose: if these hooks return a function, Vite runs it
    // as a "post" hook, and middlewares.use() returns one.
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
