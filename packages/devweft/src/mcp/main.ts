// DevWeft MCP server entrypoint (stdio). The process adapter registers this
// file in the per-checkout opencode.json; the agent CLI spawns it as the
// `devweft` MCP server. Identity (task id, owner, fencing token, controller
// DB) arrives through the environment the adapter sets for the subprocess.
import { runMcpStdio } from './index.ts';

runMcpStdio();
