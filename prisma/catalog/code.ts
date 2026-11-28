import { CatalogCategory, checkbox, field, select, when } from './types';

/**
 * Code & Data Converters category: 19 tools, each with a full guide, examples and FAQs.
 * Everything runs in the browser (module "code"; the HTML Code Editor is a widget).
 */

const m = 'code';
const PRIVACY = 'Everything happens in your browser - your code and data are never uploaded.';
const indent = field('indent', 'Indent size', 'number', { min: 0, max: 8, default: 2 });
const indent1 = field('indent', 'Indent size', 'number', { min: 1, max: 8, default: 2 });
const jsonIndent = select('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tabs'], ['0', 'None (minified)']]);

const SAMPLE_JSON = '{"name":"Alice","age":30,"active":true,"tags":["admin","editor"],"address":{"city":"London","zip":"EC1A"}}';
const BROKEN_JSON = '{\n  "name": "Alice",\n  "age": 30,\n  "tags": ["admin", "editor",],\n}';
const SAMPLE_CSV = 'name,age,city\nAlice,30,London\nBob,25,"New York, NY"\nChloé,41,Paris';

const jsonFaqs = [
  { q: 'What makes JSON invalid?', a: 'The most common causes are trailing commas, single quotes instead of double quotes, unquoted keys, comments, and values like undefined or NaN. The error shows the exact line and column, and a hint names the likely cause.' },
  { q: 'Is my JSON sent anywhere?', a: 'No. Parsing and formatting happen in your browser with the built-in JSON engine.' },
];

export const codeCatalog: CatalogCategory = {
  category: 'code-data-converters',
  tools: [
    // 1. JSON Beautifier/Validator (combined suite)
    {
      name: 'JSON Beautifier & Validator (Suite)',
      slug: 'json-beautifier-validator',
      shortDesc: 'All-in-one suite: format, validate and minify JSON in one place',
      longDesc: 'Beautify JSON with your choice of indentation, check that it is valid (with the exact error location and a hint), or minify it - all in one tool.',
      type: 'DATA',
      featured: true,
      processorConfig: {
        module: m,
        downloadExtension: 'json',
        operations: ['beautify', 'validate', 'minify'],
        placeholder: SAMPLE_JSON,
        options: [when(jsonIndent, 'operation', 'beautify'), when(checkbox('sortKeys', 'Sort keys A→Z'), 'operation', 'beautify', 'minify'), when(checkbox('escapeNonAscii', 'Escape non-ASCII as \\uXXXX'), 'operation', 'beautify', 'minify')],
      },
      guide: {
        howItWorks: [
          'Your text is parsed with the browser\'s strict JSON parser.',
          'Beautify re-writes it with consistent indentation and line breaks; Minify removes all whitespace; Validate only checks it.',
          'If parsing fails, you see the line and column, the surrounding lines with a ^ marker, and a hint about the likely mistake.',
          'Stats show the structure: top-level type, total keys, arrays and nesting depth.',
        ],
        requirements: ['JSON text - an object {…} or array […], or a single value.'],
        tips: ['Sort keys to make two JSON files easy to compare.', 'Minified JSON is best for APIs and storage; beautified JSON is best for reading and code review.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Beautify', input: { operation: 'beautify', text: SAMPLE_JSON } },
          { label: 'Find an error', input: { operation: 'validate', text: BROKEN_JSON } },
          { label: 'Minify', input: { operation: 'minify', text: '{\n  "a": 1,\n  "b": [1, 2, 3]\n}' } },
        ],
      },
      faqs: jsonFaqs,
    },

    // 2. Markdown To HTML
    {
      name: 'Markdown To HTML',
      slug: 'markdown-to-html',
      shortDesc: 'Convert Markdown into HTML with a live preview',
      longDesc: 'Convert Markdown - including GitHub-flavoured tables, task lists and fenced code - into clean HTML, as a fragment or a complete styled HTML page, with a rendered preview.',
      type: 'CODE',
      processorConfig: {
        module: m,
        previewHtml: true,
        downloadExtension: 'html',
        placeholder: '# Hello\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two',
        options: [checkbox('gfm', 'GitHub-flavoured Markdown (tables, task lists)', true), checkbox('breaks', 'Treat single line breaks as <br>'), checkbox('fullDocument', 'Full HTML page with basic styles')],
      },
      guide: {
        howItWorks: [
          'The Markdown is parsed by the "marked" library into a document structure: headings, paragraphs, lists, links, code and so on.',
          'Each element is written out as the matching HTML tag (# → <h1>, **x** → <strong>, - item → <li>…).',
          'With "Full HTML page", the result is wrapped in a complete document with a title and readable styles, ready to save as a .html file.',
          'The preview renders the HTML in a locked-down sandbox, so any scripts in it cannot run.',
        ],
        requirements: ['Markdown text, e.g. a README, notes or documentation.'],
        tips: [
          'GitHub-flavoured Markdown adds tables (| a | b |), task lists (- [x]) and ~~strikethrough~~.',
          'Normally a single line break is ignored in Markdown; turn on "line breaks as <br>" for chat-style text.',
        ],
        limitations: ['Raw HTML inside the Markdown is passed through as-is - only use Markdown from sources you trust in your own pages.'],
        privacy: PRIVACY,
        examples: [
          { label: 'README', input: { text: '# Project\n\nA **fast** tool.\n\n## Install\n\n```bash\nnpm install tool\n```\n\n| Option | Default |\n|---|---|\n| debug | false |\n\n- [x] Done\n- [ ] Todo' } },
          { label: 'Full page', input: { text: '# My page\n\nHello *world*!', fullDocument: true } },
        ],
      },
      faqs: [{ q: 'What is Markdown?', a: 'A simple way to format text with plain characters - # for headings, ** for bold, - for lists - used by GitHub, Reddit, Notion, documentation sites and many editors.' }],
    },

    // 3. HTML To Markdown
    {
      name: 'HTML To Markdown',
      slug: 'html-to-markdown',
      shortDesc: 'Convert HTML into clean Markdown (tables included)',
      longDesc: 'Turn HTML - including tables, strikethrough and task lists - into readable Markdown, with control over headings, bullets, code blocks and link style. Scripts and styles are dropped.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'md',
        placeholder: '<h1>Hello</h1>\n<p>Some <strong>bold</strong> text.</p>',
        options: [
          select('headingStyle', 'Headings', [['atx', '# Hash style'], ['setext', 'Underline style']]),
          select('bulletListMarker', 'List bullet', [['-', '-'], ['*', '*'], ['+', '+']]),
          select('codeBlockStyle', 'Code blocks', [['fenced', '```fenced```'], ['indented', 'Indented']]),
          select('linkStyle', 'Links', [['inlined', 'Inline [text](url)'], ['referenced', 'Reference [text][1]']]),
          checkbox('gfm', 'Tables, strikethrough and task lists (GFM)', true),
        ],
      },
      guide: {
        howItWorks: [
          'The HTML is parsed by your browser into a document tree.',
          'The Turndown library walks the tree and writes each element as Markdown: <h2> → ##, <strong> → **, <a> → [text](url).',
          'With GFM on, <table> becomes a Markdown table, <del> becomes ~~strikethrough~~ and checkbox lists become task lists.',
          '<script>, <style> and <noscript> are removed completely.',
        ],
        requirements: ['HTML - a whole page or just a fragment.'],
        tips: ['Copy an article\'s HTML from your browser\'s developer tools to move it into a Markdown wiki or static site.', 'Reference-style links keep long URLs out of the text for easier reading.'],
        limitations: ['Layout, colours and other CSS styling cannot be expressed in Markdown and are lost.', 'Complex tables (merged cells) are simplified.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Article', input: { text: '<h2>Release notes</h2><p>We <strong>fixed</strong> 3 bugs and <del>broke</del> nothing.</p><ul><li>Faster load</li><li>New <a href="https://example.com/docs">docs</a></li></ul>' } },
          { label: 'Table', input: { text: '<table><tr><th>Plan</th><th>Price</th></tr><tr><td>Free</td><td>$0</td></tr><tr><td>Pro</td><td>$9</td></tr></table>' } },
        ],
      },
      faqs: [{ q: 'Why is some formatting missing?', a: 'Markdown only supports basic formatting (headings, emphasis, lists, links, images, code, tables). Colours, fonts, alignment and layout have no Markdown equivalent.' }],
    },

    // 4. CSV To JSON
    {
      name: 'CSV To JSON',
      slug: 'csv-to-json',
      shortDesc: 'Convert CSV data into JSON',
      longDesc: 'Convert CSV (comma, semicolon, tab or pipe separated) into JSON - as objects, arrays, or keyed by the first column - with numbers detected, nested keys from dotted headers and a preview table.',
      type: 'DATA',
      featured: true,
      processorConfig: {
        module: m,
        downloadExtension: 'json',
        placeholder: SAMPLE_CSV,
        options: [
          select('output', 'Output shape', [['objects', 'Array of objects'], ['arrays', 'Array of arrays (rows)'], ['keyed', 'Object keyed by first column']]),
          select('delimiter', 'Delimiter', [['auto', 'Detect automatically'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']]),
          when(checkbox('header', 'First row is a header', true), 'output', 'objects', 'keyed'),
          checkbox('dynamicTyping', 'Convert numbers and true/false', true),
          when(checkbox('nest', 'Nest dotted headers (address.city → {address:{city}})'), 'output', 'objects', 'keyed'),
          indent,
        ],
      },
      guide: {
        howItWorks: [
          'The CSV is parsed by the PapaParse library, which handles quoted fields, commas and line breaks inside quotes, and detects the delimiter.',
          'With a header row, each following row becomes an object using the headers as keys.',
          'Numbers and true/false are converted to real JSON numbers and booleans (turn this off to keep everything as text, e.g. for ZIP codes with leading zeros).',
          'The first 10 rows are shown in a preview table so you can check the columns.',
        ],
        requirements: ['CSV text, e.g. exported from Excel, Google Sheets or a database.'],
        tips: [
          'Excel in many European countries exports with semicolons - "Detect automatically" handles that.',
          'Turn off number conversion to keep leading zeros (phone numbers, ZIP codes, IDs).',
          '"Keyed by first column" is handy for lookups: {"alice": {...}, "bob": {...}}.',
        ],
        privacy: PRIVACY,
        examples: [
          { label: 'People', input: { text: SAMPLE_CSV } },
          { label: 'Semicolons + nesting', input: { text: 'id;name;address.city;address.zip\n1;Alice;London;EC1A\n2;Bob;Paris;75001', nest: true } },
          { label: 'Keyed by id', input: { text: 'sku,name,price\nA1,Pen,1.5\nB2,Book,12', output: 'keyed' } },
        ],
      },
      faqs: [{ q: 'Why did my ZIP code lose its leading zero?', a: '"Convert numbers" turns 01234 into the number 1234. Untick it to keep every value as text.' }],
    },

    // 5. JSON To CSV
    {
      name: 'JSON To CSV',
      slug: 'json-to-csv',
      shortDesc: 'Convert a JSON array into CSV for Excel and Sheets',
      longDesc: 'Convert a JSON array of objects into CSV. Nested objects become dot-notation columns (address.city) or JSON text, and an Excel-friendly option keeps accents and emoji intact.',
      type: 'DATA',
      processorConfig: {
        module: m,
        downloadExtension: 'csv',
        placeholder: '[{"name":"Alice","age":30,"address":{"city":"London"}},{"name":"Bob","age":25}]',
        options: [
          select('delimiter', 'Delimiter', [[',', 'Comma'], [';', 'Semicolon (European Excel)'], ['\t', 'Tab'], ['|', 'Pipe']]),
          select('nested', 'Nested objects', [['flatten', 'Flatten to columns (address.city)'], ['json', 'Keep as JSON text']]),
          checkbox('header', 'Include header row', true),
          checkbox('excel', 'Excel-friendly (UTF-8 BOM)'),
        ],
      },
      guide: {
        howItWorks: [
          'The JSON is parsed; a single object is treated as a one-row array.',
          'Nested objects are flattened into dot-notation columns (or kept as JSON text); arrays of simple values are joined with "; ".',
          'All keys from all rows are collected into columns, so rows with missing fields simply get empty cells.',
          'Values are written as CSV with quoting where needed (commas, quotes, line breaks).',
        ],
        requirements: ['A JSON array of objects, e.g. an API response.'],
        tips: ['If accents or emoji look garbled when opening in Excel, tick "Excel-friendly".', 'Use semicolons if your Excel uses commas as the decimal separator.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Users', input: { text: '[{"name":"Alice","age":30,"address":{"city":"London"}},{"name":"Bob, Jr","tags":["x","y"]}]' } },
          { label: 'Excel (semicolon)', input: { text: '[{"product":"Café crème","price":3.5},{"product":"Thé 🍵","price":2.8}]', delimiter: ';', excel: true } },
        ],
      },
      faqs: [{ q: 'What happens to nested arrays of objects?', a: 'They cannot be expressed as flat columns, so they are written into the cell as JSON text.' }],
    },

    // 6. JSON To XML
    {
      name: 'JSON To XML',
      slug: 'json-to-xml',
      shortDesc: 'Convert JSON into XML',
      longDesc: 'Convert JSON objects and arrays into well-formed XML, with your choice of root and item element names. Keys with the attribute prefix (@_ by default) become attributes.',
      type: 'DATA',
      processorConfig: {
        module: m,
        downloadExtension: 'xml',
        placeholder: '{"book":{"@_id":"1","title":"Dune","authors":["Frank Herbert"]}}',
        options: [
          field('rootName', 'Root element', 'text', { default: 'root' }),
          field('itemName', 'Element name for top-level array items', 'text', { default: 'item' }),
          field('attributePrefix', 'Attribute key prefix', 'text', { default: '@_' }),
          checkbox('declaration', 'Include <?xml ...?> declaration', true),
          indent,
        ],
      },
      guide: {
        howItWorks: [
          'The JSON is parsed and wrapped in the root element you choose.',
          'Each key becomes an element; arrays become repeated elements with the same name.',
          'Keys starting with the attribute prefix (e.g. "@_id") become attributes of their parent element.',
          'Special characters (& < >) are escaped so the XML is always well-formed.',
        ],
        requirements: ['Valid JSON. Keys must be valid XML names (letters, digits, - _ . and not starting with a digit).'],
        tips: ['Converting a top-level array? Set "item" to something meaningful like "product".'],
        limitations: ['XML has no number or boolean types - everything becomes text.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Book with attribute', input: { text: '{"book":{"@_id":"1","title":"Dune & More","authors":["A","B"]}}', rootName: 'library' } },
          { label: 'Array of products', input: { text: '[{"sku":"A1","price":9.5},{"sku":"B2","price":12}]', rootName: 'products', itemName: 'product' } },
        ],
      },
      faqs: [{ q: 'How do I create XML attributes?', a: 'Prefix the key with the attribute prefix, by default "@_": {"book": {"@_id": "1"}} becomes <book id="1">.' }],
    },

    // 7. XML To JSON
    {
      name: 'XML To JSON',
      slug: 'xml-to-json',
      shortDesc: 'Convert XML into JSON',
      longDesc: 'Convert XML documents (RSS feeds, SOAP responses, config files) into JSON. Attributes are kept with a prefix, values can be type-converted, namespaces stripped, and invalid XML is pinpointed.',
      type: 'DATA',
      processorConfig: {
        module: m,
        downloadExtension: 'json',
        placeholder: '<book id="1">\n  <title>Dune</title>\n  <year>1965</year>\n</book>',
        options: [
          checkbox('keepAttributes', 'Keep attributes', true),
          when(field('attributePrefix', 'Attribute key prefix', 'text', { default: '@' }), 'keepAttributes', true),
          checkbox('parseValues', 'Convert numbers and true/false', true),
          checkbox('removeNamespaces', 'Remove namespace prefixes (soap:Body → Body)'),
          indent,
        ],
      },
      guide: {
        howItWorks: [
          'The XML is first validated; any error is reported with its line, column and the surrounding lines.',
          'Each element becomes a JSON key; repeated elements become arrays; text content becomes the value.',
          'Attributes become keys with your prefix (e.g. "@id"). Numbers and booleans are converted unless you turn that off.',
        ],
        requirements: ['Well-formed XML (every tag closed, one root element).'],
        tips: ['Strip namespaces to get clean keys from SOAP and RSS documents.', 'Turn off value conversion to keep IDs like 007 as text.'],
        limitations: ['Mixed content (text and elements side by side) and comments are simplified.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Book', input: { text: '<book id="1"><title>Dune</title><year>1965</year><tags><tag>sci-fi</tag><tag>classic</tag></tags></book>' } },
          { label: 'RSS feed', input: { text: '<rss version="2.0"><channel><title>News</title><item><title>First</title><link>https://x.com/1</link></item><item><title>Second</title><link>https://x.com/2</link></item></channel></rss>' } },
          { label: 'Broken XML', input: { text: '<a>\n  <b>text</b>\n  <c>\n</a>' } },
        ],
      },
      faqs: [{ q: 'Why is a single child not an array?', a: 'XML does not say whether an element can repeat. One <tag> becomes a value; two or more become an array. Code reading the JSON should handle both.' }],
    },

    // 8. HTML Minifier
    {
      name: 'HTML Minifier',
      slug: 'html-minifier',
      shortDesc: 'Minify HTML, including inline CSS and JavaScript',
      longDesc: 'Shrink HTML by removing comments and collapsing whitespace, and optionally minify inline <style> and <script> blocks. Content inside <pre> and <textarea> is preserved.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'html',
        options: [checkbox('removeComments', 'Remove comments', true), checkbox('minifyInline', 'Minify inline CSS and JavaScript', true)],
      },
      guide: {
        howItWorks: [
          '<pre>, <textarea>, <script> and <style> blocks are set aside so their content is not altered by whitespace collapsing.',
          'Comments are removed (except old Internet Explorer conditional comments) and runs of whitespace become a single space; space between tags is removed.',
          'If enabled, inline CSS is minified and inline JavaScript is compressed with Terser.',
        ],
        requirements: ['HTML - a full page or a fragment.'],
        tips: ['Minifying typically saves 10-25% on HTML; enabling gzip/brotli compression on your server saves far more - do both.'],
        limitations: ['Whitespace between inline elements (e.g. two <a> tags) is collapsed to one space but never fully removed, so text does not run together.'],
        privacy: PRIVACY,
        examples: [{ label: 'Page with CSS and JS', input: { text: '<!DOCTYPE html>\n<html>\n  <head>\n    <!-- page styles -->\n    <style>\n      body { color : red ; margin: 0 }\n    </style>\n  </head>\n  <body>\n    <h1>  Hello   world  </h1>\n    <script>\n      function greet(name) { console.log("Hi " + name); }\n      greet("there");\n    </script>\n  </body>\n</html>' } }],
      },
      faqs: [{ q: 'Is minified HTML safe?', a: 'Yes - browsers ignore the removed whitespace and comments. Keep your original source for editing, and minify as a build step.' }],
    },

    // 9. CSS Minifier
    {
      name: 'CSS Minifier',
      slug: 'css-minifier',
      shortDesc: 'Minify CSS to reduce file size',
      longDesc: 'Remove comments and unnecessary whitespace from CSS while keeping strings intact, optionally preserving /*! license */ comments.',
      type: 'CODE',
      processorConfig: { module: m, downloadExtension: 'css', options: [checkbox('keepLicense', 'Keep /*! license */ comments')] },
      guide: {
        howItWorks: [
          'String values (like content: "a  b") are protected so their spacing is not changed.',
          'Comments are removed, whitespace is collapsed, and spaces around { } ; : , > are dropped.',
          'The last semicolon before each } is removed - it is optional in CSS.',
        ],
        requirements: ['CSS code.'],
        tips: ['Libraries mark their license with /*! … */ - keep it when you redistribute.'],
        limitations: ['This is a safe whitespace minifier; it does not merge duplicate rules or shorten colours like an advanced optimiser.'],
        privacy: PRIVACY,
        examples: [{ label: 'Stylesheet', input: { text: '/* Buttons */\n.btn {\n  color : #ffffff ;\n  padding: 8px 16px;\n}\n\n.btn:hover,\n.btn:focus {\n  background: #4f46e5;\n}\n\n@media (max-width: 600px) {\n  .btn { width: 100%; }\n}' } }],
      },
      faqs: [{ q: 'How much does minifying CSS save?', a: 'Usually 15-30% of the file size before compression. Combined with gzip or brotli on the server, CSS files often shrink by 80% or more.' }],
    },

    // 10. JS Minifier
    {
      name: 'JS Minifier',
      slug: 'js-minifier',
      shortDesc: 'Minify JavaScript with Terser',
      longDesc: 'Compress JavaScript with Terser: whitespace and comments removed, variables shortened and dead code dropped. Syntax errors are reported with their exact line and column.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'js',
        options: [checkbox('mangle', 'Shorten variable names', true), checkbox('preserveComments', 'Keep license comments')],
      },
      guide: {
        howItWorks: [
          'Terser parses your code into a syntax tree - so it understands the code rather than just deleting spaces.',
          'It applies safe optimisations in two passes: removing dead code, joining declarations, simplifying expressions.',
          'Local variable names are shortened to single letters (mangling); public names are left alone.',
          'The result is printed without unnecessary whitespace. Syntax errors stop the process and are shown with the exact location.',
        ],
        requirements: ['Valid modern JavaScript (ES2020+ syntax is supported).'],
        tips: ['Minify as part of your build, and keep the original code for debugging.', 'Turn off "Shorten variable names" if other scripts depend on your top-level function names.'],
        limitations: ['TypeScript and JSX must be compiled to JavaScript first.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Function', input: { text: '// Sum the prices of all items\nfunction totalPrice(items) {\n  let total = 0;\n  for (const item of items) {\n    total += item.price * item.quantity;\n  }\n  return total;\n}\nconsole.log(totalPrice([{ price: 2, quantity: 3 }]));' } },
          { label: 'Syntax error', input: { text: 'function broken( {\n  return 1;\n}' } },
        ],
      },
      faqs: [{ q: 'Will minified code behave the same?', a: 'Yes - Terser only applies transformations that keep the behaviour identical. Code that relies on function.name or reads its own source text is the rare exception.' }],
    },

    // 11. HTML Formatter
    {
      name: 'HTML Formatter',
      slug: 'html-formatter',
      shortDesc: 'Beautify and indent HTML',
      longDesc: 'Format minified or messy HTML with consistent indentation, optional line wrapping, and control over blank lines.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'html',
        placeholder: '<div><p>Hello<b>world</b></p><ul><li>one</li><li>two</li></ul></div>',
        options: [
          indent1,
          field('wrap', 'Wrap lines at (0 = never)', 'number', { min: 0, max: 500, default: 0 }),
          checkbox('indentInner', 'Indent inside <head> and <body>', true),
          checkbox('keepBlankLines', 'Keep blank lines', true),
        ],
      },
      guide: {
        howItWorks: ['The HTML is tokenised into tags and text by js-beautify.', 'Each nested element is indented one level deeper; inline elements (<b>, <a>, <span>) stay on the same line as their text.', 'Long lines can be wrapped at a chosen width.'],
        requirements: ['HTML code.'],
        tips: ['Paste minified page source to make it readable before debugging.'],
        privacy: PRIVACY,
        examples: [{ label: 'Minified page', input: { text: '<!DOCTYPE html><html><head><title>Test</title></head><body><nav><a href="/">Home</a><a href="/about">About</a></nav><main><h1>Title</h1><p>Hello <b>world</b></p></main></body></html>' } }],
      },
      faqs: [{ q: 'Does formatting change how the page looks?', a: 'Almost never. Browsers collapse whitespace between tags; only content inside <pre> or elements with white-space CSS rules is sensitive to it, and those are preserved.' }],
    },

    // 12. CSS Formatter
    {
      name: 'CSS Formatter',
      slug: 'css-formatter',
      shortDesc: 'Beautify and indent CSS',
      longDesc: 'Format minified or messy CSS with one declaration per line, blank lines between rules and one selector per line.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'css',
        placeholder: 'a{color:red;margin:0}b{font-weight:700}',
        options: [indent1, checkbox('blankLineBetweenRules', 'Blank line between rules', true), checkbox('selectorPerLine', 'One selector per line', true)],
      },
      guide: {
        howItWorks: ['The CSS is split into rules, selectors and declarations.', 'Each declaration goes on its own indented line; nested @media blocks are indented further.', 'Optional blank lines and one-selector-per-line make large stylesheets easier to scan.'],
        requirements: ['CSS code (minified or not).'],
        privacy: PRIVACY,
        examples: [{ label: 'Minified CSS', input: { text: '.btn,.link{color:#fff;padding:8px 16px}.btn:hover{background:#4f46e5}@media (max-width:600px){.btn{width:100%}}' } }],
      },
      faqs: [{ q: 'Can I format SCSS or LESS?', a: 'Simple SCSS and LESS usually format fine, since the syntax is close to CSS, but advanced features (mixins with logic) are not specifically supported.' }],
    },

    // 13. JS Formatter
    {
      name: 'JS Formatter',
      slug: 'js-formatter',
      shortDesc: 'Beautify and indent JavaScript',
      longDesc: 'Format minified or messy JavaScript (and JSON) into readable, indented code, with brace style, blank-line and line-wrap options.',
      type: 'CODE',
      processorConfig: {
        module: m,
        downloadExtension: 'js',
        placeholder: 'function a(b){if(b){return 1}else{return 2}}',
        options: [
          indent1,
          select('braceStyle', 'Brace style', [['collapse', 'Same line: if (x) {'], ['expand', 'New line (Allman)'], ['end-expand', 'Same line, else on new line']]),
          field('wrap', 'Wrap lines at (0 = never)', 'number', { min: 0, max: 500, default: 0 }),
          checkbox('keepBlankLines', 'Keep blank lines', true),
        ],
      },
      guide: {
        howItWorks: ['The code is tokenised by js-beautify.', 'Blocks are indented, statements are placed on their own lines and spacing around operators is normalised.', 'Brace style decides where { goes.'],
        requirements: ['JavaScript code. Minified code works too.'],
        tips: ['Formatting does not restore original variable names from minified code - but it makes the structure readable.'],
        privacy: PRIVACY,
        examples: [{ label: 'Minified code', input: { text: 'const a=[1,2,3].map(n=>n*2).filter(n=>n>2);function f(x){if(x>1){return"big"}else{return"small"}}console.log(a,f(3));' } }],
      },
      faqs: [{ q: 'What is the difference between a formatter and a linter?', a: 'A formatter only changes layout (indentation, spacing, line breaks). A linter checks for likely bugs and style rule violations.' }],
    },

    // 14. RGB To Hex
    {
      name: 'RGB To Hex',
      slug: 'rgb-to-hex',
      shortDesc: 'Convert RGB and RGBA colours to HEX codes',
      longDesc: 'Convert rgb(255, 128, 0), rgba with transparency, percentages or plain "255, 128, 0" values into HEX codes - with short form, lowercase and the nearest CSS colour name.',
      type: 'CODE',
      processorConfig: {
        module: m,
        compactInput: true,
        hideText: true,
        placeholder: 'rgb(255, 128, 0)',
        options: [checkbox('shorthand', 'Use short form when possible (#F80)'), checkbox('lowercase', 'Lowercase')],
      },
      guide: {
        howItWorks: [
          'Each line is read as red, green and blue values from 0-255 (percentages also work) and an optional alpha (transparency) from 0-1.',
          'Each value is written as two hexadecimal digits: 255 → FF, 128 → 80, 0 → 00.',
          'With transparency, a fourth pair is added (#RRGGBBAA). We also find the closest of the 148 named CSS colours.',
        ],
        requirements: ['One or more RGB colours, one per line: rgb(…), rgba(…), "255 128 0" or a CSS colour name.'],
        tips: ['#RRGGBBAA (8-digit hex) is supported in all modern browsers.'],
        privacy: PRIVACY,
        examples: [
          { label: 'rgb(255, 128, 0)', input: { text: 'rgb(255, 128, 0)' } },
          { label: 'With transparency', input: { text: 'rgba(79, 70, 229, 0.5)' } },
          { label: 'Several colours', input: { text: '255, 255, 255\nrgb(100%, 0%, 50%)\n17 24 39', shorthand: true } },
        ],
      },
      faqs: [{ q: 'Why are there 8-digit HEX codes?', a: 'The last two digits store the alpha (opacity): #4F46E580 is the colour #4F46E5 at 50% opacity.' }],
    },

    // 15. Hex To RGB
    {
      name: 'Hex To RGB',
      slug: 'hex-to-rgb',
      shortDesc: 'Convert HEX colours to RGB, HSL and colour names',
      longDesc: 'Convert HEX colour codes (#FF8800, #F80, #FF880080) into RGB/RGBA, modern CSS syntax and HSL, and see the nearest named CSS colour.',
      type: 'CODE',
      processorConfig: { module: m, compactInput: true, hideText: true, placeholder: '#FF8800' },
      guide: {
        howItWorks: [
          'The HEX code is split into pairs of digits - red, green, blue and optionally alpha. Short codes like #F80 are expanded to #FF8800 first.',
          'Each pair is converted from hexadecimal to a number from 0-255.',
          'We also give the HSL (hue, saturation, lightness) form, the modern CSS rgb() syntax and the nearest of the 148 CSS colour names.',
        ],
        requirements: ['One or more HEX colour codes (3, 4, 6 or 8 digits, # optional), one per line.'],
        tips: ['HSL makes it easy to create lighter or darker shades: change only the last (lightness) number.'],
        privacy: PRIVACY,
        examples: [
          { label: '#FF8800', input: { text: '#FF8800' } },
          { label: 'Short + alpha', input: { text: '#f80\n#4F46E580' } },
          { label: 'Brand colours', input: { text: '#1DA1F2\n#FF0000\n#25D366' } },
        ],
      },
      faqs: [{ q: 'What is the difference between RGB and HSL?', a: 'RGB mixes red, green and blue light. HSL describes the same colour as hue (0-360° around the colour wheel), saturation and lightness, which is more intuitive for adjusting colours.' }],
    },

    // 16. JSON Beautifier
    {
      name: 'JSON Formatter & Beautifier',
      slug: 'json-beautifier',
      shortDesc: 'Quickly format and pretty-print JSON with custom indentation',
      longDesc: 'Pretty-print JSON with your choice of indentation, optionally sort keys alphabetically or escape non-ASCII characters - with precise error locations for invalid JSON.',
      type: 'DATA',
      processorConfig: {
        module: m,
        downloadExtension: 'json',
        placeholder: SAMPLE_JSON,
        options: [jsonIndent, checkbox('sortKeys', 'Sort keys A→Z'), checkbox('escapeNonAscii', 'Escape non-ASCII as \\uXXXX')],
      },
      guide: {
        howItWorks: [
          'The text is parsed as strict JSON.',
          'It is written back out with one key per line and your chosen indentation; keys can be sorted at every level.',
          'If the JSON is invalid, the error shows the line, column and surrounding text with a hint.',
        ],
        requirements: ['Valid JSON text (use JSON Validator to find problems first).'],
        tips: ['Escaping non-ASCII produces pure-ASCII output, useful for systems that mishandle UTF-8.'],
        privacy: PRIVACY,
        examples: [
          { label: 'API response', input: { text: SAMPLE_JSON } },
          { label: 'Sorted keys', input: { text: '{"zeta":1,"alpha":{"b":2,"a":1},"mid":[3,2,1]}', sortKeys: true } },
        ],
      },
      faqs: jsonFaqs,
    },

    // 17. JSON Validator
    {
      name: 'JSON Validator',
      slug: 'json-validator',
      shortDesc: 'Check if JSON is valid - and see exactly where it breaks',
      longDesc: 'Validate JSON and see exactly where any syntax error is - line, column and the surrounding code with a pointer - plus a hint about the likely cause.',
      type: 'DATA',
      processorConfig: { module: m, runLabel: 'Validate', placeholder: BROKEN_JSON },
      guide: {
        howItWorks: [
          'The text is parsed with the browser\'s strict JSON parser (RFC 8259).',
          'If it is valid, you see the structure: top-level type, number of keys, arrays and nesting depth.',
          'If not, the error position is converted to a line and column and shown with the surrounding lines and a ^ marker.',
          'The text is also checked for common mistakes - trailing commas, single quotes, unquoted keys, comments - to explain the cause.',
        ],
        requirements: ['The JSON text you want to check.'],
        tips: ['JavaScript objects are not JSON: keys need double quotes and trailing commas are not allowed.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Trailing comma', input: { text: BROKEN_JSON } },
          { label: 'Single quotes', input: { text: "{'name': 'Alice'}" } },
          { label: 'Valid JSON', input: { text: SAMPLE_JSON } },
        ],
      },
      faqs: jsonFaqs,
    },

    // 18. Timestamp Converter
    {
      name: 'Timestamp Converter',
      slug: 'timestamp-converter',
      shortDesc: 'Convert Unix timestamps to dates and back',
      longDesc: 'Convert Unix timestamps (seconds or milliseconds) into readable dates in any time zone, or a date into a timestamp - with ISO 8601, HTTP date, week number, day of year and Excel serial date.',
      type: 'DATA',
      processorConfig: {
        module: m,
        compactInput: true,
        allowEmptyInput: true,
        hideText: true,
        runLabel: 'Convert',
        inputLabel: 'Timestamp or date (empty = now)',
        placeholder: '1700000000 or 2024-05-01T14:30:00Z',
        options: [
          select('unit', 'Numbers are', [['auto', 'Detect seconds/milliseconds'], ['s', 'Seconds'], ['ms', 'Milliseconds']]),
          select('timeZone', 'Show in time zone', [
            ['local', 'My local time'],
            ['UTC', 'UTC'],
            ['America/New_York', 'New York'],
            ['America/Los_Angeles', 'Los Angeles'],
            ['Europe/London', 'London'],
            ['Europe/Berlin', 'Berlin / Paris'],
            ['Asia/Kolkata', 'India'],
            ['Asia/Singapore', 'Singapore'],
            ['Asia/Tokyo', 'Tokyo'],
            ['Australia/Sydney', 'Sydney'],
          ]),
        ],
      },
      guide: {
        howItWorks: [
          'A number is read as a Unix timestamp: seconds since 1 January 1970 UTC. Values of 100 billion or more are treated as milliseconds.',
          'Text is read as a date (ISO 8601 like 2024-05-01T14:30:00Z works best). Leave the box empty for the current time.',
          'The moment is shown in many formats: Unix seconds and milliseconds, ISO 8601, HTTP date, your chosen time zone, relative time, week number and Excel serial date.',
        ],
        requirements: ['A Unix timestamp, a date/time, or nothing (for now).'],
        tips: [
          '10-digit timestamps are seconds (most Unix tools); 13-digit ones are milliseconds (JavaScript, Java).',
          'Dates without a time zone (2024-05-01 14:30) are read in your local time zone; add "Z" for UTC.',
        ],
        limitations: ['Leap seconds are not counted, as in all Unix timestamps.'],
        privacy: PRIVACY,
        examples: [
          { label: '1700000000', input: { text: '1700000000' } },
          { label: 'Milliseconds in Tokyo', input: { text: '1735689600000', timeZone: 'Asia/Tokyo' } },
          { label: 'ISO date → timestamp', input: { text: '2026-12-25T00:00:00Z' } },
          { label: 'Now', input: { text: '' } },
        ],
      },
      faqs: [
        { q: 'What is a Unix timestamp?', a: 'The number of seconds since 00:00:00 UTC on 1 January 1970 (the "Unix epoch"). It is time-zone independent, which makes it ideal for storing moments in databases and APIs.' },
        { q: 'What is the Year 2038 problem?', a: 'Systems storing timestamps as 32-bit signed integers overflow on 19 January 2038. Modern systems use 64-bit values, which last for billions of years.' },
      ],
    },

    // 19. HTML Code Editor
    {
      name: 'HTML Code Editor',
      slug: 'html-code-editor',
      shortDesc: 'Write HTML, CSS and JavaScript with a live preview and console',
      longDesc: 'A simple online code playground: edit HTML, CSS and JavaScript side by side, see the result instantly, read console output and errors, start from templates and download your page.',
      type: 'CODE',
      processorConfig: { widget: 'html-editor' },
      guide: {
        howItWorks: [
          'Type in the HTML, CSS and JS tabs. With Auto-run on, the preview updates half a second after you stop typing (or press Ctrl/⌘+Enter).',
          'The three parts are combined into one HTML page and loaded into a sandboxed frame.',
          'console.log, warnings, errors and unhandled exceptions from your code appear in the console panel.',
          'Your code is saved in this browser automatically, and "Download" saves it as a single index.html file.',
        ],
        requirements: ['A modern browser. No account or installation needed.'],
        tips: ['Start from a template (Profile card, Flexbox layout, JavaScript counter) to learn by changing things.', 'Turn off Auto-run when writing heavy scripts and run manually.', 'Errors in the console point to the line in your JS tab, e.g. "(JS line 9)".'],
        limitations: [
          'The preview is sandboxed: it cannot access this site, your cookies, or open pop-ups. Forms and localStorage inside the preview are restricted.',
          'External libraries can be loaded with <script src="https://…"> from a CDN.',
        ],
        privacy: 'Your code stays in your browser (saved in local storage on this device) and is never uploaded.',
      },
      faqs: [
        { q: 'Is my code saved?', a: 'Yes, in your browser\'s local storage on this device. It is not uploaded, so it will not appear on other devices. Use Download to keep a copy.' },
        { q: 'Why doesn\'t alert() or localStorage work in some cases?', a: 'The preview runs in a secure sandbox to protect you and this site. Dialogs work, but storage and pop-up windows are restricted.' },
      ],
    },
  ],
};
