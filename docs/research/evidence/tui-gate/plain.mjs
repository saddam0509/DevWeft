// Baseline: `devweft logs -f` shape — plain lines, no UI library.
import { follow, metricsWriter } from './sse.mjs';
const { PORT: port, TOKEN: token, TARGET, METRICS } = process.env;
const target = Number(TARGET);
const m = metricsWriter(METRICS);
let count = 0;
follow({ port, token }, (status) => { m.mark('connectedMs'); m.set('cpuAtConnectMs', m.cpu()); m.rss('rssAtConnectMB'); console.log(`connected ${status}`); }, (batch) => {
  if (!count) m.mark('firstEventMs');
  for (const e of batch) process.stdout.write(`#${e.id} ${e.text}\n`);
  count += batch.length;
  if (count >= target) { m.mark('lastEventMs'); m.set('cpuAtDoneMs', m.cpu()); m.set('received', count); m.flush(); }
});
