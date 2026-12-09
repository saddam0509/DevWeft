// DevWeft MCP server entrypoint (stdio). The process adapter registers this
// file in the per-checkout opencode.json; the agent CLI spawns it as the
// `devweft` MCP server. The child only forwards over the per-attempt socket
// (M1-12): identity (task id, owner, fencing token), the attempt socket path
// and its 32-byte capability arrive through the environment the adapter sets
// for the subprocess. It never receives a database path or any credential.
import { runMcpStdio } from './index.ts';

runMcpStdio();
