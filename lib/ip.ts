import { BlockList, isIP } from 'net';

/**
 * IP address helpers for the network tools (server-side: uses Node's net module).
 */

// Most specific ranges first; the first match wins
const RANGES: [string, string, string][] = [
  // [CIDR, label, explanation]
  ['0.0.0.0/8', 'Unspecified / "this network"', 'Not routable; used as a placeholder address.'],
  ['127.0.0.0/8', 'Loopback', 'Always refers to the same computer (localhost).'],
  ['10.0.0.0/8', 'Private (RFC 1918)', 'Used inside home and company networks; not reachable from the internet.'],
  ['172.16.0.0/12', 'Private (RFC 1918)', 'Used inside home and company networks; not reachable from the internet.'],
  ['192.168.0.0/16', 'Private (RFC 1918)', 'Used inside home and company networks; not reachable from the internet.'],
  ['100.64.0.0/10', 'Carrier-grade NAT (RFC 6598)', 'Shared address space used by internet providers in front of customers.'],
  ['169.254.0.0/16', 'Link-local', 'Self-assigned when no DHCP server answers; only valid on the local link.'],
  ['192.0.2.0/24', 'Documentation (TEST-NET-1)', 'Reserved for examples in documentation; never used on the internet.'],
  ['198.51.100.0/24', 'Documentation (TEST-NET-2)', 'Reserved for examples in documentation; never used on the internet.'],
  ['203.0.113.0/24', 'Documentation (TEST-NET-3)', 'Reserved for examples in documentation; never used on the internet.'],
  ['198.18.0.0/15', 'Benchmarking (RFC 2544)', 'Reserved for network performance testing.'],
  ['224.0.0.0/4', 'Multicast', 'Delivers packets to a group of listeners rather than one host.'],
  ['255.255.255.255/32', 'Broadcast', 'Sent to every host on the local network.'],
  ['240.0.0.0/4', 'Reserved (future use)', 'Reserved by IANA; not used on the internet.'],
  ['::/128', 'Unspecified', 'The IPv6 "no address" placeholder.'],
  ['::1/128', 'Loopback', 'Always refers to the same computer (localhost).'],
  ['fc00::/7', 'Unique local (private)', 'IPv6 equivalent of private addresses; not routed on the internet.'],
  ['fe80::/10', 'Link-local', 'Automatically assigned; only valid on the local link.'],
  ['ff00::/8', 'Multicast', 'Delivers packets to a group of listeners rather than one host.'],
  ['2001:db8::/32', 'Documentation', 'Reserved for examples in documentation; never used on the internet.'],
];

const lists = RANGES.map(([cidr, label, note]) => {
  const [addr, prefix] = cidr.split('/');
  const list = new BlockList();
  list.addSubnet(addr, Number(prefix), isIP(addr) === 6 ? 'ipv6' : 'ipv4');
  return { list, label, note, family: isIP(addr) === 6 ? 'ipv6' : 'ipv4' };
});

export interface IpClass {
  label: string;
  note: string;
  isPublic: boolean;
}

export function classifyIp(ip: string): IpClass {
  const family = isIP(ip) === 6 ? 'ipv6' : 'ipv4';
  // IPv4-mapped IPv6 (::ffff:1.2.3.4) is classified as its IPv4 address
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (mapped) return classifyIp(mapped);
  for (const r of lists) {
    if (r.family === family && r.list.check(ip, family)) return { label: r.label, note: r.note, isPublic: false };
  }
  return { label: 'Public', note: 'A globally routable internet address.', isPublic: true };
}

export function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => acc * 256 + Number(octet), 0);
}

/** Full 8-group form of an IPv6 address: 2001:db8::1 -> 2001:0db8:0000:...:0001 */
export function expandIpv6(ip: string): string {
  let address = ip.toLowerCase();
  // Embedded IPv4 tail (::ffff:1.2.3.4)
  const v4 = address.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (v4) {
    const n = ipv4ToInt(v4);
    address = address.replace(v4, `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  const [head, tail = ''] = address.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  const missing = address.includes('::') ? 8 - headParts.length - tailParts.length : 0;
  return [...headParts, ...Array(missing).fill('0'), ...tailParts].map((g) => g.padStart(4, '0')).join(':');
}

/** Reverse-DNS (PTR) query name for an IP */
export function reverseName(ip: string): string {
  if (isIP(ip) === 4) return ip.split('.').reverse().join('.') + '.in-addr.arpa';
  return expandIpv6(ip).replace(/:/g, '').split('').reverse().join('.') + '.ip6.arpa';
}

/** Human-readable duration for DNS TTLs */
export function formatTtl(seconds: number | undefined): string {
  if (seconds === undefined) return '—';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${+(seconds / 3600).toFixed(1)} h`;
  return `${+(seconds / 86400).toFixed(1)} d`;
}
