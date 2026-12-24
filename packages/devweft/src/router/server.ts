// Free-model router HTTP listener (free-model-router 5.2; ADR-045, ADR-018).
// Loopback only, its own token (never the controller token), two OpenAI
// paths, 8 MiB body cap, Host check against DNS rebinding. A busy port leaves
// the router off with a readable reason; the controller keeps running.
import { timingSafeEqual } from 'node:crypto';
import { rmSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { requireBearerToken } from '../api/pure.ts';
import type { RouterService } from './service.ts';

export const ROUTER_HOST = '127.0.0.1';
/** Request header a worker sends to keep its prompts on sources that never train (value `no-training`). */
export const ROUTER_DATA_HEADER = 'x-devweft-data';
const MAX_BODY_BYTES = 8 * 1024 * 1024;

export interface RouterServerOptions {
  service: RouterService;
  tokenFile: string;
  port: number;
  maxBodyBytes?: number;
}

export interface RouterServerHandle {
  port: number;
  baseUrl: string;
  token(): string;
  /** Replace the token file with a fresh token; old clients get 401. */
  rotateToken(): string;
  close(): Promise<void>;
}

export type RouterStartResult =
  | { ok: true; handle: RouterServerHandle }
  | { ok: false; reason: 'port-in-use' | 'listen-failed'; message: string };

function sendError(res: ServerResponse, status: number, message: string, code: string): void {
  if (res.headersSent) { res.end(); return; }
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: { message, type: 'router_error', code } }));
}

function tokenMatches(header: string | undefined, token: string): boolean {
  if (header === undefined || !header.startsWith('Bearer ')) return false;
  const given = Buffer.from(header.slice('Bearer '.length).trim());
  const want = Buffer.from(token);
  return given.length === want.length && timingSafeEqual(given, want);
}

function hostAllowed(host: string | undefined, port: number): boolean {
  return host === `${ROUTER_HOST}:${port}` || host === `localhost:${port}`;
}

async function readBody(req: IncomingMessage, cap: number): Promise<Buffer | 'too-large'> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > cap) return 'too-large';
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export function startRouterServer(options: RouterServerOptions): Promise<RouterStartResult> {
  const cap = options.maxBodyBytes ?? MAX_BODY_BYTES;
  let token = requireBearerToken(options.tokenFile);
  let port = options.port;

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!hostAllowed(req.headers.host, port)) return sendError(res, 403, 'Host not allowed: the router only answers on loopback.', 'bad-host');
    if (!tokenMatches(req.headers.authorization, token)) {
      return sendError(res, 401, 'Missing or wrong router token. Copy it from DevWeft (Connections › Free router).', 'unauthorized');
    }
    const path = (req.url ?? '/').split('?')[0];
    if (req.method === 'GET' && path === '/v1/models') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(await options.service.listModels()));
      return;
    }
    if (path !== '/v1/chat/completions') return sendError(res, 404, `Unknown path ${path}`, 'not-found');
    if (req.method !== 'POST') return sendError(res, 405, 'Use POST', 'method-not-allowed');
    const raw = await readBody(req, cap);
    if (raw === 'too-large') return sendError(res, 413, `Request body over ${cap} bytes`, 'too-large');
    let body: unknown;
    try {
      body = JSON.parse(raw.toString('utf8'));
    } catch {
      return sendError(res, 400, 'Request body is not JSON', 'bad-json');
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) return sendError(res, 400, 'Request body must be a JSON object', 'bad-json');
    const abort = new AbortController();
    res.on('close', () => { if (!res.writableFinished) abort.abort(); });
    await options.service.route(body as Record<string, unknown>, {
      start: (status, headers) => res.writeHead(status, headers),
      write: (chunk) => { res.write(chunk); },
      end: () => res.end(),
    }, abort.signal, { noTraining: String(req.headers[ROUTER_DATA_HEADER] ?? '').toLowerCase() === 'no-training' });
  }

  const server: Server = createServer((req, res) => {
    handle(req, res).catch(() => sendError(res, 500, 'Router error', 'internal'));
  });

  // A slow sender may not hold a connection open while uploading the request.
  server.requestTimeout = 60_000;

  return new Promise((resolve) => {
    server.once('error', (err: NodeJS.ErrnoException) => {
      resolve(err.code === 'EADDRINUSE'
        ? { ok: false, reason: 'port-in-use', message: `Port ${options.port} is in use; the free router is off. Set routerPort to a free port.` }
        : { ok: false, reason: 'listen-failed', message: `The free router could not start: ${err.message}` });
    });
    server.listen(options.port, ROUTER_HOST, () => {
      const address = server.address();
      port = typeof address === 'object' && address !== null ? address.port : options.port;
      resolve({
        ok: true,
        handle: {
          port,
          baseUrl: `http://${ROUTER_HOST}:${port}/v1`,
          token: () => token,
          rotateToken: () => {
            rmSync(options.tokenFile, { force: true });
            token = requireBearerToken(options.tokenFile);
            return token;
          },
          close: () => new Promise<void>((done) => { server.closeAllConnections(); server.close(() => done()); }),
        },
      });
    });
  });
}
