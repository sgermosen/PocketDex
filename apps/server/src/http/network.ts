/** Network addresses are only used cut short: enough to slow down an attacker, too little to know a household. */
import { BlockList, isIPv4, isIPv6 } from 'node:net';

/** First three numbers of IPv4, first 48 bits of IPv6. */
export function shortAddress(ip: string): string {
  const plain = ip.toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (isIPv4(plain)) return `${plain.split('.').slice(0, 3).join('.')}.0/24`;
  if (!isIPv6(plain)) return 'unknown';
  const [head = '', tail] = plain.replace(/%.*$/, '').split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array<string>(Math.max(0, zeros)).fill('0'), ...right];
  return `${groups
    .slice(0, 3)
    .map((g) => Number.parseInt(g || '0', 16).toString(16))
    .join(':')}::/48`;
}

/** Addresses that only machines of the same network can have. */
const PRIVATE = new BlockList();
for (const [net, prefix] of [
  ['127.0.0.0', 8],
  ['10.0.0.0', 8],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
  ['169.254.0.0', 16],
] as const)
  PRIVATE.addSubnet(net, prefix);
for (const [net, prefix] of [
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
] as const)
  PRIVATE.addSubnet(net, prefix, 'ipv6');

/**
 * Believes X-Forwarded-For only from so many reverse proxies in a private network. A phone that reaches the server
 * directly has a public address, so it cannot pretend to be somebody else.
 */
export const trustHops =
  (proxies: number) =>
  (address: string, hop: number): boolean => {
    const plain = address.replace(/^::ffff:(?=\d+\.)/i, '');
    return hop < proxies && PRIVATE.check(plain, isIPv4(plain) ? 'ipv4' : 'ipv6');
  };
