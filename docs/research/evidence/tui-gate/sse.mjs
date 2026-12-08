// Minimal SSE follower over the ADR-018 bearer token; calls onBatch with each chunk's events.
import http from 'node:http';
export function follow({ port, token, lastEventId }, onOpen, onBatch) {
  let buf = '';
  const headers = { authorization: `Bearer ${token}`, ...(lastEventId ? { 'last-event-id': String(lastEventId) } : {}) };
  return http.get({ host: '127.0.0.1', port, path: '/api/events', headers }, (res) => {
    onOpen(res.statusCode);
    res.setEncoding('utf8');
    res.on('data', (c) => {
      buf += c;
      const batch = [];
      for (let i; (i = buf.indexOf('\n\n')) !== -1; buf = buf.slice(i + 2)) {
        const frame = buf.slice(0, i);
        batch.push({ id: Number(/^id: (\d+)/m.exec(frame)?.[1]), text: /^data: (.*)$/m.exec(frame)?.[1] ?? '' });
      }
      if (batch.length) onBatch(batch);
    });
  });
}
export function metricsWriter(file) {
  const m = {};
  return {
    mark(k) { m[k] = Math.round(performance.now()); },
    rss(k) { m[k] = Math.round(process.memoryUsage().rss / 1048576); },
    set(k, v) { m[k] = v; },
    cpu() { const u = process.cpuUsage(); return Math.round((u.user + u.system) / 1000); },
    async flush() { const { writeFileSync } = await import('node:fs'); m.maxRssMB = Math.round(process.resourceUsage().maxRSS / 1024); writeFileSync(file, JSON.stringify(m)); },
  };
}
