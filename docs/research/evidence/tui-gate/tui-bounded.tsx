// Ink 8 TUI gate: follows the ADR-018 SSE stream into a scrolling log with a live status bar.
import React, { useEffect, useState } from 'react';
import { render, Box, Text, Static, useStdout } from 'ink';
import { follow, metricsWriter } from './sse.mjs';

const { PORT: port, TOKEN: token, TARGET, METRICS } = process.env;
const target = Number(TARGET);
const m = metricsWriter(METRICS!);
type Line = { id: number; text: string };

let shown = 0; const count0 = () => shown;
function App() {
  const { stdout } = useStdout();
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState('connecting');
  const [cols, setCols] = useState(stdout.columns);
  useEffect(() => { m.mark('firstRenderMs'); }, []);
  useEffect(() => {
    const onResize = () => setCols(stdout.columns);
    stdout.on('resize', onResize);
    return () => { stdout.off('resize', onResize); };
  }, [stdout]);
  useEffect(() => {
    let count = 0; let total = 0;
    const req = follow({ port, token }, (status) => { m.mark('connectedMs'); m.set('cpuAtConnectMs', m.cpu()); m.rss('rssAtConnectMB'); setState(`connected ${status}`); }, (batch) => {
      if (!count) m.mark('firstEventMs');
      count += batch.length;
      setLines((l) => l.concat(batch).slice(-30)); total += batch.length; shown = total;
      if (count >= target) { m.mark('lastEventMs'); m.set('received', count); setTimeout(() => { m.set('cpuAtDoneMs', m.cpu()); m.mark('settledMs'); m.flush(); }, 200); }
    });
    return () => { req.destroy(); };
  }, []);
  return (
    <>
      <Box flexDirection="column" height={30}>{lines.map((l) => <Text key={l.id} wrap="truncate-end">{`#${l.id} ${l.text}`}</Text>)}</Box>
      <Box borderStyle="round" width={Math.min(cols, 100)}>
        <Text>{`connected ${count0()} cols=${cols}`}</Text>
      </Box>
    </>
  );
}
render(<App />);
