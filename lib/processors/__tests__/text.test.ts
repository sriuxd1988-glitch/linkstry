import { describe, expect, it } from 'vitest';
import { processors, suggestDomain, minifySql } from '@/lib/processors/modules/text';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsl, rgbToHsv } from '@/lib/color';
import { run, fail } from './helpers';

const go = (slug: string, input: Record<string, unknown>) => run(processors, slug, input);
const r = async (slug: string, input: Record<string, unknown>) => (await go(slug, input)).result;

describe('text utilities', () => {
  it('text cleaner', async () => {
    expect(await r('text-cleaner', { text: '  Hello   world​  \n\n\n  next\tline ' })).toBe('Hello world\nnext\tline');
    expect(await r('text-cleaner', { text: '“Hi” it’s', straightQuotes: true })).toBe('"Hi" it\'s');
  });

  it('email and URL extractors', async () => {
    const d = await go('email-extractor', { text: 'Mail a@x.com, B@y.org. Again a@x.com or A@X.COM.' });
    expect(d.result).toBe('a@x.com\nB@y.org');
    expect(d.stats['Emails found']).toBe(2);
    expect(await r('url-extractor', { text: 'See https://a.com/x?y=1. Or (www.b.org) and https://a.com/x?y=1' })).toBe(
      'https://a.com/x?y=1\nwww.b.org'
    );
    expect(await r('url-extractor', { text: 'Wiki https://en.wikipedia.org/wiki/Foo_(bar) ok' })).toBe(
      'https://en.wikipedia.org/wiki/Foo_(bar)'
    );
  });

  it('word count', async () => {
    const { stats } = await go('word-count', { text: "Hello world. It's a test!\n\nSecond 👍 para." });
    expect(stats.Words).toBe(7);
    expect(stats.Sentences).toBe(3);
    expect(stats.Paragraphs).toBe(2);
    expect(stats.Lines).toBe(3);
    expect(stats.Characters).toBe(41);
    expect((await go('word-count', {})).stats.Words).toBe(0);
  });

  it('text separator', async () => {
    expect(await r('text-separator', { text: 'a\n b \n\nc' })).toBe('a,b,c');
    expect(await r('text-separator', { text: 'a, b,c', splitBy: 'comma', joinWith: 'newline' })).toBe('a\nb\nc');
    expect(await r('text-separator', { text: 'a|b', splitBy: 'custom', splitCustom: '|', joinWith: 'custom', joinCustom: ' / ' })).toBe('a / b');
  });

  it('slug', async () => {
    expect(await r('text-to-slug', { text: 'Ten Tips for Café Owners & Baristas!\nÜber Straße' })).toBe(
      'ten-tips-for-cafe-owners-and-baristas\nuber-strasse'
    );
    expect(await r('text-to-slug', { text: 'Hello World', separator: '_' })).toBe('hello_world');
  });

  it('duplicate lines and line breaks', async () => {
    const d = await go('duplicate-lines-remover', { text: 'a\nb\na \n\nB', ignoreCase: true });
    expect(d.result).toBe('a\nb');
    expect(d.stats.Removed).toBe(3);
    expect(await r('line-break-remover', { text: 'one\ntwo\n\nthree\nfour' })).toBe('one two three four');
    expect(await r('line-break-remover', { text: 'one\ntwo\n\nthree\nfour', keepParagraphs: true })).toBe('one two\n\nthree four');
  });

  it('text replacer', async () => {
    const d = await go('text-replacer', { text: 'Cat cat catalog', find: 'cat', replace: 'dog' });
    expect(d.result).toBe('dog dog dogalog');
    expect(d.stats.Replacements).toBe(3);
    expect(await r('text-replacer', { text: 'Cat cat catalog', find: 'cat', replace: 'dog', wholeWord: true, caseSensitive: true })).toBe('Cat dog catalog');
    expect(await r('text-replacer', { text: '2024-01-31', find: '(\\d+)-(\\d+)-(\\d+)', replace: '$3/$2/$1', useRegex: true })).toBe('31/01/2024');
    expect(await r('text-replacer', { text: 'a.b', find: '.', replace: '$1' })).toBe('a$1b');
    expect(await fail(processors, 'text-replacer', { text: 'x', find: '(', useRegex: true })).toMatch(/Invalid regular expression/);
  });

  it('reverser and palindrome', async () => {
    expect(await r('text-reverser', { text: 'abc 👍🏽' })).toBe('👍🏽 cba');
    expect(await r('text-reverser', { text: 'one two three', mode: 'words' })).toBe('three two one');
    expect(await r('text-reverser', { text: '1\n2\n3', mode: 'lines' })).toBe('3\n2\n1');
    expect(await r('text-reverser', { text: 'hello world!', mode: 'each-word' })).toBe('olleh dlrow!');
    expect((await go('palindrome-checker', { text: 'A man, a plan, a canal: Panama' })).isPalindrome).toBe(true);
    expect((await go('palindrome-checker', { text: 'Hello' })).isPalindrome).toBe(false);
    expect((await go('palindrome-checker', { text: 'Aba', ignoreCase: false })).isPalindrome).toBe(false);
  });

  it('word density', async () => {
    const d = await go('word-density-counter', { text: 'SEO tools help. SEO tools are great tools.' });
    expect(d.table.rows[0]).toEqual(['tools', 3, '37.50%', '⚠ Very frequent']);
    expect(d.table.rows[1]).toEqual(['seo', 2, '25.00%', '✓']);
    const d2 = await go('word-density-counter', { text: 'SEO tools help. SEO tools are great.', phraseLength: '2' });
    expect(d2.table.rows[0][0]).toBe('seo tools');
  });

  it('case converter', async () => {
    const c = (text: string, kase: string) => r('case-converter', { text, case: kase });
    expect(await c('hello world', 'upper')).toBe('HELLO WORLD');
    expect(await c("the quick-brown fox's tale", 'title')).toBe("The Quick-Brown Fox's Tale");
    expect(await c('HELLO. how ARE you? fine', 'sentence')).toBe('Hello. How are you? Fine');
    expect(await c('user ID value', 'camel')).toBe('userIdValue');
    expect(await c('parseHTMLString', 'snake')).toBe('parse_html_string');
    expect(await c('some_var-name here', 'pascal')).toBe('SomeVarNameHere');
    expect(await c('Some Title', 'kebab')).toBe('some-title');
    expect(await c('maxRetryCount', 'constant')).toBe('MAX_RETRY_COUNT');
    expect(await c('abcd', 'alternating')).toBe('aBcD');
    expect(await c('Hello', 'inverse')).toBe('hELLO');
  });

  it('shuffle and repeat', async () => {
    const shuffled = (await r('shuffle-text-lines', { text: 'a\nb\nc\nd\n\ne' })).split('\n');
    expect(shuffled.sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(await r('text-repeater', { text: 'ab', count: 3, separator: 'space' })).toBe('ab ab ab');
    expect(await fail(processors, 'text-repeater', { text: 'x'.repeat(1000), count: 100000 })).toMatch(/larger than 5 MB/);
  });

  it('email validator', async () => {
    const d = await go('email-validator', { text: 'jane@example.com\nbad@\nx..y@a.com\nok+tag@sub.example.co.uk\na@b.c' });
    expect(d.table.rows.map((row: string[]) => row[1])).toEqual(['✓ Valid', '✗ Invalid', '✗ Invalid', '✓ Valid', '✗ Invalid']);
    expect(d.stats).toEqual({ Valid: 2, 'Worth checking': 0, Invalid: 3 });
  });

  it('random numbers', async () => {
    const nums = (await r('random-number-generator', { min: 1, max: 10, count: 10, unique: true, sort: true })).split('\n');
    expect(nums).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    const decimals = (await r('random-number-generator', { min: 0, max: 1, count: 20, decimals: 2 })).split('\n');
    expect(decimals.every((v: string) => /^[01]\.\d{2}$/.test(v) && Number(v) <= 1)).toBe(true);
    expect(await fail(processors, 'random-number-generator', { min: 1, max: 3, count: 5, unique: true })).toMatch(/Only 3 unique/);
    expect(await fail(processors, 'random-number-generator', { min: 5, max: 1 })).toMatch(/Minimum/);
  });

  it('SQL beautifier', async () => {
    const out = await r('sql-beautifier', { text: "select id,name from users where a=1 and b='x'" });
    expect(out).toBe("SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  a = 1\n  AND b = 'x'");
  });

  it('JS obfuscator produces equivalent code', async () => {
    // The obfuscator's browser build expects the browser global `self`
    (globalThis as any).self ??= globalThis;
    const out = await r('js-obfuscator', { text: 'function add(a, b) { return a + b; } globalThis.__obfResult = add(2, 3);' });
    // Top-level names are kept by design (other scripts may call them); locals are renamed
    expect(out).not.toContain('return a + b');
    expect(out).toMatch(/_0x[0-9a-f]+/);
    new Function(out)();
    expect((globalThis as any).__obfResult).toBe(5);
    expect(await fail(processors, 'js-obfuscator', { text: 'function (' })).toMatch(/Could not parse/);
  });
});

describe('color helpers', () => {
  it('round-trips', () => {
    expect(rgbToHex({ r: 255, g: 128, b: 0 })).toBe('#FF8000');
    expect(hexToRgb('#f80')).toEqual({ r: 255, g: 136, b: 0 });
    expect(hexToRgb('nope')).toBeNull();
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 });
    expect(hsvToRgb(120, 1, 1)).toEqual({ r: 0, g: 255, b: 0 });
    const hsv = rgbToHsv({ r: 18, g: 52, b: 86 });
    expect(hsvToRgb(hsv.h, hsv.s, hsv.v)).toEqual({ r: 18, g: 52, b: 86 });
  });
});

describe('Developer Security deep dive', () => {
  it('text cleaner extras', async () => {
    const d = await go('text-cleaner', { text: 'a b​ – c… 🎉👍🏽 x', normalizeDashes: true, removeEmoji: true });
    expect(d.result).toBe('a b - c... x');
    expect(d.stats['Invisible characters fixed']).toBe(2);
  });

  it('email extractor: obfuscated, filters, output and domains', async () => {
    const d = await go('email-extractor', { text: 'jane [at] example [dot] com, Bob@Gmail.com, x(at)acme(dot)org', findObfuscated: true, lowercase: true, outputSeparator: 'semicolon' });
    expect(d.result).toBe('jane@example.com; bob@gmail.com; x@acme.org');
    expect(d.stats['Unique domains']).toBe(3);
    expect((await go('email-extractor', { text: 'a@acme.com b@gmail.com c@sub.acme.com', domainFilter: 'acme.com' })).result).toBe('a@acme.com\nc@sub.acme.com');
  });

  it('url extractor: domains, tracking and filters', async () => {
    const t = 'https://a.com/x?utm_source=n&id=1 https://b.org/y <a href="https://a.com/z?p=1&amp;q=2">';
    expect(await r('url-extractor', { text: t, output: 'domains' })).toBe('a.com\nb.org');
    expect(await r('url-extractor', { text: t, removeTracking: true, domainFilter: 'a.com' })).toBe('https://a.com/x?id=1\nhttps://a.com/z?p=1&q=2');
  });

  it('word count: readability and platform limits', async () => {
    const d = await go('word-count', { text: 'The cat sat on the mat. It was a sunny day and the cat was happy to rest in the warm sun all day long.' });
    expect(d.stats['Readability (Flesch)']).toMatch(/Very easy|Easy/);
    expect(d.stats['Longest word']).toBe('sunny');
    expect(d.table.rows[0]).toEqual(['SEO title tag', '60 chars', '✗ 42 too many']);
    expect(d.table.rows.find((r: string[]) => r[0] === 'X / Twitter post')[2]).toBe('✓ 178 left');
  });

  it('text separator: quotes, sorting, unique and affixes', async () => {
    expect(await r('text-separator', { text: "b\na\nO'Brien\na", joinWith: 'custom', joinCustom: ', ', wrap: 'single', unique: true, sortItems: 'asc' })).toBe("'a', 'b', 'O''Brien'");
    expect(await r('text-separator', { text: 'item10,item2', splitBy: 'comma', joinWith: 'newline', sortItems: 'asc', prefix: '- ' })).toBe('- item2\n- item10');
  });

  it('slugs: stop words, max length and case', async () => {
    expect(await r('text-to-slug', { text: 'The Ultimate Guide to the Best Hiking Trails', removeStopWords: true, maxLength: 25 })).toBe('ultimate-guide-best');
    expect(await r('text-to-slug', { text: 'Hello World', keepCase: true, separator: '_' })).toBe('Hello_World');
    expect(await r('text-to-slug', { text: 'The And Of' , removeStopWords: true })).toBe('the-and-of');
  });

  it('duplicates: modes, counts and sorting', async () => {
    const text = 'b\na\nb\nc\na\nb';
    expect(await r('duplicate-lines-remover', { text, mode: 'unique-only' })).toBe('c');
    const dup = await go('duplicate-lines-remover', { text, mode: 'duplicates-only', sort: 'asc' });
    expect(dup.result).toBe('a\nb');
    expect(dup.table.rows).toEqual([['b', 3], ['a', 2]]);
  });

  it('line breaks: hyphenation and custom joiner', async () => {
    expect(await r('line-break-remover', { text: 'exper-\niment works\nwell' })).toBe('experiment works well');
    expect(await r('line-break-remover', { text: 'a\nb\nc', replaceWith: 'custom', customReplacement: ' | ' })).toBe('a | b | c');
  });

  it('replacer: batch rules and multiline regex', async () => {
    const b = await go('text-replacer', { mode: 'batch', text: 'colour of the centre', rules: 'colour => color\n# comment\ncentre => center' });
    expect(b.result).toBe('color of the center');
    expect(b.table.rows).toEqual([['colour', 'color', 1], ['centre', 'center', 1]]);
    expect(await r('text-replacer', { text: 'Smith, John\nDoe, Jane', find: '^(\\w+), (\\w+)$', replace: '$2 $1', useRegex: true })).toBe('John Smith\nJane Doe');
    expect(await fail(processors, 'text-replacer', { mode: 'batch', text: 'x', rules: 'no arrow' })).toMatch(/find => replace/);
  });

  it('case converter: headline, new styles and all', async () => {
    expect(await r('case-converter', { text: 'the lord of the rings: the return of the king', case: 'headline' })).toBe('The Lord of the Rings: The Return of the King');
    expect(await r('case-converter', { text: 'userAccountId', case: 'train' })).toBe('User-Account-Id');
    expect(await r('case-converter', { text: 'user account id', case: 'dot' })).toBe('user.account.id');
    expect((await go('case-converter', { text: 'a b', case: 'all' })).table.rows).toHaveLength(15);
  });

  it('density notes, palindromes, shuffle picks, repeater numbering', async () => {
    const dens = await go('word-density-counter', { text: 'brand rocks. brand wins. 2024 2024 2024', customStopWords: 'rocks' });
    expect(dens.table.rows.map((r: string[]) => r[0])).toEqual(['brand', 'wins']);
    const pal = await go('palindrome-checker', { text: 'racecar\nhello', perLine: true });
    expect(pal.table.rows).toEqual([['racecar', '✓ Palindrome'], ['hello', '✗ No']]);
    expect((await go('palindrome-checker', { text: 'banana' })).stats['Longest palindrome inside']).toBe('anana');
    const pick = await go('shuffle-text-lines', { text: 'a\nb\nc\nd', pick: 2, numbered: true });
    expect(pick.result).toMatch(/^1\. [abcd]\n2\. [abcd]$/);
    expect(await r('text-repeater', { text: 'user{n}', count: 3, startAt: 5, separator: 'comma' })).toBe('user5,user6,user7');
  });

  it('email validator: typos, disposable, role and duplicates', async () => {
    const d = await go('email-validator', { text: 'Jane <jane@gmial.com>; test@mailinator.com, info@acme.com\nok@example.com\nOK@example.com' });
    const notes = Object.fromEntries(d.table.rows.map((r: string[]) => [r[0], r[2]]));
    expect(notes['jane@gmial.com']).toBe('Did you mean jane@gmail.com?');
    expect(notes['test@mailinator.com']).toMatch(/Disposable/);
    expect(notes['info@acme.com']).toMatch(/Role address/);
    expect(notes['OK@example.com']).toBe('Duplicate');
    expect(d.stats).toEqual({ Valid: 2, 'Worth checking': 3, Invalid: 0 });
    expect(suggestDomain('hotmial.com')).toBe('hotmail.com');
    expect(suggestDomain('company.com')).toBeNull();
  });

  it('random numbers: exclusions, stats and separators', async () => {
    const d = await go('random-number-generator', { min: 1, max: 5, count: 3, unique: true, exclude: '1, 2', sort: true, separator: 'comma' });
    expect(d.result).toBe('3, 4, 5');
    expect(d.stats).toMatchObject({ Sum: '12', Lowest: '3', Highest: '5', Average: '4.00' });
    expect(await fail(processors, 'random-number-generator', { min: 1, max: 2, exclude: '1,2' })).toMatch(/excluded/);
  });

  it('sql minify and obfuscator options', async () => {
    expect(minifySql("-- c\nSELECT  a ,  b\nFROM t /* x */ WHERE s = 'a  -- b' ;\nSELECT 1")).toBe("SELECT a,b FROM t WHERE s='a  -- b'; SELECT 1");
    const f = await go('sql-beautifier', { text: 'select 1; select 2', linesBetweenQueries: 2 });
    expect(f.stats.Statements).toBe(2);
    expect(f.result).toContain(';\n\n\nSELECT');
    const o = await go('js-obfuscator', { text: 'console.log("hi")', disableConsoleOutput: true, domainLock: 'example.com' });
    expect(o.stats.Growth).toMatch(/×$/);
  });
});
