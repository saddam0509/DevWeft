// Outbound probe for registered custom/known endpoints (R-U02b, design §5;
// ADR-041 decision 5): the ONLY network path that may contact a
// user-registered non-loopback endpoint, and only on an explicit test.
// Policy: HTTPS only; DNS resolved here, link-local/metadata/private/
// loopback (and a mixed answer containing any of them) refused, and the
// resolved IP pinned for the connection (no TOCTOU re-resolution by
// `node:https` with a hostname); no redirects are followed (a 3xx is
// returned as its status). `kind=local` loopback http stays on the existing
// loopback probe. Production seams default to `node:dns` +
// `node:https`; tests inject fakes — no real network in tests.
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { createLoopbackHttpProbe } from './detect.ts';
import type { HttpProbe, HttpProbeResult } from './types.ts';

/** One pinned-IP connection: the socket target is the resolved IP, never a re-resolved hostname. */
export interface OutboundConnectInput {
  ip: string;
  port: number;
  path: string;
  headers: Record<string, string>;
  timeoutMs: number;
}

/** Connect seam: resolves `null` when unreachable/timeout. */
export type OutboundConnectFn = (input: OutboundConnectInput) => Promise<HttpProbeResult | null>;

/** DNS seam: resolve a hostname to all addresses (v4+v6), or `[]` when unresolvable. */
export type DnsResolveFn = (hostname: string) => Promise<string[]>;

export interface OutboundProbeOptions {
  resolve?: DnsResolveFn;
  connect?: OutboundConnectFn;
  /** Loopback probe for `kind=local` (defaults to the production loopback probe). */
  loopbackProbe?: HttpProbe;
}

/** A probe refusal rides the normal result shape: status 0 + named detail. */
export interface RefusedProbeResult {
  status: 0;
  body: null;
  detail: string;
}

type OutboundProbeResult = HttpProbeResult | RefusedProbeResult;

interface OutboundProbeOpts {
  timeoutMs: number;
  headers?: Record<string, string>;
  /** Registered record kind; only `local` may use the loopback probe. */
  kind?: string;
}

/**
 * The outbound probe seam: an `HttpProbe` plus the registered-kind
 * discriminator the policy needs. `getJson` honours the `HttpProbe`
 * contract (null = unreachable/refused-by-policy with nothing to say);
 * policy refusals that name an address class return status 0 + detail so
 * the connection tester can quote them without echoing any secret.
 */
export interface OutboundProbe extends HttpProbe {
  getJson(url: string, opts: OutboundProbeOpts): Promise<HttpProbeResult | RefusedProbeResult | null>;
}

/**
 * Every non-global-unicast range (RFC 6890 / IANA special-purpose,
 * R-U02b review item 3). The outbound probe allows ONLY global unicast:
 * an address outside those ranges passes; anything inside is refused.
 * Built once as a `node:net` BlockList.
 */
function buildBlockedList(): BlockList {
  const list = new BlockList();
  // IPv4 non-global ranges.
  const v4: Array<[string, number]> = [
    ['0.0.0.0', 8], // "this host" / unspecified
    ['10.0.0.0', 8], // private (RFC1918)
    ['100.64.0.0', 10], // shared address space (CGNAT)
    ['127.0.0.0', 8], // loopback
    ['169.254.0.0', 16], // link-local (incl. cloud metadata 169.254.169.254)
    ['172.16.0.0', 12], // private (RFC1918)
    ['192.0.0.0', 24], // IETF special-purpose (incl. 192.0.0.0/29, 192.0.0.170/171 NAT64 well-known)
    ['192.0.2.0', 24], // TEST-NET-1 documentation
    ['192.88.99.0', 24], // 6to4 relay anycast (deprecated)
    ['192.168.0.0', 16], // private (RFC1918)
    ['198.18.0.0', 15], // benchmarking
    ['198.51.100.0', 24], // TEST-NET-2 documentation
    ['203.0.113.0', 24], // TEST-NET-3 documentation
    ['224.0.0.0', 4], // multicast
    ['240.0.0.0', 4], // reserved (incl. 255.255.255.255 limited broadcast)
  ];
  for (const [network, prefix] of v4) list.addSubnet(network, prefix, 'ipv4');
  // IPv6 non-global ranges. `::/96` (IPv4-compatible) and `::ffff:0:0/96`
  // (IPv4-translated) are judged by `isIpv6TransitionBlocked` below instead
  // of the BlockList: Node's BlockList mangles `::ffff:0:0/96` into an
  // IPv4 `0.0.0.0/0` match that refuses every IPv4 address (review item 2).
  const v6: Array<[string, number]> = [
    ['64:ff9b::', 96], // NAT64 well-known prefix (embeds an IPv4)
    ['64:ff9b:1::', 48], // NAT64 local-use
    ['100::', 64], // discard-only
    ['2001::', 32], // Teredo (embeds an IPv4)
    ['2001:2::', 48], // benchmarking
    ['2001:db8::', 32], // documentation
    ['2001:10::', 28], // ORCHIDv2 (deprecated prefix in the registry)
    ['2002::', 16], // 6to4 (embeds an IPv4)
    ['fc00::', 7], // unique-local
    ['fe80::', 10], // link-local
    ['ff00::', 8], // multicast
  ];
  for (const [network, prefix] of v6) list.addSubnet(network, prefix, 'ipv6');
  return list;
}

const BLOCKED = buildBlockedList();

/**
 * Expand an IPv6 literal to its eight 16-bit groups, or `null` when it is
 * not a plain IPv6 address (dotted tails are normalised before this).
 */
function ipv6Groups(ip: string): number[] | null {
  const lower = ip.toLowerCase();
  if (lower.includes('.')) return null; // dotted tail: handled by the v4 rules
  const halves = lower.split('::');
  if (halves.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (side === '') return [];
    const groups = side.split(':').map((g) => parseInt(g, 16));
    return groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
  };
  const left = parseSide(halves[0] as string);
  if (left === null) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const right = parseSide(halves[1] as string);
  if (right === null) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  return [...left, ...Array<number>(missing).fill(0), ...right];
}

/**
 * The IPv6 transition ranges Node's `BlockList` cannot hold (see
 * `buildBlockedList`): IPv4-compatible `::/96`, IPv4-mapped `::ffff:0:0/96`
 * (groups `0,0,0,0,0,ffff` + quad — mostly normalised to a dotted quad
 * before here, this catches any form that slips through) and
 * IPv4-translated `::ffff:0:0:0/96` (groups `0,0,0,0,ffff,0` + quad).
 * All embed an IPv4 in the low 32 bits, so the embedded address decides:
 * a private/loopback/metadata quad is refused, a public one passes —
 * except the unspecified `::` itself, which always refuses.
 */
function isIpv6TransitionBlocked(ip: string): boolean {
  const groups = ipv6Groups(ip);
  if (groups === null) return false;
  const head = groups.slice(0, 6);
  const compatible = head.every((g) => g === 0);
  const mapped = head[0] === 0 && head[1] === 0 && head[2] === 0 && head[3] === 0 && head[4] === 0 && head[5] === 0xffff;
  const translated = head[0] === 0 && head[1] === 0 && head[2] === 0 && head[3] === 0 && head[4] === 0xffff && head[5] === 0;
  if (!compatible && !mapped && !translated) return false;
  if (compatible && groups.every((g) => g === 0)) return true; // `::` unspecified
  const hi = groups[6] as number;
  const lo = groups[7] as number;
  const quad = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  return BLOCKED.check(quad, 'ipv4');
}

/**
 * Normalise an address for classification: strip IPv6 brackets, expand a
 * hex IPv4-mapped form (`::ffff:7f00:1`) to its dotted quad, and expand a
 * dotted mapped/compatible tail. Returns the dotted quad for mapped forms
 * so the IPv4 blocklist decides; otherwise the (bracket-stripped) input.
 */
function normalizeAddress(ip: string): string {
  let s = ip.trim();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  const lower = s.toLowerCase();
  // Hex mapped: ::ffff:7f00:1 or 0:0:0:0:0:ffff:7f00:1
  const hexMapped = /^(?:::ffff:|0:0:0:0:0:ffff:)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(lower);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1] as string, 16);
    const lo = parseInt(hexMapped[2] as string, 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  // Dotted mapped/compatible tail: ::ffff:127.0.0.1, ::127.0.0.1,
  // 0:0:0:0:0:ffff:127.0.0.1, 64:ff9b::10.0.0.1 (prefix decides for NAT64;
  // the tail form still classifies by its embedded IPv4 where checkable).
  // Dotted mapped/compatible tail (`::ffff:127.0.0.1`, `::127.0.0.1`,
  // `64:ff9b::10.0.0.1`): the IPv4 blocklist decides by the embedded quad —
  // except NAT64, whose prefix is blocked outright regardless of the tail.
  const dotted = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(lower);
  if (dotted && lower.includes(':')) {
    if (lower.startsWith('64:ff9b::') || lower.startsWith('64:ff9b:1:')) return lower;
    return dotted[1] as string;
  }
  return s;
}

/** True for an address the outbound probe must refuse (non-local kinds). */
export function isBlockedAddress(ip: string): boolean {
  const normalized = normalizeAddress(ip);
  const kind = isIP(normalized);
  if (kind === 4) return BLOCKED.check(normalized, 'ipv4');
  if (kind === 6) return isIpv6TransitionBlocked(normalized) || BLOCKED.check(normalized, 'ipv6');
  return true; // unparsable ⇒ fail closed
}

/** Human name for a blocked class, for the refusal detail (address only, never a secret). */
function blockedClass(ip: string): string {
  const normalized = normalizeAddress(ip);
  const kind = isIP(normalized);
  if (kind === 4) {
    const [a, b] = normalized.split('.').map(Number);
    if (a === 169 && b === 254) return 'link-local/metadata address';
    if (a === 127) return 'loopback address';
    if (a === 10 || (a === 172 && (b ?? 0) >= 16 && (b ?? 0) <= 31) || (a === 192 && b === 168) || (a === 100 && (b ?? 0) >= 64 && (b ?? 0) <= 127)) return 'private address';
    if (a !== undefined && a >= 224) return 'multicast/reserved address';
    return 'non-global address';
  }
  if (kind === 6) {
    const lower = normalized.toLowerCase();
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return 'link-local address';
    if (lower.startsWith('fc') || lower.startsWith('fd')) return 'private address';
    if (lower === '::1') return 'loopback address';
    if (lower.startsWith('ff')) return 'multicast address';
    if (lower.startsWith('64:ff9b') || lower.startsWith('2002:') || lower.startsWith('2001:')) return 'transition-mechanism address';
    return 'non-global address';
  }
  return 'blocked address';
}

async function defaultResolve(hostname: string): Promise<string[]> {
  try {
    const rows = await lookup(hostname, { all: true });
    return rows.map((r) => r.address);
  } catch {
    return [];
  }
}

function defaultConnect(input: OutboundConnectInput): Promise<HttpProbeResult | null> {
  return new Promise((resolve) => {
    // Pinned IP: `host` (the socket target) is the resolved IP only;
    // `servername` carries the original hostname for TLS SNI + certificate
    // verification, and the Host header (set by the caller) names the
    // original authority. A dedicated Agent with `agent: true` semantics
    // off — `agent: false` creates a one-off agent, so no environment
    // proxy (HTTP(S)_PROXY) can ever intervene between the pin and the
    // socket; proxies would defeat the IP pinning entirely.
    const { ip, port, path, headers, timeoutMs } = input;
    const servername = headers['__dw_servername'];
    const cleanHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (k !== '__dw_servername') cleanHeaders[k] = v;
    }
    let settled = false;
    const finish = (value: HttpProbeResult | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      resolve(value);
    };
    const req = https.request(
      { host: ip, port, path, headers: cleanHeaders, servername, timeout: timeoutMs, agent: false },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > 1_048_576) {
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let body: unknown = null;
          try {
            body = JSON.parse(text) as unknown;
          } catch {
            body = null;
          }
          finish({ status: res.statusCode ?? 0, body });
        });
        res.on('error', () => finish(null));
      },
    );
    // Overall deadline on top of the idle (socket inactivity) timeout: a
    // slow-drip response that keeps the socket busy past `timeoutMs`
    // overall still ends here.
    const deadline = setTimeout(() => {
      req.destroy();
      finish(null);
    }, timeoutMs);
    req.on('error', () => finish(null));
    req.on('timeout', () => {
      req.destroy();
      finish(null);
    });
    req.end();
  });
}

/**
 * Create the outbound probe (design §5). The probe refuses (status 0 +
 * detail, no connection) when: the URL is not https (and not a
 * `kind=local` loopback http URL), DNS yields no address, or ANY resolved
 * address is blocked. A 3xx is returned verbatim — never followed. An
 * unparseable URL or a timeout/unreachable socket is `null` (the tester
 * words it as unreachable).
 */
export function createOutboundProbe(options: OutboundProbeOptions = {}): OutboundProbe {
  const resolve = options.resolve ?? defaultResolve;
  const connect = options.connect ?? defaultConnect;
  const loopbackProbe = options.loopbackProbe ?? createLoopbackHttpProbe();

  return {
    async getJson(url: string, opts: OutboundProbeOpts): Promise<OutboundProbeResult | null> {
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return null;
      }
      // kind=local: the existing loopback probe only, and only for a
      // loopback http URL (it refuses everything else itself).
      if (opts.kind === 'local') {
        return loopbackProbe.getJson(url, { timeoutMs: opts.timeoutMs, headers: opts.headers ?? {} });
      }
      if (parsed.protocol !== 'https:') {
        // A named refusal, not null: null reads as "could not reach" and hides the real reason.
        const local = /^(localhost|127\.[0-9.]+|\[::1\])$/i.test(parsed.hostname);
        return {
          status: 0,
          body: null,
          detail: local
            ? `refused: ${parsed.hostname} is this machine; register it with kind "Local server" (custom and known endpoints must use https)`
            : 'refused: custom and known endpoints must use https',
        };
      }
      // URL hostnames keep IPv6 brackets (`[::1]`); strip them so IP
      // literals and DNS lookups see the bare address, and so a public
      // IPv6 literal works as a base URL.
      const hostname = parsed.hostname.startsWith('[') && parsed.hostname.endsWith(']')
        ? parsed.hostname.slice(1, -1)
        : parsed.hostname;
      const port = parsed.port === '' ? 443 : Number(parsed.port);
      const addresses = isIP(hostname) ? [hostname] : await resolve(hostname);
      if (addresses.length === 0) return null;
      for (const ip of addresses) {
        if (isBlockedAddress(ip)) {
          return {
            status: 0,
            body: null,
            detail: `refused: ${hostname} resolves to a ${blockedClass(ip)} (${ip})`,
          };
        }
      }
      const ip = addresses[0] as string;
      const path = `${parsed.pathname}${parsed.search}`;
      // Host header names the ORIGINAL authority (hostname, plus the port
      // when it is not the HTTPS default) — the socket still goes to the
      // pinned IP, and `servername` still carries the hostname for SNI.
      // IPv6 literals keep their brackets in the Host header (review
      // item 3: `[2606:4700::1111]:8443`); SNI stays the bare address.
      const hostForHeader = isIP(hostname) === 6 ? `[${hostname}]` : hostname;
      const hostHeader = port === 443 ? hostForHeader : `${hostForHeader}:${port}`;
      return connect({
        ip,
        port,
        path,
        headers: { ...opts.headers, host: hostHeader, __dw_servername: hostname },
        timeoutMs: opts.timeoutMs,
      });
    },
  };
}

/** One custom-declared model as unpriced listing evidence (design §5). */
export interface CustomModelEvidence {
  provider: string;
  model: string;
  /** Unpriced by construction: no `cost` field — price class stays `unknown`. */
  entry: Record<string, unknown>;
  listed: true;
  source: 'custom';
}

/**
 * Map a create-body `models[]` declaration to listing evidence: listed,
 * source `custom`, and deliberately unpriced (no cost) so free-only keeps
 * it ineligible until a human attests `0/0` through the reviewed overlay.
 */
export function customModelEntries(providerId: string, models: readonly string[]): CustomModelEvidence[] {
  return models.map((model) => ({
    provider: providerId,
    model,
    entry: {},
    listed: true as const,
    source: 'custom' as const,
  }));
}
