import { describe, expect, it } from 'vitest';
import { processors, detectFileType, mixedScriptLabels, decodeHeaderWords, encodeHeaderWord, rotate } from '@/lib/processors/modules/encoding';
import { run, fail } from './helpers';

const r = async (slug: string, input: Record<string, unknown>) => (await run(processors, slug, input)).result;

describe('encoding tools', () => {
  it('HTML entities', async () => {
    expect(await r('html-entity-encode', { text: '<a href="x">Tom & Jerry</a>' })).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;'
    );
    expect(await r('html-entity-encode', { text: 'café ©', mode: 'named' })).toBe('caf&eacute; &copy;');
    expect(await r('html-entity-encode', { text: 'café', mode: 'numeric' })).toBe('caf&#xE9;');
    expect(await r('html-entity-encode', { text: 'ab', mode: 'everything' })).toBe('&#x61;&#x62;');
    expect(await r('html-entity-decode', { text: '&lt;p&gt;Caf&eacute; &#169; &#xA9; &amp;' })).toBe('<p>Café © © &');
  });

  it('URL encode/decode', async () => {
    expect(await r('url-encoder', { text: 'a b&c=d/é' })).toBe('a%20b%26c%3Dd%2F%C3%A9');
    expect(await r('url-encoder', { text: 'https://x.com/a b?q=1', mode: 'full' })).toBe('https://x.com/a%20b?q=1');
    expect(await r('url-decoder', { text: 'a+b%20c%C3%A9' })).toBe('a b cé');
    expect(await r('url-decoder', { text: 'a+b', plusAsSpace: false })).toBe('a+b');
    expect(await fail(processors, 'url-decoder', { text: '%E0%A4%A' })).toMatch(/malformed/);
  });

  it('binary', async () => {
    expect(await r('text-to-binary', { text: 'Hi' })).toBe('01001000 01101001');
    expect(await r('text-to-binary', { text: 'é', separator: 'none' })).toBe('1100001110101001');
    expect(await r('binary-to-text', { text: '01001000 01101001\n' })).toBe('Hi');
    expect(await fail(processors, 'binary-to-text', { text: '0100100' })).toMatch(/multiple of 8/);
  });

  it('base64', async () => {
    expect(await r('text-to-base64', { text: 'Hello, 世界' })).toBe('SGVsbG8sIOS4lueVjA==');
    expect(await r('text-to-base64', { text: '??>>', urlSafe: true })).toBe('Pz8-Pg');
    expect(await r('base64-to-text', { text: 'SGVsbG8sIOS4lueVjA==' })).toBe('Hello, 世界');
    expect(await r('base64-to-text', { text: 'Pz8-Pg' })).toBe('??>>');
    expect(await fail(processors, 'base64-to-text', { text: 'not base64!' })).toMatch(/not valid Base64/);
  });

  it('rot13', async () => {
    expect(await r('rot13-encoder', { text: 'Hello, World 123' })).toBe('Uryyb, Jbeyq 123');
    expect(await r('rot13-decoder', { text: 'Uryyb' })).toBe('Hello');
  });

  it('punycode (RFC 3492 sample strings)', async () => {
    expect(await r('unicode-to-punycode', { text: 'münchen.de' })).toBe('xn--mnchen-3ya.de');
    expect(await r('unicode-to-punycode', { text: '例え.テスト\nexample.com' })).toBe('xn--r8jz45g.xn--zckzah\nexample.com');
    expect(await r('punycode-to-unicode', { text: 'xn--mnchen-3ya.de' })).toBe('münchen.de');
    expect(await r('punycode-to-unicode', { text: 'xn--r8jz45g.xn--zckzah' })).toBe('例え.テスト');
    // Matches the URL parser's own IDNA conversion
    expect(await r('unicode-to-punycode', { text: 'bücher.example' })).toBe(new URL('http://bücher.example').hostname);
  });

  it('quoted-printable', async () => {
    expect(await r('quoted-printable-encode', { text: 'Café = 1 ' })).toBe('Caf=C3=A9 =3D 1=20');
    const long = 'é'.repeat(40);
    const encoded = await r('quoted-printable-encode', { text: long });
    expect(encoded.split('\r\n').every((line: string) => line.length <= 76)).toBe(true);
    expect(await r('quoted-printable-decode', { text: encoded })).toBe(long);
    expect(await r('quoted-printable-decode', { text: 'Caf=C3=A9 =\r\nau lait' })).toBe('Café au lait');
  });
});

describe('Text & Encoding deep dive', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(processors, slug, input);
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAJklEQVR4nGP8z8Dwn4EIwESMolGFowqpoxAAZu4CDkX0fLQAAAAASUVORK5CYII=';

  it('combined base64 tool', async () => {
    expect((await go('base64-encode-decode', { text: 'Hello, World!', operation: 'encode' })).result).toBe('SGVsbG8sIFdvcmxkIQ==');
    expect((await go('base64-encode-decode', { text: 'SGVsbG8sIFdvcmxkIQ==', operation: 'decode' })).result).toBe('Hello, World!');
    const wrapped = (await go('text-to-base64', { text: 'x'.repeat(100), wrap: 76 })).result.split('\n');
    expect(wrapped[0]).toHaveLength(76);
  });

  it('base64 decoding detects files and previews images', async () => {
    const png = await go('base64-to-text', { text: PNG });
    expect(png.stats['Content type']).toBe('PNG image');
    expect(png.images[0].url).toMatch(/^data:image\/png;base64,iVBOR/);
    const dataUrl = await go('base64-to-text', { text: `data:image/png;base64,${PNG}` });
    expect(dataUrl.images).toHaveLength(1);
    expect((await go('base64-to-text', { text: 'JVBERi0xLjQK' })).stats['Content type']).toBe('PDF document');
    expect(detectFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.label).toBe('JPEG image');
    expect(await fail(processors, 'base64-to-text', { text: 'abcde' })).toMatch(/invalid length/);
  });

  it('combined URL tool and URL options', async () => {
    expect((await go('url-encoder-decoder', { text: 'a b&c', operation: 'encode' })).result).toBe('a%20b%26c');
    const dec = await go('url-encoder-decoder', { text: 'https://x.com/?q=caf%C3%A9&n=1', operation: 'decode' });
    expect(dec.table.rows).toEqual([['q', 'café'], ['n', '1']]);
    // An encoded & stays inside its value instead of splitting the parameter
    const spaced = await go('url-decoder', { text: 'https://x.com/s?q=caf%C3%A9%20%26%20cr%C3%A8me&lang=fr' });
    expect(spaced.table.rows).toEqual([['q', 'café & crème'], ['lang', 'fr']]);
    const nested = await go('url-decoder', { text: 'https://x.com/r?url=https%3A%2F%2Fshop.example%2Fitem%3Fid%3D42%26ref%3Dmail&src=email' });
    expect(nested.table.rows).toEqual([['url', 'https://shop.example/item?id=42&ref=mail'], ['src', 'email']]);
    const fullyEncoded = await go('url-decoder', { text: 'https%3A%2F%2Fx.com%2F%3Fa%3D1%26b%3D2' });
    expect(fullyEncoded.table.rows).toEqual([['a', '1'], ['b', '2']]);
    expect((await go('url-encoder', { text: 'a b', spaceAsPlus: true })).result).toBe('a+b');
    expect((await go('url-encoder', { text: 'a b\nc d', perLine: true })).result).toBe('a%20b\nc%20d');
    const twice = await go('url-decoder', { text: 'hello%2520world' });
    expect(twice.result).toBe('hello world');
    expect(twice.stats['Decoding passes']).toMatch(/^2/);
    expect((await go('url-decoder', { text: 'hello%2520world', decodeAll: false })).result).toBe('hello%20world');
  });

  it('html entity decode handles double encoding', async () => {
    const d = await go('html-entity-decode', { text: '&amp;lt;b&amp;gt;' });
    expect(d.result).toBe('<b>');
    expect(d.stats['Decoding passes']).toBe(2);
    expect((await go('html-entity-decode', { text: '&amp;lt;b&amp;gt;', repeat: false })).result).toBe('&lt;b&gt;');
  });

  it('text to binary formats and character table', async () => {
    expect((await go('text-to-binary', { text: 'Hi', format: 'hex' })).result).toBe('48 69');
    expect((await go('text-to-binary', { text: 'Hi', format: 'octal' })).result).toBe('110 151');
    expect((await go('text-to-binary', { text: 'Hi', format: 'decimal' })).result).toBe('72 105');
    const table = (await go('text-to-binary', { text: 'é' })).table.rows[0];
    expect(table).toEqual(['é', 'U+00E9', 'C3 A9', '11000011 10101001']);
    expect((await go('binary-to-text', { text: '0b01001111 0b01001011' })).result).toBe('OK');
  });

  it('ROT variants are self-inverse', () => {
    expect(rotate('Meet at 10:30', 'rot18')).toBe('Zrrg ng 65:85');
    expect(rotate(rotate('Password: hunter2!', 'rot47'), 'rot47')).toBe('Password: hunter2!');
    expect(rotate('Hello', 'rot47')).toBe('w6==@');
  });

  it('punycode handles URLs, emails and look-alikes', async () => {
    const d = await go('unicode-to-punycode', { text: 'https://bücher.example/shop?id=1\ninfo@münchen.de' });
    expect(d.table.rows.map((r: string[]) => r[1])).toEqual(['https://xn--bcher-kva.example/shop?id=1', 'info@xn--mnchen-3ya.de']);
    expect(mixedScriptLabels('аpple.com')).toEqual(['аpple']);
    const lookalike = await go('punycode-to-unicode', { text: 'https://xn--pple-43d.com/login' });
    expect(lookalike.table.rows[0][1]).toBe('https://аpple.com/login');
    expect(lookalike.table.rows[0][2]).toMatch(/Mixes alphabets/);
  });

  it('RFC 2047 email headers', async () => {
    const encoded = encodeHeaderWord('Résumé for the café');
    expect(encoded).toBe('=?UTF-8?Q?R=C3=A9sum=C3=A9_for_the_caf=C3=A9?=');
    expect(decodeHeaderWords(encoded)).toBe('Résumé for the café');
    expect(decodeHeaderWords('=?UTF-8?B?SGVsbG8g8J+Riw==?=')).toBe('Hello 👋');
    expect(decodeHeaderWords('=?ISO-8859-1?Q?Caf=E9?= =?UTF-8?Q?_ok?=')).toBe('Café ok');
    const qp = await go('quoted-printable-decode', { text: '=?UTF-8?Q?Caf=C3=A9?=' });
    expect(qp.result).toBe('Café');
    expect(qp.stats.Format).toMatch(/header/);
    const long = encodeHeaderWord('é'.repeat(40));
    expect(long.split('\r\n ').every((w: string) => w.length <= 75)).toBe(true);
    expect(decodeHeaderWords(long)).toBe('é'.repeat(40));
  });
});
