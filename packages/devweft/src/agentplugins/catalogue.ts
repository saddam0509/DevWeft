// Agent plugin catalogue (M10-01, ADR-042): the two offers with exact
// install effects listed before consent, plus per-agent install state
// derived from the latest discovery scan. Unknown state stays `null`.

import type {
  AgentPluginCatalogueInput,
  AgentPluginId,
  AgentPluginOffer,
  AgentPluginOfferAgent,
} from './types.ts';

interface PluginStatic {
  id: AgentPluginId;
  name: string;
  licence: 'MIT' | 'Apache-2.0';
  summary: string;
  changes: string[];
}

const STATIC: readonly PluginStatic[] = [
  {
    id: 'tokeneconomizer',
    name: 'TokenEconomizer',
    licence: 'MIT',
    summary: 'Learns per-repository facts from earlier sessions, injects them at session start, and proposes pruning unused tools to cut session cost.',
    changes: [
      'Installs session hooks (SessionStart, UserPromptSubmit, PostToolUse, PostToolUseFailure, Stop, SessionEnd) that run a local Python dispatcher (Python 3.10+).',
      'Stores learned state in ~/.tokeneconomizer; model calls go through your own agent login, with no outside network use.',
      'DevWeft sets tool pruning to propose-only (toolprune=propose): nothing is hidden until you run te toolprune apply yourself.',
      'For OpenCode, DevWeft links tokeneconomizer.ts into your OpenCode plugins folder, or writes a small pointer file that loads the pinned clone\'s plugin when symlinks are refused; no other OpenCode configuration is changed.',
    ],
  },
  {
    id: 'egm',
    name: 'Elephant-Goldfish Model',
    licence: 'Apache-2.0',
    summary: 'Fresh-eyes reviewer skills and ten reviewer agent definitions that review a design and its sources without the earlier conversation.',
    changes: [
      'Adds reviewer skills and agent definitions only; it installs no hooks and changes no settings.',
      'Review runs spend tokens through your own agent login, only when you invoke them.',
    ],
  },
];

const AGENTS = ['claude-code', 'codex', 'opencode'] as const;

function notInstallableReason(pluginId: AgentPluginId, agent: (typeof AGENTS)[number]): string | null {
  if (agent === 'claude-code') return null;
  if (agent === 'codex') return 'Codex marketplace install is not offered yet';
  // opencode
  return pluginId === 'tokeneconomizer'
    ? null
    : 'EGM cannot be installed for OpenCode yet: no documented OpenCode install marker';
}

function agentRow(
  input: AgentPluginCatalogueInput,
  pluginId: AgentPluginId,
  agent: (typeof AGENTS)[number],
): AgentPluginOfferAgent {
  const state = input.agents.find((a) => a.agent === agent);
  const entry = state?.plugins?.find((p) => p.id === pluginId);
  if (state?.agentInstalled === false) {
    return { agent, installed: false, installable: false, reason: `${agent} is not installed on this computer` };
  }
  const reason = notInstallableReason(pluginId, agent);
  return {
    agent,
    installed: entry ? entry.installed : null,
    installable: reason === null,
    reason,
  };
}

/** Build the two catalogue offers from the latest discovery state (ADR-042). */
export function pluginOffers(input: AgentPluginCatalogueInput): AgentPluginOffer[] {
  return STATIC.map((p) => ({
    id: p.id,
    name: p.name,
    licence: p.licence,
    summary: p.summary,
    changes: [...p.changes],
    agents: AGENTS.map((agent) => agentRow(input, p.id, agent)),
  }));
}
