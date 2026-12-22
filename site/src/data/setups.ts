// Four of the five starter setups ("recipes") that ship with DevWeft.
// Facts come from packages/devweft/recipes/*.json; the words are
// plain-language summaries. Commands: `devweft recipe plan|apply <id>`.

export interface Setup {
  id: string;
  name: string;
  tagline: string;
  forWho: string;
  cost: 'Free' | 'Free and paid' | 'Your plans';
  costKey: 'free' | 'mixed' | 'paid';
  facts: Array<[string, string]>;
  roles: Array<[string, string]>;
  note: string;
}

export const setups: Setup[] = [
  {
    id: 'free-student',
    name: 'Free student',
    tagline: 'Free models first, on a student machine',
    forWho: 'Students and anyone who wants to spend nothing',
    cost: 'Free',
    costKey: 'free',
    facts: [
      ['Spending', 'Free only'],
      ['Workers at once', '1'],
      ['Needs', 'OpenCode'],
      ['Learning mode', 'On'],
    ],
    roles: [
      ['Every role', 'Free models only, ranked by DevWeft'],
      ['Planner, coder, tester', 'Must support tool calls'],
    ],
    note: 'No API key needed. You approve the models OpenCode already lists on your machine, and you can add a free tier later.',
  },
  {
    id: 'offline-private',
    name: 'Offline and private',
    tagline: 'Runs entirely on your computer',
    forWho: 'Private code, no internet, or no cloud account',
    cost: 'Free',
    costKey: 'free',
    facts: [
      ['Spending', 'Free only'],
      ['Models', 'Ollama or LM Studio'],
      ['Cloud calls', 'None'],
      ['Catalogue refresh', 'Off'],
    ],
    roles: [
      ['Every role', 'Local models only'],
      ['Planner, coder, tester', 'Must support tool calls'],
    ],
    note: 'Prompts never leave your computer. The plan names each local model before you approve it.',
  },
  {
    id: 'omniroute-gateway',
    name: 'OmniRoute gateway',
    tagline: 'One local gateway for every model',
    forWho: 'People who already route models through OmniRoute',
    cost: 'Free and paid',
    costKey: 'mixed',
    facts: [
      ['Gateway', 'OmniRoute on your computer'],
      ['Route', 'coding-free-fallback'],
      ['Spending', 'Your current rule'],
      ['Nothing assumed free', 'Yes'],
    ],
    roles: [
      ['Every role', 'omniroute/coding-free-fallback'],
      ['Coder, tester', 'Must support tool calls'],
    ],
    note: 'Each model behind the gateway keeps its own price evidence, so free-only still applies model by model.',
  },
  {
    id: 'subscription-power-user',
    name: 'Subscription power user',
    tagline: 'Your existing plans, working in parallel',
    forWho: 'Developers who already pay for coding agents',
    cost: 'Your plans',
    costKey: 'paid',
    facts: [
      ['Spending', 'Budget'],
      ['Workers at once', 'Up to 4'],
      ['Architect', 'Claude Code, backup Codex'],
      ['Unknown prices', 'Stay off until you confirm'],
    ],
    roles: [
      ['Architect, reviewer', 'The plans you already pay for'],
      ['Coder, tester', 'OpenCode workers, must support tool calls'],
    ],
    note: 'Your subscriptions plan and review; the workers run through OpenCode. You review each plan\u2019s terms and approve it model by model when you apply the setup.',
  },
];
