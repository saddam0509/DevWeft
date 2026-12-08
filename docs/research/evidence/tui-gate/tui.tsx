// Ink 8 TUI gate: follows the ADR-018 SSE stream into a scrolling log with a live status bar.
import React, { useEffect, useState } from 'react';
import { render, Box, Text, Static, useStdout } from 'ink';
import { follow, metricsWriter } from './sse.mjs';

const { PORT: port, TOKEN: token, TARGET, METRICS } = process.env;
const target = Number(TARGET);
const m = metricsWriter(METRICS!);
type Line = { id: number; text: string };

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
    let count = 0;
    const req = follow({ port, token }, (status) => { m.mark('connectedMs'); m.set('cpuAtConnectMs', m.cpu()); m.rss('rssAtConnectMB'); setState(`connected ${status}`); }, (batch) => {
      if (!count) m.mark('firstEventMs');
      count += batch.length;
      setLines((l) => l.concat(batch));
      if (count >= target) { m.mark('lastEventMs'); m.set('received', count); setTimeout(() => { m.set('cpuAtDoneMs', m.cpu()); m.mark('settledMs'); m.flush(); }, 200); }
    });
    return () => { req.destroy(); };
  }, []);
  return (
    <>
      <Static items={lines}>{(l) => <Text key={l.id} wrap="truncate-end">{`#${l.id} ${l.text}`}</Text>}</Static>
      <Box borderStyle="round" width={Math.min(cols, 100)}>
        <Text>{`${lines.length}/${target} cols=${cols}`}</Text>
      </Box>
    </>
  );
}
render(<App />);
