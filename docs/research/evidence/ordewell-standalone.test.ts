// Evidence for ADR-014. Reproduce: clone ordewell/ordewell at 71e8bf062a3bf8332bc09d2af9acf4b9ae28f03b,
// `npm ci --ignore-scripts --workspace packages/core`, copy this file to
// packages/core/src/services/__tests__/, run `npx vitest run <file>` in packages/core.
/**
 * DevWeft gate check (ADR-014 candidate B): drive Ordewell's runner layer the way a
 * DevWeft-owned controller would — StructuredRunner + a real OrdewellMcpServer — with
 * no TaskOrchestrator, Planner, PlanStore, Supervisor or createSession in the import graph.
 * The agent process is Ordewell's scripted fake; the task_complete call goes over real
 * loopback HTTP using exactly the MCP config the runner handed the agent's command line.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StructuredRunner } from '../StructuredRunner';
import { OrdewellMcpServer } from '../mcp/OrdewellMcpServer';
import { RunnerRegistry } from '../../plugins/RunnerRegistry';
import type { TaskCompleteArgs } from '../mcp/tools';
import type { StructuredEvent } from '../../interfaces/IRunner';
import { claudeTurnEndQueue, fakeSpawn, flagJson } from './harnessTestKit';

const cleanup: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const c of cleanup.splice(0).reverse()) await c(); });

async function until(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !cond(); i++) await new Promise((r) => setTimeout(r, 5));
  if (!cond()) throw new Error('condition never held');
}

describe('DevWeft standalone use of the Ordewell runner layer', () => {
  it('runs a Claude Code task and receives task_complete through a host-owned MCP server', async () => {
    const server = new OrdewellMcpServer();
    cleanup.push(() => server.dispose());
    const spawned = fakeSpawn([]);
    const runner = new StructuredRunner({
      process: { spawn: spawned.spawn, resolvePath: async () => '/usr/bin', platform: 'linux', isDirectory: () => true, exists: () => true },
      createAdapter: claudeTurnEndQueue,
      mcp: server,
      interruptGraceMs: 20,
    });

    const session = await runner.spawn({
      taskId: 'dw-task-0001', runner: 'claude-code', prompt: 'Implement DW-001', modelId: 'sonnet',
      mode: 'acceptEdits', cwd: '/repo', registry: new RunnerRegistry(), planSessionId: 'devweft-controller',
    });
    cleanup.push(() => session.kill());
    const reports: TaskCompleteArgs[] = [];
    const events: StructuredEvent[] = [];
    session.onTaskComplete((r) => reports.push(r));
    session.onEvent((e) => events.push(e));

    // What the agent was told to connect to: the host's server, on loopback, with a task token.
    const cfg = flagJson<{ mcpServers: Record<string, { url: string; headers: Record<string, string> }> }>(spawned.lastLaunch(), '--mcp-config')!;
    const entry = cfg.mcpServers.ordewell;
    expect(entry.url).toBe(server.url);
    expect(entry.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);

    // Act as the agent: call task_complete over real HTTP with that config.
    const agent = new Client({ name: 'fake-agent', version: '0.0.0' });
    await agent.connect(new StreamableHTTPClientTransport(new URL(entry.url), { requestInit: { headers: entry.headers } }));
    cleanup.push(() => agent.close());
    const tools = (await agent.listTools()).tools.map((t) => t.name);
    expect(tools).toContain('task_complete');
    const reply = await agent.callTool({ name: 'task_complete', arguments: { status: 'done', summary: 'DW-001 implemented', handoff: { summary: 'DW-001 implemented' } } });
    expect(reply.isError).not.toBe(true);

    await until(() => events.some((e) => e.type === 'completion_received'));
    await until(() => reports.length === 1);
    expect(reports[0].status).toBe('done');
  });
});
