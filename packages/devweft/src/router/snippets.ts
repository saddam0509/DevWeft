// Client config snippet builders for the DevWeft free-model router (OpenSpec change free-model-router, task 8.2).
// Pure string builders: no I/O, no network, no disk access; the token is a parameter.

export interface RouterEndpoint {
  baseUrl: string;
  token: string;
}

export const ROUTER_MODEL_IDS: readonly string[] = ['devweft/auto', 'devweft/coding'];

const LOOPBACK_PREFIXES: readonly string[] = ['http://127.0.0.1:', 'http://localhost:'];

function requireLoopbackBaseUrl(baseUrl: string): void {
  if (!LOOPBACK_PREFIXES.some((prefix) => baseUrl.startsWith(prefix))) {
    throw new Error('router base URL must be loopback');
  }
}

export function opencodeProviderSnippet(ep: RouterEndpoint): string {
  requireLoopbackBaseUrl(ep.baseUrl);
  const models: Record<string, { name: string }> = {};
  for (const modelId of ROUTER_MODEL_IDS) {
    const short = modelId.split('/')[1] ?? modelId;
    models[modelId] = { name: `DevWeft ${short} (free)` };
  }
  const fragment = {
    $schema: 'https://opencode.ai/config.json',
    provider: {
      devweft: {
        npm: '@ai-sdk/openai-compatible',
        name: 'DevWeft free router',
        options: { baseURL: ep.baseUrl, apiKey: ep.token },
        models,
      },
    },
  };
  return JSON.stringify(fragment, null, 2);
}

export function openaiEnvSnippet(
  ep: RouterEndpoint,
  shell: 'posix' | 'powershell',
): string {
  requireLoopbackBaseUrl(ep.baseUrl);
  const baseUrl = escapeSingleQuote(ep.baseUrl, shell);
  const token = escapeSingleQuote(ep.token, shell);
  if (shell === 'posix') {
    return `export OPENAI_BASE_URL='${baseUrl}'\nexport OPENAI_API_KEY='${token}'\n`;
  }
  return `$env:OPENAI_BASE_URL = '${baseUrl}'\n$env:OPENAI_API_KEY = '${token}'\n`;
}

function escapeSingleQuote(value: string, shell: 'posix' | 'powershell'): string {
  if (shell === 'posix') return value.replace(/'/g, "'\\''");
  return value.replace(/'/g, "''");
}

export function opendesignSnippet(ep: RouterEndpoint): string {
  requireLoopbackBaseUrl(ep.baseUrl);
  return [
    'In OpenDesign, add an OpenAI-compatible provider.',
    `Base URL: ${ep.baseUrl}`,
    `API key: ${ep.token}`,
    'Model: devweft/auto',
  ].join('\n') + '\n';
}

export function maskToken(token: string): string {
  if (token.length < 12) return '••••';
  return `${token.slice(0, 4)}…${token.slice(-4)}`;
}
