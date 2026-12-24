// R-U02b outbound probe policy (design §5; ADR-041): HTTPS only (http only
// for kind=local loopback), DNS-resolved refusal of link-local/metadata/
// private/loopback results (except local), IP pinning (no TOCTOU
// re-resolution), no redirects, and no PROVIDER_ENV_VARS fallback for
// custom ids. Fake DNS/socket seams only — no real network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedAddress, createOutboundProbe } from './outbound-probe.ts';
import type { OutboundConnectFn } from './outbound-probe.ts';

// --- address classification ---

test('link-local and metadata addresses are refused (scenario: Private-address endpoint is refused)', () => {
  assert.equal(isBlockedAddress('169.254.169.254'), true);
  assert.equal(isBlockedAddress('169.254.1.1'), true);
  assert.equal(isBlockedAddress('fe80::1'), true);
});

test('private and loopback and unspecified addresses are refused for non-local kinds', () => {
  for (const ip of ['10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.1', '127.0.0.1', '0.0.0.0', '::1', 'fc00::1', 'fd12::1']) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
});

test('public addresses pass (v4 year-boundary 172.32 and 192.169 are public)', () => {
  for (const ip of ['8.8.8.8', '172.32.0.1', '192.169.0.1', '1.2.3.4', '2606:4700:4700::1111']) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

// R-U02b review item 2: the blocklist is allow-global-unicast-only. Hex
// mapped forms, NAT64, 6to4, multicast and every non-global range refuse.
test('non-global ranges are refused, incl. mapped/NAT64/6to4 forms (review item 2)', () => {
  const blocked = [
    '::ffff:7f00:1', '::ffff:a00:1', '::ffff:127.0.0.1', '::ffff:10.0.0.1',
    '0:0:0:0:0:ffff:7f00:1', '::127.0.0.1',
    '64:ff9b::a9fe:a9fe', '64:ff9b::10.0.0.1', '64:ff9b:1::1',
    '2002:0a00:0001::1', '2002:7f00:0001::1',
    'ff02::1', '224.0.0.1', '239.255.255.250', '240.0.0.1', '255.255.255.255',
    '198.18.0.1', '198.19.255.255', '192.0.0.1', '192.0.0.170', '192.0.2.1',
    '198.51.100.1', '203.0.113.1', '100::1', '2001:db8::1', '2001::1',
    '2001:2::1', '2001:10::1', '[::1]', '[fe80::1]', '::',
    // Review item 2: IPv4-compatible ::/96 and IPv4-translated ::ffff:0:0/96
    // embedding a non-global quad are refused (hex and dotted forms); the
    // unspecified :: is refused above. A PUBLIC embedded quad passes (below).
    '::7f00:1', '::a00:1', '::a9fe:a9fe', '::ffff:0:7f00:1', '::ffff:0:a00:1',
    '::ffff:0:169.254.169.254',
  ];
  for (const ip of blocked) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
  const allowed = [
    '8.8.8.8', '93.184.216.34', '172.32.0.1', '192.169.0.1',
    '198.20.0.1', '192.0.1.1', '223.255.255.254',
    '2606:4700:4700::1111', '2001:4860:4860::8888', '[2606:4700:4700::1111]',
    // Review item 2: transition forms embedding a PUBLIC quad pass — the
    // embedded IPv4(), never the v6 prefix, decides these ranges.
    '::808:808', '::5db8:d822', '::ffff:0:808:808', '::8.8.8.8',
  ];
  for (const ip of allowed) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

test('unparsable addresses fail closed', () => {
  for (const ip of ['', 'not-an-ip', '999.1.1.1', '::ffff:zzzz']) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
});

// --- probe behaviour over fake seams ---

interface FakeCall {
  ip: string;
  port: number;
  path: string;
  headers: Record<string, string>;
}

function fakeConnect(result: { status: number; body?: unknown }) {
  const calls: FakeCall[] = [];
  const connect: OutboundConnectFn = async (input) => {
    calls.push({ ip: input.ip, port: input.port, path: input.path, headers: input.headers });
    return { status: result.status, body: result.body ?? null };
  };
  return { connect, calls };
}

test('https-only: plain http to a public host is refused before any connection', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['8.8.8.8'], connect });
  const res = await probe.getJson('http://api.example.com/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 0);
  assert.match((res as { detail: string }).detail, /must use https/);
  assert.equal(calls.length, 0);
  // A loopback http URL names the fix instead of reading as "could not reach".
  const local = await probe.getJson('http://127.0.0.1:11434/v1/models', { timeoutMs: 1000 });
  assert.match((local as { detail: string }).detail, /this machine; register it with kind "Local server"/);
  assert.equal(calls.length, 0);
});

test('DNS resolving to metadata IP is refused, no connection attempted (scenario: Private-address endpoint is refused)', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['169.254.169.254'], connect });
  const res = await probe.getJson('https://evil.example.com/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 0);
  const detail = res !== null && 'detail' in res ? res.detail : '';
  assert.match(detail, /169\.254\.169\.254/);
  assert.match(detail, /link-local|metadata/);
  assert.equal(calls.length, 0);
});

test('loopback resolution is refused for custom/known kinds', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['127.0.0.1'], connect });
  const res = await probe.getJson('https://sneaky.example.com/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 0);
  assert.equal(calls.length, 0);
});

test('mixed DNS answers: any blocked address refuses the whole probe', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['8.8.8.8', '10.1.2.3'], connect });
  const res = await probe.getJson('https://mixed.example.com/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 0);
  assert.equal(calls.length, 0);
});

test('a clean public resolution is pinned: the connection goes to the resolved IP', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [{ id: 'm1' }] } });
  const probe = createOutboundProbe({ resolve: async () => ['93.184.216.34'], connect });
  const res = await probe.getJson('https://api.example.com/v1/models', { timeoutMs: 1000, headers: { authorization: 'Bearer x' } });
  assert.equal(res?.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.ip, '93.184.216.34');
  assert.equal(calls[0]?.port, 443);
  assert.equal(calls[0]?.path, '/v1/models');
  // Review item 3: Host names the original authority; the default HTTPS
  // port is omitted, the servername seam carries the bare hostname.
  assert.equal(calls[0]?.headers['host'], 'api.example.com');
  assert.equal(calls[0]?.headers['__dw_servername'], 'api.example.com');
});

test('a non-default port rides in the Host header (review item 3)', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['93.184.216.34'], connect });
  const res = await probe.getJson('https://api.example.com:8443/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 200);
  assert.equal(calls[0]?.headers['host'], 'api.example.com:8443');
  assert.equal(calls[0]?.port, 8443);
});

test('a public IPv6 literal base URL works: brackets stripped before lookup (review item 2)', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['2606:4700:4700::1111'], connect });
  const res = await probe.getJson('https://[2606:4700:4700::1111]/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 200);
  assert.equal(calls[0]?.ip, '2606:4700:4700::1111');
  assert.equal(calls[0]?.headers['__dw_servername'], '2606:4700:4700::1111');
});

// R-U02b re-review item 3: IPv6 literals keep their brackets in the Host
// header (`[2606:4700::1111]:8443`); SNI (servername) stays the bare address.
test('IPv6 Host header is bracketed, with the port when non-default (re-review item 3)', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({ resolve: async () => ['2606:4700:4700::1111'], connect });
  const ported = await probe.getJson('https://[2606:4700:4700::1111]:8443/v1/models', { timeoutMs: 1000 });
  assert.equal(ported?.status, 200);
  assert.equal(calls[0]?.headers['host'], '[2606:4700:4700::1111]:8443');
  assert.equal(calls[0]?.headers['__dw_servername'], '2606:4700:4700::1111');
  await probe.getJson('https://[2606:4700:4700::1111]/v1/models', { timeoutMs: 1000 });
  assert.equal(calls[1]?.headers['host'], '[2606:4700:4700::1111]');
});

test('3xx answers are surfaced, never followed (scenario: Redirect is not followed)', async () => {
  const { connect, calls } = fakeConnect({ status: 302, body: null });
  const probe = createOutboundProbe({ resolve: async () => ['93.184.216.34'], connect });
  const res = await probe.getJson('https://api.example.com/v1/models', { timeoutMs: 1000 });
  assert.equal(res?.status, 302);
  assert.equal(calls.length, 1);
});

test('kind=local permits the loopback http probe only for loopback URLs (scenario: Local kind permits loopback http)', async () => {
  const { connect, calls } = fakeConnect({ status: 200, body: { data: [] } });
  const probe = createOutboundProbe({
    resolve: async () => ['127.0.0.1'],
    connect,
    loopbackProbe: {
      getJson: async () => ({ status: 200, body: { models: [] } }),
    },
  });
  const local = await probe.getJson('http://127.0.0.1:11434/v1/models', { timeoutMs: 1000, kind: 'local' });
  assert.equal(local?.status, 200);
  assert.equal(calls.length, 0); // went through the loopback probe, never the outbound path
  // The same URL as a custom kind is refused outright.
  const custom = await probe.getJson('http://127.0.0.1:11434/v1/models', { timeoutMs: 1000, kind: 'custom' });
  assert.equal(custom?.status, 0); // refused, with a reason that names the "Local server" kind
  assert.match((custom as { detail: string }).detail, /Local server/);
});

// --- custom-declared models become unpriced listing evidence ---

import { customModelEntries } from './outbound-probe.ts';

test('customModelEntries: no cost, not listed-routed without overlay (unknown price)', () => {
  const entries = customModelEntries('acme', ['m1', 'm2']);
  assert.deepEqual(entries.map((e) => [e.provider, e.model]), [['acme', 'm1'], ['acme', 'm2']]);
  for (const e of entries) {
    assert.equal('cost' in e.entry, false, 'no stated cost');
    assert.equal(e.listed, true);
    assert.equal(e.source, 'custom');
  }
});
