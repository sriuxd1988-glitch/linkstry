import { describe, expect, it } from 'vitest';
import { processors as security, pwnedCount, uuidv7, inspectUuid, crc32, matchExpected } from '@/lib/processors/modules/security';
import { processors as units, feetInches, pace, formatNumber } from '@/lib/processors/modules/units';
import { unitsCatalog } from '@/prisma/catalog/units';
import { run, fail } from './helpers';

describe('security tools', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(security, slug, input);

  it('password strength', async () => {
    const weak = await go('password-strength-test', { text: 'password1' });
    expect(weak.stats.Strength).toBe('Very weak');
    expect(weak.stats['Offline, fast hash like MD5 (10 billion/second)']).toBe('instantly');
    const seq = await go('password-strength-test', { text: 'abc12345' });
    expect(seq.table.rows.find((r: string[]) => r[0].startsWith('No sequences'))[1]).toBe('✗ Fail');
    for (const pw of ['Summer2024!', 'P@ssw0rd123', 'Monkey99']) {
      const d = await go('password-strength-test', { text: pw });
      expect(['Very weak', 'Weak'], pw).toContain(d.stats.Strength);
      expect(d.table.rows.find((r: string[]) => r[0] === 'Not based on a common word')[1]).toBe('✗ Fail');
    }
    const strong = await go('password-strength-test', { text: 'T7#qL9!vRz2@wXp4' });
    expect(strong.stats.Strength).toBe('Very strong');
    expect(strong.table.rows.every((r: string[]) => r[1] === '✓ Pass')).toBe(true);
  });

  it('md5 and sha', async () => {
    expect((await go('md5-generator', { text: 'The quick brown fox jumps over the lazy dog' })).result).toBe('9e107d9d372bb6826bd81d3542a419d6');
    expect((await go('md5-generator', { text: 'abc', uppercase: true })).result).toBe('900150983CD24FB0D6963F7D28E17F72');
    const rows = Object.fromEntries((await go('sha-generator', { text: 'abc' })).table.rows);
    expect(rows['SHA-1']).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(rows['SHA-256']).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(rows['SHA-384']).toBe('cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
  });

  it('bcrypt hash and verify', async () => {
    const hash = (await go('bcrypt-generator', { text: 'secret', rounds: 4 })).result;
    expect(hash).toMatch(/^\$2a\$04\$.{53}$/);
    expect((await go('bcrypt-generator', { text: 'secret', operation: 'verify', hash })).match).toBe(true);
    expect((await go('bcrypt-generator', { text: 'wrong', operation: 'verify', hash })).match).toBe(false);
    expect(await fail(security, 'bcrypt-generator', { text: 'x', operation: 'verify', hash: 'nope' })).toMatch(/valid bcrypt hash/);
    expect(await fail(security, 'bcrypt-generator', { text: 'x', rounds: 20 })).toMatch(/too slow/);
  });

  it('uuid', async () => {
    const ids = (await go('uuid-generator', { count: 3 })).result.split('\n');
    expect(ids).toHaveLength(3);
    ids.forEach((id: string) => expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
    expect((await go('uuid-generator', { count: 1, hyphens: false, uppercase: true, braces: true })).result).toMatch(/^\{[0-9A-F]{32}\}$/);
  });
});

describe('Security & Hashing deep dive', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(security, slug, input);
  const fox = 'The quick brown fox jumps over the lazy dog';

  it('hash generator: all algorithms, CRC32, formats, files and checksums', async () => {
    const d = await go('hash-generator', { text: fox });
    const rows = Object.fromEntries(d.table.rows.map((r: string[]) => [r[0], r[1]]));
    expect(rows.MD5).toBe('9e107d9d372bb6826bd81d3542a419d6');
    expect(rows['SHA-256']).toBe('d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592');
    expect(rows.CRC32).toBe('414fa339');
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(d.stats.Input).toBe('43 characters');
    expect((await go('hash-generator', { text: 'é' })).stats.Input).toBe('1 character (2 bytes UTF-8)');
    const b64 = Object.fromEntries((await go('hash-generator', { text: 'abc', format: 'base64' })).table.rows.map((r: string[]) => [r[0], r[1]]));
    expect(b64['SHA-256']).toBe('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
    const file = await go('hash-generator', { fileData: 'data:text/plain;base64,YWJj', fileName: 'abc.txt', expected: 'SHA256: BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD' });
    expect(file.stats.Input).toBe('abc.txt (3 bytes)');
    expect(file.stats['Checksum check']).toBe('✓ Matches SHA-256');
    expect((await go('hash-generator', { text: 'abd', expected: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' })).stats['Checksum check']).toMatch(/^✗ No match/);
    expect(await fail(security, 'hash-generator', {})).toMatch(/text or open a file/);
  });

  it('HMAC with MD5 and SHA (RFC test vectors)', async () => {
    const d = await go('hash-generator', { text: fox, hmacKey: 'key' });
    const rows = Object.fromEntries(d.table.rows.map((r: string[]) => [r[0], r[1]]));
    expect(rows['HMAC-MD5']).toBe('80070713463e7749b90c2dc24911e275');
    expect(rows['HMAC-SHA-256']).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
    expect(rows['HMAC-CRC32']).toBeUndefined();
    expect(d.stats.Mode).toBe('HMAC (keyed hash)');
    expect(matchExpected('  80070713 463E7749 b90c2dc24911e275 ', [{ alg: 'MD5', bytes: new Uint8Array(Buffer.from('80070713463e7749b90c2dc24911e275', 'hex')) }])).toBe('MD5');
  });

  it('md5 per line and sha formats', async () => {
    const lines = await go('md5-generator', { text: 'a\nb', perLine: true });
    expect(lines.table.rows).toEqual([['a', '0cc175b9c0f1b6a831c399e269772661'], ['b', '92eb5ffee6ae2fec3ad71c777531578f']]);
    expect(lines.stats.Security).toMatch(/broken/);
    expect((await go('md5-generator', { text: 'abc', format: 'HEX' })).result).toBe('900150983CD24FB0D6963F7D28E17F72');
    expect((await go('sha-generator', { text: 'abc', uppercase: true })).table.rows[1][1]).toBe('BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
  });

  it('password strength: dates, tips, attack scenarios and breaches', async () => {
    const d = await go('password-strength-test', { text: 'Rover1987' });
    expect(d.table.rows.find((r: string[]) => r[0] === 'No years or dates')[1]).toBe('✗ Fail');
    expect(d.stats['How to improve']).toMatch(/Avoid years and dates/);
    expect(d.stats['Online, rate-limited (100/hour)']).toBeTruthy();
    const strong = await go('password-strength-test', { text: 'T7#qL9!vRz2@wXp4' });
    expect(strong.stats['How to improve']).toBeUndefined();
    const fake = (async () => ({ ok: true, text: async () => '0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:9659365\r\nFFFFF:0' })) as unknown as typeof fetch;
    expect(await pwnedCount('password', fake)).toBe(9659365);
    expect(await pwnedCount('not-in-the-fake-list', fake)).toBe(0);
  });

  it('password generator: random, look-alikes, passphrases and PINs', async () => {
    const r = await go('random-password-generator', { length: 40, count: 20, excludeSimilar: true, excludeAmbiguous: true });
    for (const pw of r.passwords) {
      expect(pw).toHaveLength(40);
      expect(pw).not.toMatch(/[Il1|O0o{}[\]()\/\\'"`~,;:.<>]/);
    }
    expect(r.stats.Strength).toBe('Very strong');
    const p = await go('random-password-generator', { mode: 'passphrase', words: 5, separator: '.', capitalize: true, count: 3 });
    for (const pw of p.passwords) expect(pw).toMatch(/^([A-Z][a-z]+\.){4}[A-Z][a-z]+$/);
    expect(p.entropyBits).toBeGreaterThan(50);
    const withNumber = await go('random-password-generator', { mode: 'passphrase', words: 4, addNumber: true, count: 1 });
    expect(withNumber.passwords[0]).toMatch(/\d/);
    const pin = await go('random-password-generator', { mode: 'pin', pinLength: 8, count: 4 });
    for (const pw of pin.passwords) expect(pw).toMatch(/^\d{8}$/);
    expect(pin.stats.Note).toMatch(/limited/);
    expect(await fail(security, 'random-password-generator', { uppercase: false, lowercase: false, numbers: false, symbols: false })).toMatch(/at least one/);
  });

  it('bcrypt anatomy and the 72-byte limit', async () => {
    const d = await go('bcrypt-generator', { text: 'x'.repeat(80), rounds: 4 });
    expect(d.stats.Warning).toMatch(/72 bytes/);
    expect(d.stats.Advice).toMatch(/weak/);
    expect(d.table.rows[1]).toEqual(['Cost', '04', '2^4 = 16 rounds']);
    const v = await go('bcrypt-generator', { text: 'secret', operation: 'verify', hash: '$2a$10$H8j0wrmqnPnsWzmLQwKcO.8038gN88Ql32B64TwZxu.x8OAnL9t.O' });
    expect(v.stats.Result).toBe('✓ Match');
  });

  it('uuid v7 ordering and inspection', async () => {
    const ids = (await go('uuid-generator', { version: 'v7', count: 50 })).result.split('\n');
    expect([...ids].sort()).toEqual(ids);
    ids.forEach((id: string) => expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
    const t = Date.UTC(2024, 0, 1);
    expect(Object.fromEntries(inspectUuid(uuidv7(t)))).toMatchObject({ Created: '2024-01-01T00:00:00.000Z', Version: 'Version 7 - Unix time + random (sortable)' });
    // RFC 9562 test vector for version 1
    const v1 = Object.fromEntries(inspectUuid('{C232AB00-9414-11EC-B3C8-9E6BDECED846}'));
    expect(v1.Created).toBe('2022-02-22T19:22:22.000Z');
    expect(v1['Node (MAC address)']).toBe('9e:6b:de:ce:d8:46');
    expect(Object.fromEntries(inspectUuid('00000000-0000-0000-0000-000000000000')).Type).toMatch(/Nil/);
    const insp = await go('uuid-generator', { mode: 'inspect', uuid: 'urn:uuid:f47ac10b-58cc-4372-a567-0e02b2c3d479' });
    expect(Object.fromEntries(insp.table.rows).Variant).toMatch(/RFC 9562/);
    expect(await fail(security, 'uuid-generator', { mode: 'inspect', uuid: 'not-a-uuid' })).toMatch(/not a UUID/);
  });
});

describe('Security deep dive (live)', { timeout: 20_000 }, () => {
  it('finds a famous password in Have I Been Pwned', async () => {
    expect(await pwnedCount('password')).toBeGreaterThan(1_000_000);
  });
});

describe('unit converters', () => {
  const v = async (slug: string, value: number, fromUnit: string, toUnit: string) =>
    (await run(units, slug, { value, fromUnit, toUnit })).value;

  it('converts', async () => {
    expect(await v('memory-storage-converter', 1, 'GiB', 'MB')).toBe(1073.741824);
    expect(await v('memory-storage-converter', 8, 'bit', 'B')).toBe(1);
    expect(await v('speed-converter', 100, 'km/h', 'mph')).toBe(62.1371192237);
    expect(await v('weight-converter', 1, 'kg', 'lb')).toBe(2.20462262185);
    expect(await v('weight-converter', 14, 'lb', 'st')).toBe(1);
    expect(await v('temperature-converter', 100, 'C', 'F')).toBe(212);
    expect(await v('temperature-converter', -40, 'F', 'C')).toBe(-40);
    expect(await v('temperature-converter', 0, 'K', 'C')).toBe(-273.15);
    expect(await fail(units, 'temperature-converter', { value: -300, fromUnit: 'C', toUnit: 'K' })).toMatch(/absolute zero/);
    expect(await fail(units, 'speed-converter', { value: '', fromUnit: 'mph', toUnit: 'kn' })).toMatch(/Enter a number/);
  });
});

describe('Unit Converters deep dive', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(units, slug, input);

  it('every catalog unit and example is accepted by its processor', async () => {
    for (const tool of unitsCatalog.tools) {
      const cfg = tool.processorConfig as unknown as { units: { value: string }[]; defaults?: Record<string, string> };
      for (const u of cfg.units) await go(tool.slug, { value: 1, fromUnit: u.value, toUnit: cfg.units[0].value });
      if (cfg.defaults) expect(cfg.units.map((u) => u.value)).toEqual(expect.arrayContaining([cfg.defaults.fromUnit, cfg.defaults.toUnit]));
      for (const ex of tool.guide?.examples ?? []) await go(tool.slug, ex.input);
    }
  });

  it('length: exact inch, feet and inches, formula and chart', async () => {
    const d = await go('length-converter', { value: 180, fromUnit: 'cm', toUnit: 'ft' });
    expect(d.value).toBe(5.90551181102);
    expect(d.stats['In feet and inches']).toBe('5 ft 10.87 in (5′ 11″)');
    expect(d.stats.Formula).toBe('ft = cm ÷ 30.48');
    expect(d.table.rows[0]).toEqual(['1 cm', '0.032808399 ft']);
    expect((await go('length-converter', { value: 1, fromUnit: 'in', toUnit: 'mm' })).value).toBe(25.4);
    expect(feetInches(1.8288)).toBe('6 ft 0 in (6′ 0″)');
  });

  it('weight: stone, troy ounces and carats', async () => {
    const d = await go('weight-converter', { value: 75, fromUnit: 'kg', toUnit: 'st' });
    expect(d.stats['In stone and pounds']).toBe('11 st 11.3 lb');
    expect(d.stats['In pounds and ounces']).toBe('165 lb 5.5 oz');
    expect((await go('weight-converter', { value: 1, fromUnit: 'ozt', toUnit: 'g' })).value).toBe(31.1034768);
    expect((await go('weight-converter', { value: 5, fromUnit: 'ct', toUnit: 'g' })).value).toBe(1);
  });

  it('speed: running pace and new units', async () => {
    const d = await go('speed-converter', { value: 12, fromUnit: 'km/h', toUnit: 'mph' });
    expect(d.stats['Running pace per km']).toBe('5:00 min/km');
    expect(d.stats['Running pace per mile']).toBe('8:03 min/mile');
    expect((await go('speed-converter', { value: 0, fromUnit: 'km/h', toUnit: 'mph' })).stats['Running pace per km']).toBeUndefined();
    expect(pace(1000 / 3600 * 3)?.perKm).toBe('20:00 min/km');
  });

  it('temperature: formulas, Réaumur, reference points and differences', async () => {
    const d = await go('temperature-converter', { value: 21, fromUnit: 'C', toUnit: 'F' });
    expect(d.value).toBe(69.8);
    expect(d.stats).toMatchObject({ Formula: '°F = °C × 9/5 + 32', 'Feels like': 'Comfortable' });
    expect(d.table.rows.find((r: string[]) => r[0] === 'Body temperature')).toEqual(['Body temperature', '37', '98.6']);
    expect((await go('temperature-converter', { value: 100, fromUnit: 'C', toUnit: 'Re' })).value).toBe(80);
    const diff = await go('temperature-converter', { value: 10, fromUnit: 'C', toUnit: 'F', mode: 'difference' });
    expect(diff.value).toBe(18);
    expect(diff.stats.Formula).toBe('Δ°F = Δ°C × 1.8');
    // Differences may be negative without hitting absolute zero
    expect((await go('temperature-converter', { value: -500, fromUnit: 'C', toUnit: 'K', mode: 'difference' })).value).toBe(-500);
  });

  it('storage: decimal vs binary, bits and download times', async () => {
    expect((await go('memory-storage-converter', { value: 1, fromUnit: 'TB', toUnit: 'GiB' })).value).toBe(931.322574615);
    expect((await go('memory-storage-converter', { value: 100, fromUnit: 'Mbit', toUnit: 'MB' })).value).toBe(12.5);
    const d = await go('memory-storage-converter', { value: 1, fromUnit: 'GB', toUnit: 'MB' });
    expect(d.stats).toMatchObject({ 'Download at 10 Mbit/s': '13 min 20 s', 'Download at 100 Mbit/s': '1 min 20 s', 'Download at 1 Gbit/s': '8 s' });
  });

  it('formats extreme numbers readably', () => {
    expect(formatNumber(1e-9)).toBe('1e-9');
    expect(formatNumber(123456789.123)).toBe('123,456,789');
    expect(formatNumber(1234.56789)).toBe('1,234.5679');
    expect(formatNumber(0.000123456789)).toBe('0.00012345679');
    expect(formatNumber(2.5e20)).toBe('2.5e+20');
  });
});
