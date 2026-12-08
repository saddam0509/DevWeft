# Evidence for ADR-015. Reproduce: build yetone/magpie at 003ea565e1e3097cc60c3c581a3c295c1b640778 with
# `CGO_ENABLED=0 go build -tags nogui -o magpie .` (Go 1.26.x), then `python3 -I magpie_gate.py ./magpie <empty-dir>`.
"""DevWeft gate test for Magpie (DW-ADR-010): Anthropic Messages tool calls through Magpie
to an OpenAI-compatible upstream and back, non-streaming and streaming. No real provider.

usage: python3 -I magpie_gate.py <magpie-binary> <sandbox-dir>
The sandbox dir becomes HOME/XDG_CONFIG_HOME for Magpie, so no real agent config is touched."""
import json, os, socket, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAGPIE, SANDBOX = sys.argv[1], os.path.abspath(sys.argv[2])
TOOL = {"name": "read_file", "description": "Read a file from the repository",
        "input_schema": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}}
RECEIVED = []  # chat-completions bodies the mock upstream got


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


class Upstream(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def _json(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        if self.path.rstrip("/").endswith("/models"):
            return self._json({"object": "list", "data": [{"id": "mock-coder", "object": "model", "owned_by": "devweft"}]})
        self._json({"error": "not found"}, 404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        if not self.path.rstrip("/").endswith("/chat/completions"):
            return self._json({"error": {"message": f"unexpected path {self.path}"}}, 404)
        RECEIVED.append(body)
        has_result = any(m.get("role") == "tool" for m in body.get("messages", []))
        usage = {"prompt_tokens": 12, "completion_tokens": 7, "total_tokens": 19}
        if not body.get("stream"):
            msg = ({"role": "assistant", "content": "README says Hello"} if has_result else
                   {"role": "assistant", "content": None, "tool_calls": [{"id": "call_1", "type": "function",
                    "function": {"name": "read_file", "arguments": json.dumps({"path": "README.md"})}}]})
            return self._json({"id": "cmpl-1", "object": "chat.completion", "created": int(time.time()), "model": "mock-coder",
                               "choices": [{"index": 0, "message": msg, "finish_reason": "stop" if has_result else "tool_calls"}],
                               "usage": usage})
        self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
        base = {"id": "cmpl-2", "object": "chat.completion.chunk", "created": int(time.time()), "model": "mock-coder"}
        deltas = [{"role": "assistant", "tool_calls": [{"index": 0, "id": "call_2", "type": "function",
                                                        "function": {"name": "read_file", "arguments": ""}}]},
                  {"tool_calls": [{"index": 0, "function": {"arguments": '{"pa'}}]},
                  {"tool_calls": [{"index": 0, "function": {"arguments": 'th": "READ'}}]},
                  {"tool_calls": [{"index": 0, "function": {"arguments": 'ME.md"}'}}]}]
        chunks = [dict(base, choices=[{"index": 0, "delta": d, "finish_reason": None}]) for d in deltas]
        chunks.append(dict(base, choices=[{"index": 0, "delta": {}, "finish_reason": "tool_calls"}]))
        chunks.append(dict(base, choices=[], usage=usage))
        for c in chunks:
            self.wfile.write(f"data: {json.dumps(c)}\n\n".encode()); self.wfile.flush()
        self.wfile.write(b"data: [DONE]\n\n"); self.wfile.flush()


def post(url, body, stream=False):
    req = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json",
                                 "anthropic-version": "2023-06-01", "x-api-key": "magpie"})
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read().decode()
    if not stream:
        return json.loads(raw)
    return [json.loads(l[6:]) for l in raw.splitlines() if l.startswith("data: ") and l[6:].strip() not in ("", "[DONE]")]


def main():
    results = []

    def check(name, cond, detail=""):
        results.append(bool(cond))
        print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"))

    up_port, gw_port = free_port(), free_port()
    srv = ThreadingHTTPServer(("127.0.0.1", up_port), Upstream)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    env = {k: v for k, v in os.environ.items() if not k.startswith(("ANTHROPIC", "OPENAI", "MAGPIE"))}
    env.update(HOME=SANDBOX, XDG_CONFIG_HOME=os.path.join(SANDBOX, ".config"), XDG_DATA_HOME=os.path.join(SANDBOX, ".local/share"),
               XDG_STATE_HOME=os.path.join(SANDBOX, ".local/state"), XDG_CACHE_HOME=os.path.join(SANDBOX, ".cache"),
               MAGPIE_ADDR=f"127.0.0.1:{gw_port}", MAGPIE_NO_STATS="1", MAGPIE_NO_INSTALL="1",
               MAGPIE_NO_SHORTCUT="1", MAGPIE_NO_ACCOUNTS="1", MAGPIE_NO_HANDOVER="1")
    add = subprocess.run([MAGPIE, "provider", "add", "mock", f"url=http://127.0.0.1:{up_port}/v1", "key=dummy-key",
                          "models=mock-coder"], env=env, capture_output=True, text=True, timeout=60)
    print("provider add:", add.returncode, (add.stdout + add.stderr).strip()[:300])
    log = open(os.path.join(SANDBOX, "serve.log"), "w")
    proc = subprocess.Popen([MAGPIE, "serve"], env=env, stdout=log, stderr=subprocess.STDOUT)
    try:
        gw = f"http://127.0.0.1:{gw_port}"
        for _ in range(150):
            try:
                urllib.request.urlopen(gw + "/v1/models", timeout=2).read(); break
            except Exception:
                time.sleep(0.2)
        models = json.loads(urllib.request.urlopen(gw + "/v1/models", timeout=5).read())
        ids = [m.get("id") for m in models.get("data", [])]
        model = next((i for i in ids if i and i.endswith("mock-coder")), None)
        check("gateway lists the mock model", model is not None, ids[:10])
        if not model:
            return 1

        # Turn 1: Anthropic request with a tool -> OpenAI upstream -> tool_use back.
        r1 = post(gw + "/v1/messages", {"model": model, "max_tokens": 256, "tools": [TOOL],
                                        "messages": [{"role": "user", "content": "Read README.md"}]})
        up = RECEIVED[-1] if RECEIVED else {}
        fn = (up.get("tools") or [{}])[0].get("function", {})
        check("A->O: tool sent as OpenAI function", (up.get("tools") or [{}])[0].get("type") == "function" and fn.get("name") == "read_file", up.get("tools"))
        check("A->O: input_schema kept as parameters", fn.get("parameters", {}).get("required") == ["path"], fn)
        check("A->O: user text forwarded", any("Read README.md" in json.dumps(m.get("content")) for m in up.get("messages", [])), up.get("messages"))
        tu = [b for b in r1.get("content", []) if b.get("type") == "tool_use"]
        check("O->A: tool_calls become tool_use", len(tu) == 1 and tu[0].get("name") == "read_file", r1)
        check("O->A: arguments parsed into input", tu and tu[0].get("input") == {"path": "README.md"}, tu)
        check("O->A: stop_reason tool_use", r1.get("stop_reason") == "tool_use", r1.get("stop_reason"))

        # Turn 2: tool_result goes back as an OpenAI tool message; final text returns.
        tid = tu[0]["id"] if tu else "missing"
        r2 = post(gw + "/v1/messages", {"model": model, "max_tokens": 256, "tools": [TOOL], "messages": [
            {"role": "user", "content": "Read README.md"},
            {"role": "assistant", "content": [{"type": "tool_use", "id": tid, "name": "read_file", "input": {"path": "README.md"}}]},
            {"role": "user", "content": [{"type": "tool_result", "tool_use_id": tid, "content": "# Hello"}]}]})
        up = RECEIVED[-1]
        asst = [m for m in up.get("messages", []) if m.get("role") == "assistant"]
        toolm = [m for m in up.get("messages", []) if m.get("role") == "tool"]
        check("A->O: prior tool_use sent as assistant tool_calls", asst and (asst[-1].get("tool_calls") or [{}])[0].get("function", {}).get("name") == "read_file", asst)
        call_id = asst and (asst[-1].get("tool_calls") or [{}])[0].get("id")
        check("A->O: tool_result sent as role=tool with matching id", toolm and toolm[0].get("tool_call_id") == call_id and "# Hello" in json.dumps(toolm[0].get("content")), toolm)
        txt = "".join(b.get("text", "") for b in r2.get("content", []) if b.get("type") == "text")
        check("O->A: final text and end_turn", txt == "README says Hello" and r2.get("stop_reason") == "end_turn", r2)

        # Turn 3: streaming, tool arguments split across deltas.
        ev = post(gw + "/v1/messages", {"model": model, "max_tokens": 256, "stream": True, "tools": [TOOL],
                                        "messages": [{"role": "user", "content": "Read README.md"}]}, stream=True)
        check("stream: upstream asked to stream", RECEIVED[-1].get("stream") is True, RECEIVED[-1].get("stream"))
        starts = [e for e in ev if e.get("type") == "content_block_start" and e.get("content_block", {}).get("type") == "tool_use"]
        check("stream: content_block_start tool_use read_file", len(starts) == 1 and starts[0]["content_block"].get("name") == "read_file", [e.get("type") for e in ev])
        partial = "".join(e["delta"].get("partial_json", "") for e in ev if e.get("type") == "content_block_delta" and e.get("delta", {}).get("type") == "input_json_delta")
        try:
            parsed = json.loads(partial)
        except Exception:
            parsed = None
        check("stream: input_json_delta reassembles arguments", parsed == {"path": "README.md"}, partial)
        md = [e for e in ev if e.get("type") == "message_delta"]
        check("stream: message_delta stop_reason tool_use", md and md[-1].get("delta", {}).get("stop_reason") == "tool_use", md)
        check("stream: message_stop sent", any(e.get("type") == "message_stop" for e in ev), [e.get("type") for e in ev][-3:])
    finally:
        proc.terminate()
        try:
            proc.wait(10)
        except subprocess.TimeoutExpired:
            proc.kill()
        srv.shutdown()
    print(f"\n{sum(results)}/{len(results)} checks passed; upstream received {len(RECEIVED)} requests")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
