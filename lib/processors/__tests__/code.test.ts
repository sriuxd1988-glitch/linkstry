import { describe, expect, it } from 'vitest';
import { processors, findJsonErrorOffset, flatten, unflatten, nearestColorName, parseHexa, jsonHint, errorSnippet, isoWeek } from '@/lib/processors/modules/code';
import { run, fail } from './helpers';

const go = (slug: string, input: Record<string, unknown>) => run(processors, slug, input);
const r = async (slug: string, input: Record<string, unknown>) => (await go(slug, input)).result;

describe('code & data converters', () => {
  it('markdown <-> html', async () => {
    const html = await r('markdown-to-html', { text: '# Title\n\n**bold** and `code`\n\n| a | b |\n|---|---|\n| 1 | 2 |' });
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<table>');
    expect(await r('html-to-markdown', { text: '<h2>Hi</h2><p>Some <strong>bold</strong> <a href="https://x.com">link</a></p><ul><li>a</li></ul><script>alert(1)</script>' })).toBe(
      '## Hi\n\nSome **bold** [link](https://x.com)\n\n-   a'
    );
  });

  it('csv <-> json', async () => {
    const d = await go('csv-to-json', { text: 'name,age,city\nAlice,30,London\nBob,25,"New York, NY"' });
    expect(JSON.parse(d.result)).toEqual([
      { name: 'Alice', age: 30, city: 'London' },
      { name: 'Bob', age: 25, city: 'New York, NY' },
    ]);
    expect(JSON.parse(await r('csv-to-json', { text: 'a;b\n1;2', delimiter: ';', dynamicTyping: false }))).toEqual([{ a: '1', b: '2' }]);
    expect(await r('json-to-csv', { text: '[{"name":"Alice","age":30,"address":{"city":"London"}},{"name":"Bob, Jr","tags":["x","y"]}]' })).toBe(
      'name,age,address.city,tags\r\nAlice,30,London,\r\n"Bob, Jr",,,x; y'
    );
    expect(await fail(processors, 'json-to-csv', { text: '[1,' })).toMatch(/Invalid JSON/);
  });

  it('json <-> xml', async () => {
    const xml = await r('json-to-xml', { text: '{"book":{"@_id":"1","title":"Dune & More","authors":["A","B"]}}', rootName: 'library' });
    expect(xml).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n<library>\n  <book id="1">\n    <title>Dune &amp; More</title>\n    <authors>A</authors>\n    <authors>B</authors>\n  </book>\n</library>'
    );
    expect(JSON.parse(await r('xml-to-json', { text: '<book id="1"><title>Dune</title><year>1965</year></book>' }))).toEqual({
      // Attribute and element values are both type-converted (parseValues)
      book: { title: 'Dune', year: 1965, '@id': 1 },
    });
    expect(await fail(processors, 'xml-to-json', { text: '<a><b></a>' })).toMatch(/Invalid XML at line 1/);
  });

  it('minifiers', async () => {
    expect(await r('html-minifier', { text: '<div>\n  <!-- c -->\n  <p>Hi   there</p>\n</div>\n<pre>  keep\n  this</pre>' })).toBe(
      // A single space is kept next to raw-text blocks such as <pre>, where whitespace can matter
      '<div><p>Hi there</p></div> <pre>  keep\n  this</pre>'
    );
    expect(await r('css-minifier', { text: '/* c */ a { color : red ; content: "a  b"; }\n\nb > i { margin: 0 }' })).toBe(
      'a{color:red;content:"a  b"}b>i{margin:0}'
    );
    expect(await r('css-minifier', { text: '@media (max-width: 600px) { a :hover { color : red } }' })).toBe(
      '@media (max-width:600px){a :hover{color:red}}'
    );
    // Terser picks the short parameter names, so match the shape
    expect(await r('js-minifier', { text: 'function add(first, second) {\n  // sum\n  return first + second;\n}\nconsole.log(add(1, 2));' })).toMatch(
      /^function add\((\w),(\w)\)\{return \1\+\2\}console\.log\(add\(1,2\)\);$/
    );
  });

  it('formatters', async () => {
    expect(await r('css-formatter', { text: 'a{color:red;margin:0}b{x:1}' })).toBe('a {\n  color: red;\n  margin: 0\n}\n\nb {\n  x: 1\n}');
    expect(await r('js-formatter', { text: 'function a(b){if(b){return 1}else{return 2}}' })).toBe(
      'function a(b) {\n  if (b) {\n    return 1\n  } else {\n    return 2\n  }\n}'
    );
    expect(await r('html-formatter', { text: '<div><p>Hello</p><ul><li>one</li></ul></div>' })).toBe(
      '<div>\n  <p>Hello</p>\n  <ul>\n    <li>one</li>\n  </ul>\n</div>'
    );
  });

  it('colors', async () => {
    const d = await go('rgb-to-hex', { text: 'rgb(255, 128, 0)' });
    expect(d.result).toBe('#FF8000');
    expect(d.color).toBe('#FF8000');
    expect(await r('rgb-to-hex', { text: '0 0 0\nrgb(100%, 0%, 50%)' })).toBe('#000000\n#FF0080');
    expect(await fail(processors, 'rgb-to-hex', { text: 'rgb(300,0,0)' })).toMatch(/between 0 and 255/);
    const h = await go('hex-to-rgb', { text: '#f80' });
    expect(h.result).toBe('rgb(255, 136, 0)');
    expect(h.table.rows[0]).toEqual(['#FF8800', 'rgb(255, 136, 0)', 'rgb(255 136 0)', 'hsl(32, 100%, 50%)', '≈ darkorange']);
    expect(await fail(processors, 'hex-to-rgb', { text: '#12' })).toMatch(/not a HEX colou?r/);
  });

  it('json beautifier and validator', async () => {
    expect(await r('json-beautifier', { text: '{"b":1,"a":[1,2]}', sortKeys: true })).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "b": 1\n}');
    expect(await r('json-beautifier', { text: '{"a":1}', indent: 'tab' })).toBe('{\n\t"a": 1\n}');
    expect((await go('json-validator', { text: '{"a":[1,2,3]}' })).valid).toBe(true);
    const bad = await go('json-validator', { text: '{\n  "name": "Alice",\n}' });
    expect(bad.valid).toBe(false);
    expect(bad.result).toMatch(/line 3, column 1/);
  });

  it('timestamp converter', async () => {
    const d = await go('timestamp-converter', { text: '1700000000' });
    const rows = Object.fromEntries(d.table.rows);
    expect(rows['ISO 8601 (UTC)']).toBe('2023-11-14T22:13:20.000Z');
    expect(rows['Unix timestamp (milliseconds)']).toBe('1700000000000');
    expect(Object.fromEntries((await go('timestamp-converter', { text: '1700000000000' })).table.rows)['Unix timestamp (seconds)']).toBe('1700000000');
    expect(Object.fromEntries((await go('timestamp-converter', { text: '2024-01-01T00:00:00Z' })).table.rows)['Unix timestamp (seconds)']).toBe('1704067200');
    expect((await go('timestamp-converter', {})).table.rows.length).toBe(9);
    expect(await fail(processors, 'timestamp-converter', { text: 'not a date' })).toMatch(/Could not read/);
  });
});

describe('Code & Data deep dive', () => {
  it('JSON errors show line, snippet and hint', async () => {
    const bad = await go('json-validator', { text: '{\n  "a": 1,\n  "b": [1, 2,],\n}' });
    expect(bad.valid).toBe(false);
    expect(bad.stats.Status).toBe('✗ Invalid');
    expect(bad.stats.Line).toBe(3);
    expect(bad.stats['Likely cause']).toMatch(/trailing comma/);
    expect(bad.result).toContain('3 |   "b": [1, 2,],');
    expect(bad.result).toMatch(/\n\s+\| \s+\^/);
    expect(jsonHint("{'a': 1}")).toMatch(/double quotes/);
    expect(jsonHint('{a: 1}')).toMatch(/keys must be in double quotes/);
    expect(jsonHint('{"a": 1} // note')).toMatch(/comments/);
    expect(jsonHint('{"url": "https://x.com"')).toBeUndefined();
    expect(errorSnippet('one\ntwo\nthree', 2, 3)).toBe('1 | one\n2 | two\n  |   ^\n3 | three');
    expect(findJsonErrorOffset('{"a": [1, 2,]}')).toBe(12);
    expect(findJsonErrorOffset('{"a": 1}')).toBe(-1);
    expect(findJsonErrorOffset('[1, 2] x')).toBe(7);
    expect(findJsonErrorOffset('{"a": tru}')).toBe(6);
    const good = await go('json-validator', { text: '{"a":{"b":[1,2]}}' });
    expect(good.stats).toMatchObject({ Status: '✓ Valid', 'Total keys': 2, Arrays: 1, 'Nesting depth': 3 });
  });

  it('combined JSON tool and options', async () => {
    expect((await go('json-beautifier-validator', { text: '{ "b": 1, "a": 2 }', operation: 'minify', sortKeys: true })).result).toBe('{"a":2,"b":1}');
    expect((await go('json-beautifier-validator', { text: '[1]', operation: 'validate' })).valid).toBe(true);
    expect((await go('json-beautifier', { text: '{"name":"Café"}', indent: '0', escapeNonAscii: true })).result).toBe('{"name":"Caf\\u00e9"}');
  });

  it('CSV to JSON shapes and nesting', async () => {
    const nested = await go('csv-to-json', { text: 'id;name;address.city\n1;Alice;London', nest: true, indent: 0 });
    expect(JSON.parse(nested.result)).toEqual([{ id: 1, name: 'Alice', address: { city: 'London' } }]);
    expect(nested.stats.Delimiter).toBe(';');
    expect(nested.table.headers).toEqual(['id', 'name', 'address.city']);
    expect(JSON.parse((await go('csv-to-json', { text: 'a,b\n1,2', output: 'arrays', indent: 0 })).result)).toEqual([['a', 'b'], [1, 2]]);
    expect(JSON.parse((await go('csv-to-json', { text: 'sku,name\nA1,Pen\nB2,Book', output: 'keyed', indent: 0 })).result)).toEqual({ A1: { name: 'Pen' }, B2: { name: 'Book' } });
    expect(unflatten({ 'a.b.c': 1, 'a.d': 2, e: 3 })).toEqual({ a: { b: { c: 1 }, d: 2 }, e: 3 });
  });

  it('JSON to CSV options', async () => {
    const json = await go('json-to-csv', { text: '[{"a":{"b":1}}]', nested: 'json' });
    expect(json.result).toBe('a\r\n"{""b"":1}"');
    expect(flatten({ a: { b: 1 } }, 'flatten')).toEqual({ 'a.b': 1 });
    const excel = await go('json-to-csv', { text: '[{"x":"é"}]', excel: true, header: false });
    expect(excel.result).toBe('﻿é');
  });

  it('XML options', async () => {
    const xml = await go('json-to-xml', { text: '[{"sku":"A1"}]', rootName: 'products', itemName: 'product', declaration: false });
    expect(xml.result).toBe('<products>\n  <product>\n    <sku>A1</sku>\n  </product>\n</products>');
    const ns = await go('xml-to-json', { text: '<soap:Body xmlns:soap="x"><soap:Id>007</soap:Id></soap:Body>', removeNamespaces: true, parseValues: false, keepAttributes: false, indent: 0 });
    expect(JSON.parse(ns.result)).toEqual({ Body: { Id: '007' } });
    expect(await fail(processors, 'xml-to-json', { text: '<a>\n<b>\n</a>' })).toMatch(/line \d+[\s\S]*\|/);
  });

  it('minifiers report savings and errors', async () => {
    const html = await go('html-minifier', { text: '<style>\n a { color : red ; }\n</style>\n<script>\n function hello(name) { return "Hi " + name; }\n</script>' });
    expect(html.result).toMatch(/^<style>a\{color:red\}<\/style> <script>function hello\(\w\)\{return"Hi "\+\w\}<\/script>$/);
    expect(html.stats.Saved).toMatch(/^\d+%$/);
    expect((await go('css-minifier', { text: '/*! MIT */ a { b: c } /* x */', keepLicense: true })).result).toBe('/*! MIT */ a{b:c}');
    const err = await fail(processors, 'js-minifier', { text: 'function broken( {\n  return 1;\n}' });
    // Terser reads "( {" as a destructured parameter, so the error is reported where "return" appears
    expect(err).toMatch(/JavaScript syntax error at line 2, column \d+/);
    expect(err).toContain('2 |   return 1;');
  });

  it('formatter options', async () => {
    expect((await go('js-formatter', { text: 'if(a){b()}else{c()}', braceStyle: 'expand' })).result).toBe('if (a)\n{\n  b()\n}\nelse\n{\n  c()\n}');
    expect((await go('css-formatter', { text: 'a,b{c:d}', selectorPerLine: false })).result).toBe('a, b {\n  c: d\n}');
  });

  it('colours: alpha, shorthand, names', async () => {
    expect((await go('rgb-to-hex', { text: 'rgba(79, 70, 229, 0.5)' })).result).toBe('#4F46E580');
    expect((await go('rgb-to-hex', { text: 'rgb(255, 136, 0)', shorthand: true, lowercase: true })).result).toBe('#f80');
    expect((await go('rgb-to-hex', { text: 'tomato' })).result).toBe('#FF6347');
    expect(parseHexa('#4F46E580')).toEqual({ r: 79, g: 70, b: 229, a: 0.502 });
    expect(nearestColorName({ r: 255, g: 99, b: 71 })).toEqual({ name: 'tomato', exact: true });
    const alpha = await go('hex-to-rgb', { text: '#4F46E580' });
    expect(alpha.table.rows[0].slice(0, 3)).toEqual(['#4F46E580', 'rgba(79, 70, 229, 0.502)', 'rgb(79 70 229 / 50%)']);
  });

  it('timestamp extras', async () => {
    const rows = Object.fromEntries((await go('timestamp-converter', { text: '2026-12-25T00:00:00Z', timeZone: 'Asia/Tokyo' })).table.rows);
    expect(rows['In Asia/Tokyo']).toMatch(/December 25, 2026 at 9:00:00 AM GMT\+9/);
    expect(rows['Day of week (UTC)']).toBe('Friday');
    expect(rows['ISO week / day of year (UTC)']).toBe('Week 52, day 359');
    expect(rows['Excel serial date']).toBe('46381');
    expect(isoWeek(new Date(Date.UTC(2021, 0, 1)))).toBe(53);
    expect(await fail(processors, 'timestamp-converter', { text: '1700000000', timeZone: 'Mars/Base' })).toMatch(/Unknown time zone/);
  });
});
