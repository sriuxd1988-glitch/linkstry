import { CatalogTool, checkbox, field, select, when } from './types';

/**
 * Batch 2 developer, JSON, SEO and utility tools, grouped by the category they join (see index.ts).
 * Each has a full guide, examples and FAQs.
 */

const CODE_PRIVACY = 'Everything happens in your browser - your code and data are never uploaded.';
const TEXT_PRIVACY = 'Your text never leaves your browser.';
const GEN_PRIVACY = 'Everything is generated in your browser - nothing you enter is sent anywhere.';

const SAMPLE_TSV = 'name\tage\tcity\nAlice\t30\tLondon\nBob\t25\tNew York\nChloé\t41\tParis';
const SAMPLE_ORDER = '{\n  "orderId": "A-1001",\n  "createdAt": "2025-03-14T09:30:00Z",\n  "customer": { "name": "Ada Lovelace", "email": "ada@example.com" },\n  "items": [\n    { "sku": "BK-1", "qty": 2, "price": 9.99 },\n    { "sku": "PN-7", "qty": 1, "price": 1.5, "giftWrap": true }\n  ],\n  "coupon": null\n}';

// ---------- Code & Data Converters ----------

export const codeTools: CatalogTool[] = [
  {
    name: 'JSON Viewer',
    slug: 'json-viewer',
    shortDesc: 'Explore JSON as a collapsible tree, search it and copy any path',
    longDesc:
      'Paste or open a JSON file to explore it as an interactive tree: expand and collapse objects and arrays, search keys and values, and click any line to copy its JSONPath (like $.items[0].price) or its value. Errors are shown with the exact line and column.',
    type: 'DATA',
    featured: true,
    processorConfig: { widget: 'json-viewer' },
    guide: {
      howItWorks: [
        'Your JSON is parsed in the browser as you type. If it is invalid, you get the line, column and a likely cause instead of a tree.',
        'The tree shows each object and array with its number of keys or items; the first two levels open automatically. Strings, numbers, booleans and null each get their own colour.',
        'Search looks through keys and values, opens every branch that contains a match and highlights it.',
        'Clicking a line selects it and shows its JSONPath - the address you would use in code or tools like jq - with buttons to copy the path or the value.',
      ],
      requirements: ['JSON text, or a .json file opened from your device.'],
      tips: [
        'Use Collapse all, then open only the branch you care about, to find your way around large API responses.',
        'Copy a path straight into code: $.items[0].price becomes data.items[0].price in JavaScript.',
        'For a formatted copy of the JSON text, use the JSON Beautifier.',
      ],
      limitations: ['Very large files (tens of MB) may be slow to open in the tree.', 'Editing happens in the text box; the tree is read-only.'],
      privacy: CODE_PRIVACY,
      examples: [
        { label: 'Order with items', input: { json: SAMPLE_ORDER } },
        { label: 'Array of users', input: { json: '[{"id":1,"name":"Ada","roles":["admin"]},{"id":2,"name":"Alan","roles":[]},{"id":3,"name":"Grace","roles":["dev","ops"]}]' } },
        { label: 'Broken JSON (error)', input: { json: '{\n  "name": "Ada",\n  "tags": ["a", "b",],\n}' } },
      ],
    },
    faqs: [
      { q: 'How do I view a JSON file?', a: 'Click "Open file" and choose the .json file, or paste its contents. It appears as a tree you can expand, collapse and search. The file is read by your browser and never uploaded.' },
      { q: 'What is a JSONPath?', a: 'A way to write the location of a value inside JSON, starting with $ for the root: $.customer.email or $.items[1].sku. Many tools and libraries accept it, and it maps directly to code like data.items[1].sku.' },
      { q: 'Why does my JSON show an error?', a: 'The most common causes are trailing commas, single quotes, unquoted keys and comments - none of which JSON allows. The message shows the line and column of the problem.' },
    ],
  },
  {
    name: 'JSON Schema Generator',
    slug: 'json-schema-generator',
    shortDesc: 'Generate a JSON Schema from an example JSON document',
    longDesc:
      'Turn an example JSON document into a JSON Schema (draft 2020-12 or draft-07): types, nested objects, array item schemas, required fields and formats such as email, date-time and uri are detected automatically. A quick start for API validation and documentation.',
    type: 'DATA',
    processorConfig: {
      module: 'code',
      downloadExtension: 'json',
      placeholder: SAMPLE_ORDER,
      options: [
        select('draft', 'Schema version', [['2020-12', 'Draft 2020-12 (latest)'], ['draft-07', 'Draft-07 (widest tool support)']]),
        select('required', 'Required properties', [['all', 'Every property found (in all array items)'], ['none', 'None - all optional']]),
        checkbox('formats', 'Detect formats (email, date-time, uri, uuid...)', true),
        checkbox('strict', 'Disallow extra properties (additionalProperties: false)'),
        checkbox('examples', 'Include example values'),
        field('title', 'Title (optional)', 'text', { placeholder: 'Order' }),
      ],
    },
    guide: {
      howItWorks: [
        'Each value in your example becomes a schema: strings, integers, numbers, booleans, null, objects (with their properties) and arrays (with an items schema).',
        'When an array holds several objects, their schemas are merged: every property seen is included, but only properties present in all items are required. Mixed types become a list of types, such as ["string", "null"].',
        'Strings are checked against common formats - email, date-time, date, time, uri, uuid and IPv4 - when detection is on.',
        'The result starts with the $schema keyword for the version you choose, so validators know how to read it.',
      ],
      requirements: ['A representative example of the JSON you want to describe. The more varied the example (optional fields, nulls), the better the schema.'],
      tips: [
        'Use a few array items that show optional fields, so they are correctly marked as not required.',
        'Review the result: an example cannot tell the generator about allowed ranges, enums or patterns - add minimum, maximum, enum and pattern yourself.',
        'Draft-07 is supported by the most tools; 2020-12 is the latest standard and what OpenAPI 3.1 uses.',
      ],
      limitations: ['The schema reflects only the example you give; it may be too strict or too loose for real data.', 'Formats are detected by pattern and may occasionally misfire (for example a string that only looks like a date).'],
      privacy: CODE_PRIVACY,
      examples: [
        { label: 'Order document', input: { text: SAMPLE_ORDER } },
        { label: 'Array with optional fields', input: { text: '[{"id":1,"name":"Ada","email":"ada@example.com"},{"id":2,"name":"Alan","phone":null}]', strict: true } },
        { label: 'Draft-07 with examples', input: { text: '{"sku":"BK-1","price":9.99,"inStock":true}', draft: 'draft-07', examples: true, title: 'Product' } },
      ],
    },
    faqs: [
      { q: 'What is JSON Schema?', a: 'A standard way to describe the shape of JSON data - which properties exist, their types and which are required. Validators use it to check data, and tools use it to generate forms, documentation and code.' },
      { q: 'Which draft should I choose?', a: 'Draft 2020-12 is the current version and is used by OpenAPI 3.1. Draft-07 is older but supported by almost every validator and editor. If unsure, pick draft-07 for compatibility.' },
      { q: 'Why is a property marked as required?', a: 'It appeared in every object of your example. If it is really optional, include an example object without it, or choose "None" for required properties.' },
    ],
  },
  {
    name: 'TSV to JSON',
    slug: 'tsv-to-json',
    shortDesc: 'Convert tab-separated values (TSV) into JSON',
    longDesc: 'Convert tab-separated data - for example copied from Excel or Google Sheets - into JSON objects or arrays, with numbers and true/false detected and a preview table.',
    type: 'DATA',
    processorConfig: {
      module: 'code',
      downloadExtension: 'json',
      placeholder: SAMPLE_TSV,
      defaults: { delimiter: '\t' },
      options: [
        select('output', 'Output shape', [['objects', 'Array of objects'], ['arrays', 'Array of arrays (rows)'], ['keyed', 'Object keyed by first column']]),
        when(checkbox('header', 'First row is a header', true), 'output', 'objects', 'keyed'),
        checkbox('dynamicTyping', 'Convert numbers and true/false', true),
        when(checkbox('nest', 'Nest dotted headers (address.city → {address:{city}})'), 'output', 'objects', 'keyed'),
        field('indent', 'Indent size', 'number', { min: 0, max: 8, default: 2 }),
      ],
    },
    guide: {
      howItWorks: [
        'Each line is a row and each tab separates columns. With a header row, the first line gives the property names.',
        'Numbers and true/false become real JSON numbers and booleans when "Convert" is on; empty cells become null.',
        'Quoted cells may contain tabs and line breaks, following the same rules as CSV.',
      ],
      requirements: ['Tab-separated text. Copying cells from Excel, Google Sheets or Numbers gives you TSV automatically.'],
      tips: ['Select cells in a spreadsheet, copy, and paste here - spreadsheets copy as TSV.', 'Turn off number conversion to keep leading zeros (postcodes, IDs like 00123).'],
      limitations: ['Very large files (over 5 MB) may be slow.'],
      privacy: CODE_PRIVACY,
      examples: [
        { label: 'People table', input: { text: SAMPLE_TSV } },
        { label: 'Keep IDs as text', input: { text: 'id\tzip\n001\t02134\n002\t10001', dynamicTyping: false } },
        { label: 'Rows as arrays', input: { text: SAMPLE_TSV, output: 'arrays' } },
      ],
    },
    faqs: [
      { q: 'What is TSV?', a: 'Tab-separated values: plain text where each line is a row and columns are separated by tab characters. It is what spreadsheets put on the clipboard when you copy cells.' },
      { q: 'TSV or CSV - which is better?', a: 'TSV avoids problems with commas inside values (like "New York, NY"), which is why spreadsheets use it for copy and paste. CSV is more common for files.' },
    ],
  },
  {
    name: 'JSON to TSV',
    slug: 'json-to-tsv',
    shortDesc: 'Convert a JSON array into tab-separated values for spreadsheets',
    longDesc: 'Convert a JSON array of objects into TSV that pastes straight into Excel or Google Sheets columns. Nested objects become dot-notation columns or JSON text.',
    type: 'DATA',
    processorConfig: {
      module: 'code',
      downloadExtension: 'tsv',
      placeholder: '[{"name":"Alice","age":30,"address":{"city":"London"}},{"name":"Bob","age":25}]',
      defaults: { delimiter: '\t' },
      options: [
        select('nested', 'Nested objects', [['flatten', 'Flatten to columns (address.city)'], ['json', 'Keep as JSON text']]),
        checkbox('header', 'Include header row', true),
      ],
    },
    guide: {
      howItWorks: [
        'Every object in the array becomes a row, and every key found in any object becomes a column (missing values are left empty).',
        'Nested objects are flattened into columns like address.city, or kept as JSON text if you prefer.',
        'Columns are separated by tabs, so pasting into a spreadsheet fills separate cells.',
      ],
      requirements: ['A JSON array of objects (a single object also works).'],
      tips: ['Copy the result and paste it into cell A1 of a spreadsheet - each value lands in its own cell.', 'Use JSON to CSV instead if you need a .csv file for an import.'],
      privacy: CODE_PRIVACY,
      examples: [
        { label: 'Array of people', input: { text: '[{"name":"Alice","age":30,"city":"London"},{"name":"Bob","age":25,"city":"Paris"}]' } },
        { label: 'Nested objects', input: { text: '[{"id":1,"address":{"city":"Leeds","zip":"LS1"}},{"id":2,"address":{"city":"York"}}]' } },
      ],
    },
    faqs: [
      { q: 'How do I paste JSON data into Excel?', a: 'Convert it to TSV here, copy the result and paste into Excel or Google Sheets. Because columns are tab-separated, each value goes into its own cell.' },
      { q: 'What happens to nested data?', a: 'With "Flatten", nested keys become separate columns (address.city). Arrays and objects can also be kept as JSON text in a single column.' },
    ],
  },
  {
    name: 'JSON to Text',
    slug: 'json-to-text',
    shortDesc: 'Turn JSON into readable plain text, paths or a list of values',
    longDesc: 'Convert JSON into something people can read: an indented outline with friendly labels ("First name: Ada"), a list of paths and values (customer.email = "ada@example.com"), or just the values one per line.',
    type: 'DATA',
    processorConfig: {
      module: 'code',
      placeholder: SAMPLE_ORDER,
      options: [
        select('format', 'Output', [['readable', 'Readable outline'], ['paths', 'Paths and values (a.b[0] = 1)'], ['values', 'Values only, one per line']]),
        when(checkbox('humanize', 'Friendly labels (firstName → First name)', true), 'format', 'readable'),
      ],
    },
    guide: {
      howItWorks: [
        'The JSON is parsed and walked from the top. In the readable outline, each key becomes a label, nested objects are indented and array items are bulleted or numbered.',
        'Friendly labels split camelCase and snake_case names into words: orderId becomes "Order id".',
        'Paths mode writes every value with its full location, which is handy for comparing documents or searching logs.',
      ],
      requirements: ['Valid JSON.'],
      tips: ['Use the readable outline to paste API data into an email, ticket or report.', 'Paths mode plus Text Compare is a quick way to compare two JSON documents.'],
      privacy: CODE_PRIVACY,
      examples: [
        { label: 'Readable outline', input: { text: SAMPLE_ORDER } },
        { label: 'Paths and values', input: { text: SAMPLE_ORDER, format: 'paths' } },
        { label: 'Values only', input: { text: '{"emails":["a@x.com","b@y.com","c@z.com"]}', format: 'values' } },
      ],
    },
    faqs: [
      { q: 'How do I make JSON readable for non-developers?', a: 'Choose "Readable outline" with friendly labels: the braces and quotes disappear and you get an indented list like "Customer: Name: Ada Lovelace".' },
      { q: 'What is the paths format good for?', a: 'Each line shows where a value lives (items[0].price = 9.99), which makes JSON easy to search, diff and discuss.' },
    ],
  },
  {
    name: 'JS Deobfuscator',
    slug: 'js-deobfuscator',
    shortDesc: 'Make obfuscated or minified JavaScript readable again',
    longDesc:
      'Reverse common JavaScript obfuscation tricks: decode \\x and \\u escapes, inline string-array lookups, turn hex numbers back into decimals, restore !0/!1 to true/false and obj["prop"] to obj.prop - then beautify the result so it is readable.',
    type: 'CODE',
    processorConfig: {
      module: 'code',
      downloadExtension: 'js',
      placeholder: "var _0x3a1f=['log','Hello\\x20world'];console[_0x3a1f[0x0]](_0x3a1f[0x1]);",
      options: [
        checkbox('strings', 'Decode \\x and \\u escapes in strings', true),
        checkbox('arrays', 'Inline string array lookups', true),
        checkbox('numbers', 'Convert hex numbers (0xff → 255)', true),
        checkbox('booleans', 'Restore !0 / !1 / void 0', true),
        checkbox('properties', 'Simplify obj["prop"] to obj.prop', true),
        field('indent', 'Indent size', 'number', { min: 1, max: 8, default: 2 }),
      ],
    },
    guide: {
      howItWorks: [
        'Strings full of escapes like "\\x48\\x65" are decoded to the characters they stand for.',
        'A common trick stores every string in an array (var _0xa = ["log", ...]) and reads them by index; those lookups are replaced by the strings themselves.',
        'Hex numbers become decimals, !0 and !1 become true and false, void 0 becomes undefined, and obj["name"] becomes obj.name where that is valid.',
        'Finally the code is re-indented with js-beautify. The counts show what was changed.',
      ],
      requirements: ['JavaScript code - minified, packed or obfuscated.'],
      tips: [
        'Run it twice on heavily obfuscated code: inlining can reveal more patterns.',
        'Use it to inspect suspicious scripts safely - the code is only transformed as text, never run.',
        'Variable names like _0x3a1f cannot be recovered; rename them yourself as you work out what they do.',
      ],
      limitations: [
        'Original variable names and comments are lost forever during obfuscation and cannot be restored.',
        'Advanced protections (rotated or encrypted string arrays, self-defending code, control-flow flattening) are only partly undone.',
      ],
      privacy: 'The code is transformed as text in your browser. It is never executed and never uploaded.',
      examples: [
        { label: 'String array + escapes', input: { text: "var _0x3a1f=['log','Hello\\x20world','warn'];console[_0x3a1f[0x0]](_0x3a1f[0x1]);if(!0){console[_0x3a1f[0x2]](0xff);}" } },
        { label: 'Minified code', input: { text: 'function a(b,c){return b>c?!0:!1}var d=a(0x10,8);window["alert"](d);' } },
        { label: 'Unicode escapes', input: { text: 'document["write"]("\\u0048\\u0069 \\u{1F44B}");' } },
      ],
    },
    faqs: [
      { q: 'Can obfuscated JavaScript be fully reversed?', a: 'Not completely. The logic can be made readable again, but original names and comments are gone, and strong obfuscators add layers that need manual work. This tool removes the most common tricks.' },
      { q: 'Is it safe to deobfuscate a malicious script here?', a: 'Yes. The code is only processed as text - it is never run - and everything happens in your browser.' },
      { q: 'What is the difference between minified and obfuscated code?', a: 'Minified code just removes spaces and shortens names to make files smaller. Obfuscated code is deliberately scrambled to be hard to understand. Beautifying fixes the first; deobfuscating is needed for the second.' },
    ],
  },
];

// ---------- Developer Security (text tools) ----------

const SAMPLE_SRT = '1\n00:00:01,000 --> 00:00:04,000\nWelcome to the course.\n\n2\n00:00:04,500 --> 00:00:08,250\nToday we will learn about <i>subtitles</i>.\n\n3\n00:00:09,000 --> 00:00:12,000\nLet\'s begin!';
const SAMPLE_VTT = 'WEBVTT\n\nNOTE Exported from a video editor\n\nintro\n00:00:01.000 --> 00:00:04.000 align:center\n<v Host>Welcome to the course.</v>\n\n00:00:04.500 --> 00:00:08.250\nToday we will learn about <c.highlight>subtitles</c>.';

export const developerTools: CatalogTool[] = [
  {
    name: 'SRT to VTT Converter',
    slug: 'srt-to-vtt',
    shortDesc: 'Convert SRT subtitles to WebVTT for HTML5 video',
    longDesc: 'Convert SubRip (.srt) subtitles to WebVTT (.vtt) - the format HTML5 video players and most web platforms need - with an optional time shift to fix subtitles that appear too early or too late.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      placeholder: SAMPLE_SRT,
      options: [field('shift', 'Shift timing by (milliseconds, + later / − earlier)', 'number', { default: 0 }), checkbox('keepNumbers', 'Keep cue numbers as cue IDs')],
    },
    guide: {
      howItWorks: [
        'Each SRT block (number, timing line, text) is read and checked.',
        'WebVTT needs a "WEBVTT" header and uses a full stop instead of a comma in timestamps (00:00:01.000), so those are converted.',
        'The optional shift moves every cue by the same number of milliseconds, to sync subtitles with the video.',
        'Basic formatting tags like <i> and <b> work in both formats and are kept.',
      ],
      requirements: ['The contents of an .srt file (open it in a text editor and paste it here).'],
      tips: ['Subtitles appear too early? Use a positive shift, like 1500 for 1.5 seconds later.', 'Save the result with a .vtt extension and add it with <track src="subtitles.vtt" kind="subtitles" srclang="en"> in HTML.'],
      limitations: ['Positioning and styling beyond basic tags are not converted.'],
      privacy: TEXT_PRIVACY,
      examples: [
        { label: 'Sample SRT', input: { text: SAMPLE_SRT } },
        { label: 'Shift 1.5 s later', input: { text: SAMPLE_SRT, shift: 1500 } },
      ],
    },
    faqs: [
      { q: 'What is the difference between SRT and VTT?', a: 'Both are timed text formats. WebVTT (.vtt) is the web standard for HTML5 video and supports extra styling and positioning; SRT is older and widely used by desktop players and editors. Their timestamps differ only in using "." versus ",".' },
      { q: 'How do I fix subtitles that are out of sync?', a: 'Enter a shift in milliseconds: positive to make them appear later, negative to make them appear earlier. 1000 ms = 1 second.' },
    ],
  },
  {
    name: 'VTT to SRT Converter',
    slug: 'vtt-to-srt',
    shortDesc: 'Convert WebVTT subtitles to SRT',
    longDesc: 'Convert WebVTT (.vtt) subtitles - such as those downloaded from web players - to SubRip (.srt) for video editors, media players and YouTube. Notes, styles and voice tags are cleaned up, cues are numbered and timing can be shifted.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      placeholder: SAMPLE_VTT,
      options: [field('shift', 'Shift timing by (milliseconds, + later / − earlier)', 'number', { default: 0 }), checkbox('stripTags', 'Remove VTT-only tags (<v>, <c>, karaoke timestamps)', true)],
    },
    guide: {
      howItWorks: [
        'The WEBVTT header, NOTE comments and STYLE blocks are skipped; each cue\'s timing and text are read.',
        'Cue settings such as align:center are dropped, timestamps get a comma (00:00:01,000) and cues are numbered from 1, as SRT requires.',
        'Voice tags (<v Speaker>) and class tags (<c.highlight>) are removed because SRT players do not understand them; <i>, <b> and <u> are kept.',
      ],
      requirements: ['The contents of a .vtt file.'],
      tips: ['Short timestamps like 01:02.500 (no hours) are handled.', 'Save the result with a .srt extension, or use Download.'],
      privacy: TEXT_PRIVACY,
      examples: [
        { label: 'Sample VTT', input: { text: SAMPLE_VTT } },
        { label: 'Shift 0.5 s earlier', input: { text: SAMPLE_VTT, shift: -500 } },
      ],
    },
    faqs: [
      { q: 'Why convert VTT to SRT?', a: 'Many video editors, older media players and some upload forms only accept SRT, while subtitles downloaded from websites are often VTT.' },
      { q: 'Will I lose formatting?', a: 'Italic, bold and underline are kept. VTT-only features such as voice labels, CSS classes and positioning are removed, because SRT cannot store them.' },
    ],
  },
];

// ---------- SEO & Web Generators ----------

export const seoTools: CatalogTool[] = [
  {
    name: 'UTM Builder',
    slug: 'utm-builder',
    shortDesc: 'Build campaign tracking links with UTM parameters',
    longDesc: 'Add UTM parameters (source, medium, campaign, term, content) to any link so Google Analytics and other tools show which campaign, email or post brought each visitor - with consistent lowercase values and no broken URLs.',
    type: 'TEXT',
    processorConfig: {
      module: 'seo',
      noTextInput: true,
      runLabel: 'Build link',
      textFirst: true,
      options: [
        field('url', 'Website address', 'text', { default: 'https://example.com/pricing' }),
        field('source', 'Campaign source (utm_source) - where: newsletter, facebook, google', 'text', { default: 'newsletter' }),
        field('medium', 'Campaign medium (utm_medium) - how: email, social, cpc', 'text', { default: 'email' }),
        field('campaign', 'Campaign name (utm_campaign)', 'text', { default: 'spring_sale' }),
        field('term', 'Campaign term (utm_term) - paid keywords, optional', 'text'),
        field('content', 'Campaign content (utm_content) - which link or ad, optional', 'text'),
        field('id', 'Campaign ID (utm_id), optional', 'text'),
        checkbox('lowercase', 'Make values lowercase (recommended)', true),
        select('spaces', 'Spaces in values', [['underscore', 'Replace with _'], ['dash', 'Replace with -'], ['encode', 'Keep (encoded as %20)']]),
      ],
    },
    guide: {
      howItWorks: [
        'Your values are added to the link as utm_source, utm_medium, utm_campaign and so on. Existing query parameters and #anchors are kept.',
        'Values are made lowercase and spaces replaced by default, because analytics tools treat "Email" and "email" as different sources.',
        'When someone clicks the link, analytics tools read these parameters and credit the visit to your campaign.',
      ],
      requirements: ['The page address and at least a source. Medium and campaign are strongly recommended.'],
      tips: [
        'Use Google\'s standard mediums - email, social, cpc, display, referral, affiliate - so traffic lands in the right default channel.',
        'Agree on a naming scheme with your team and keep it consistent.',
        'Never use UTM links for internal links on your own site: they start a new session and overwrite the real source.',
        'Long UTM links can be shortened, or turned into a QR code for print with the QR Code Generator.',
      ],
      limitations: ['The tool builds links; it does not track clicks itself - your analytics tool does that.'],
      privacy: GEN_PRIVACY,
      examples: [
        { label: 'Newsletter link', input: { url: 'https://example.com/pricing', source: 'newsletter', medium: 'email', campaign: 'spring_sale', content: 'header_button' } },
        { label: 'Facebook post', input: { url: 'example.com/blog/launch', source: 'facebook', medium: 'social', campaign: 'Product Launch 2025' } },
        { label: 'Google Ads keyword', input: { url: 'https://example.com', source: 'google', medium: 'cpc', campaign: 'brand', term: 'running shoes' } },
      ],
    },
    faqs: [
      { q: 'What are UTM parameters?', a: 'Tags added to a link (like ?utm_source=newsletter&utm_medium=email) that tell analytics tools where a visitor came from. They are named after Urchin, the analytics company Google bought.' },
      { q: 'Which UTM parameters are required?', a: 'Google Analytics needs utm_source; utm_medium and utm_campaign are strongly recommended. utm_term and utm_content are optional, for keywords and to tell apart different links in the same campaign.' },
      { q: 'Do UTM parameters affect SEO?', a: 'Not if used correctly on external campaign links. Avoid them on internal links and make sure your pages have a canonical URL, so search engines index the clean address.' },
    ],
  },
  {
    name: 'FAQ Schema Generator',
    slug: 'faq-schema-generator',
    shortDesc: 'Create FAQPage structured data (JSON-LD) and FAQ HTML',
    longDesc: 'Write your questions and answers and get FAQPage structured data (JSON-LD) ready to paste into your page, plus optional accessible FAQ HTML using details and summary - so search engines and AI assistants understand your FAQ.',
    type: 'TEXT',
    processorConfig: {
      module: 'seo',
      placeholder: 'Q: How long does delivery take?\nA: Orders arrive in 2-4 working days.\n\nQ: Can I return an item?\nA: Yes, within 30 days of delivery.',
      inputLabel: 'Questions and answers ("Q:" and "A:")',
      downloadExtension: 'html',
      previewHtml: true,
      options: [select('output', 'Output', [['jsonld', 'JSON-LD structured data'], ['html', 'FAQ HTML'], ['both', 'Both']])],
    },
    guide: {
      howItWorks: [
        'Questions and answers are read from lines starting with "Q:" and "A:" (or question and answer paragraphs separated by blank lines).',
        'They are turned into schema.org FAQPage markup in JSON-LD, the format Google recommends, inside a <script type="application/ld+json"> tag.',
        'The optional HTML uses <details> and <summary>, which give you an accessible, collapsible FAQ with no JavaScript - shown in the preview.',
      ],
      requirements: ['Your questions and answers, as they appear on the page.'],
      tips: [
        'The structured data must match questions and answers that are visible on the page.',
        'Since 2023, Google shows FAQ rich results mainly for well-known government and health websites; the markup still helps search engines and AI tools understand your content.',
        'Check the result with Google\'s Rich Results Test or the Schema Markup Validator.',
      ],
      limitations: ['Rich results in search are never guaranteed - Google decides when to show them.'],
      privacy: GEN_PRIVACY,
      examples: [
        { label: 'Shop FAQ', input: { text: 'Q: How long does delivery take?\nA: Orders arrive in 2-4 working days.\n\nQ: Can I return an item?\nA: Yes, within 30 days of delivery.\n\nQ: Do you ship abroad?\nA: We ship to the UK, EU and USA.' } },
        { label: 'HTML + JSON-LD', input: { text: 'Q: Is there a free trial?\nA: Yes, 14 days with no card needed.\n\nQ: Can I cancel anytime?\nA: Yes, from your account settings.', output: 'both' } },
      ],
    },
    faqs: [
      { q: 'What is FAQ schema?', a: 'Structured data (schema.org FAQPage) that labels the questions and answers on a page, so search engines can understand and sometimes display them directly in results.' },
      { q: 'Where do I put the JSON-LD code?', a: 'Anywhere in the page HTML - usually in the <head> or just before </body>. Most CMSs (WordPress, Shopify, Webflow) have a field or plugin for custom code.' },
      { q: 'Will my FAQ show in Google results?', a: 'Possibly not: since August 2023 Google shows FAQ rich results mostly for authoritative government and health sites. The markup is still valid and useful for other search engines and AI assistants.' },
    ],
  },
  {
    name: 'YouTube Embed Code Generator',
    slug: 'youtube-embed-code-generator',
    shortDesc: 'Create YouTube embed code with start time, autoplay, loop and privacy mode',
    longDesc: 'Paste a YouTube link to get embed code for your website: responsive 16:9 or fixed size, privacy-enhanced mode, start and end times, autoplay (muted), loop, captions, hidden controls and lazy loading. Works with videos, Shorts and playlists.',
    type: 'TEXT',
    processorConfig: {
      module: 'seo',
      noTextInput: true,
      runLabel: 'Generate embed code',
      textFirst: true,
      downloadExtension: 'html',
      options: [
        field('url', 'YouTube link (video, Shorts or playlist)', 'text', { default: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }),
        checkbox('responsive', 'Responsive (fills the width, 16:9)', true),
        when(field('width', 'Width (px)', 'number', { min: 100, max: 3840, default: 560 }), 'responsive', false),
        when(field('height', 'Height (px)', 'number', { min: 100, max: 2160, default: 315 }), 'responsive', false),
        field('start', 'Start at (e.g. 1:30)', 'text'),
        field('end', 'End at (optional)', 'text'),
        checkbox('privacy', 'Privacy-enhanced mode (youtube-nocookie.com)', true),
        checkbox('autoplay', 'Autoplay (starts muted)'),
        checkbox('mute', 'Start muted'),
        checkbox('loop', 'Loop'),
        checkbox('controls', 'Show player controls', true),
        checkbox('captions', 'Show captions by default'),
        checkbox('lazy', 'Lazy-load (faster pages)', true),
      ],
    },
    guide: {
      howItWorks: [
        'The video ID (and playlist ID, if any) is read from any YouTube link - watch, youtu.be, Shorts, embed or live - and a start time in the link (t=90 or t=1m30s) is kept.',
        'Your choices become standard YouTube player parameters (start, end, autoplay, mute, loop, controls, cc_load_policy) on an embed URL.',
        'Privacy-enhanced mode uses youtube-nocookie.com, which does not store cookies for visitors until they play the video.',
        'The responsive option wraps the player so it keeps a 16:9 shape at any screen width.',
      ],
      requirements: ['A link to a public or unlisted YouTube video or playlist that allows embedding.'],
      tips: [
        'Browsers block autoplay with sound, so autoplay also mutes the video.',
        'Looping a single video needs a playlist parameter with the same video - the tool adds it for you.',
        'Lazy loading delays loading the player until it scrolls into view, which speeds up your page.',
      ],
      limitations: ['Some owners disable embedding; those videos show an error on other sites.', 'YouTube may still show related videos from the same channel at the end.'],
      privacy: GEN_PRIVACY,
      examples: [
        { label: 'Responsive video', input: { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } },
        { label: 'Start at 1:30, no controls', input: { url: 'https://youtu.be/dQw4w9WgXcQ', start: '1:30', controls: false } },
        { label: 'Autoplay loop (background)', input: { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', autoplay: true, loop: true, controls: false } },
        { label: 'Fixed 640×360', input: { url: 'https://www.youtube.com/shorts/dQw4w9WgXcQ', responsive: false, width: 640, height: 360 } },
      ],
    },
    faqs: [
      { q: 'How do I embed a YouTube video at a specific time?', a: 'Enter the start time (like 1:30 or 90) in "Start at", or paste a link that already has ?t=90. The embed code includes start=90.' },
      { q: 'Why does autoplay not work?', a: 'Browsers only allow autoplay when a video is muted, so the tool mutes autoplaying videos. Some browsers and data-saver modes block autoplay entirely.' },
      { q: 'What is privacy-enhanced mode?', a: 'Embedding from youtube-nocookie.com, which avoids setting tracking cookies for visitors until they play the video. It helps with privacy regulations like GDPR.' },
    ],
  },
];

// ---------- Fun & Utilities ----------

export const funTools: CatalogTool[] = [
  {
    name: 'Screen Resolution',
    slug: 'screen-resolution',
    shortDesc: 'What is my screen resolution? Screen, viewport and pixel ratio',
    longDesc: 'See your screen resolution instantly, plus the physical pixel resolution, browser window (viewport) size, device pixel ratio, colour depth, orientation and aspect ratio - updated live as you resize the window.',
    type: 'FUN',
    processorConfig: { widget: 'screen-resolution' },
    guide: {
      howItWorks: [
        'Your browser reports the screen size in CSS pixels, the size websites design for.',
        'The device pixel ratio says how many physical pixels make up one CSS pixel: 2 on most phones and Retina screens, so the physical resolution is twice as large in each direction.',
        'The viewport is the part of the browser window that shows the page; it updates as you resize the window or rotate your device.',
      ],
      requirements: ['Nothing - the details appear as soon as the page opens.'],
      tips: [
        'Web designers should test layouts at common viewport widths: 360-430 px (phones), 768-1024 px (tablets) and 1280-1920 px (laptops and desktops).',
        'Windows display scaling (125%, 150%) makes the screen size smaller than the monitor\'s native resolution.',
        'Use the copy button to send your details to a support team or developer.',
      ],
      limitations: ['Browsers can only see the screen the window is on; with several monitors, move the window to check each one.'],
      privacy: 'The details are read by your browser and shown only to you - nothing is sent anywhere.',
    },
    faqs: [
      { q: 'What is my screen resolution?', a: 'The large number at the top of this page. It is shown in CSS pixels; the physical resolution (screen × pixel ratio) is shown below it for high-density screens.' },
      { q: 'Why is my resolution lower than my monitor\'s?', a: 'Display scaling. At 150% scaling, a 2560×1440 monitor reports 1707×960 to websites, so text and buttons stay a comfortable size. The physical resolution line shows the full number.' },
      { q: 'What is the difference between screen size and viewport?', a: 'The screen is the whole display; the viewport is the area inside the browser window where the page is drawn, which is smaller because of toolbars and window size.' },
    ],
  },
  {
    name: 'Test Credit Card Numbers',
    slug: 'test-credit-card-generator',
    shortDesc: 'Payment gateway test card numbers and Luhn-valid dummy numbers',
    longDesc: 'Get official sandbox test card numbers for payment testing, or generate random Luhn-valid card numbers (Visa, Mastercard, Amex, RuPay and more) with expiry and CVV for testing form validation. For developers and testers - these are not real cards.',
    type: 'FUN',
    processorConfig: {
      module: 'fun',
      noTextInput: true,
      runLabel: 'Show numbers',
      options: [
        select('mode', 'I need', [['gateway', 'Official payment-gateway test cards'], ['random', 'Random Luhn-valid numbers (form testing)']]),
        when(select('brand', 'Card network', [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['discover', 'Discover'], ['jcb', 'JCB'], ['diners', 'Diners Club'], ['unionpay', 'UnionPay'], ['rupay', 'RuPay']]), 'mode', 'random'),
        when(field('count', 'How many', 'number', { min: 1, max: 100, default: 5 }), 'mode', 'random'),
        when(select('format', 'Format', [['table', 'Number, expiry, CVV'], ['plain', 'Numbers only'], ['json', 'JSON'], ['csv', 'CSV']]), 'mode', 'random'),
      ],
    },
    guide: {
      howItWorks: [
        'Gateway mode lists test numbers published by payment providers for their sandbox (test) environments - such as Stripe\'s 4242 4242 4242 4242 - including cards that simulate declines and 3D Secure.',
        'Random mode starts each number with a real network prefix (4 for Visa, 51-55 for Mastercard...), fills it with random digits and adds a final check digit computed with the Luhn algorithm, so it passes format validation.',
        'A random future expiry date and a 3-digit (4 for Amex) CVV are added.',
      ],
      requirements: ['Nothing - choose what you need.'],
      tips: [
        'To test real payment flows, always use your provider\'s documented test cards in test mode - random numbers will be declined.',
        'Random numbers are ideal for testing input masks, Luhn validation and card-type detection in forms.',
        'Check numbers with the Credit Card Validator.',
      ],
      limitations: ['Random numbers are not linked to any account and cannot be charged. Using card numbers you do not own to make purchases is fraud.'],
      privacy: GEN_PRIVACY,
      examples: [
        { label: 'Gateway test cards', input: { mode: 'gateway' } },
        { label: '5 random Visa', input: { mode: 'random', brand: 'visa', count: 5 } },
        { label: 'Amex as JSON', input: { mode: 'random', brand: 'amex', count: 3, format: 'json' } },
      ],
    },
    faqs: [
      { q: 'What card number can I use for testing?', a: 'Use your payment provider\'s test numbers in test mode. For Stripe, 4242 4242 4242 4242 with any future expiry and any CVC succeeds; other numbers simulate declines and authentication.' },
      { q: 'Are generated card numbers real?', a: 'No. They follow the format rules and pass the Luhn checksum, but they do not belong to any account and cannot be used to pay.' },
      { q: 'What is the Luhn algorithm?', a: 'A simple checksum used on card numbers to catch typing mistakes. The last digit is calculated from the others, so changing any single digit makes the number invalid.' },
    ],
  },
];

// ---------- Text tools (Developer Security category) ----------

const LIST_SEPARATORS: [string, string][] = [
  ['newline', 'New line'],
  ['comma', 'Comma'],
  ['space', 'Space'],
  ['tab', 'Tab'],
  ['semicolon', 'Semicolon'],
  ['pipe', 'Pipe |'],
  ['custom', 'Something else...'],
];

export const textTools: CatalogTool[] = [
  {
    name: 'Text Sorter',
    slug: 'text-sorter',
    shortDesc: 'Sort lines alphabetically, numerically, by length or randomly',
    longDesc: 'Sort a list of lines A-Z or Z-A, in natural order (item2 before item10), by the numbers they contain, by length, randomly or in reverse - optionally by one column of CSV data, ignoring "the" and "a", and removing duplicates.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      placeholder: 'banana\nApple\ncherry\napple\nitem10\nitem2',
      options: [
        select(
          'order',
          'Sort',
          [
            ['natural', 'A → Z, natural (item2 before item10)'],
            ['az', 'A → Z, strict character order'],
            ['za', 'Z → A'],
            ['numeric', 'By number, smallest first'],
            ['numeric-desc', 'By number, largest first'],
            ['length', 'By length, shortest first'],
            ['length-desc', 'By length, longest first'],
            ['random', 'Randomly (shuffle)'],
            ['reverse', 'Reverse the current order'],
          ],
          'natural'
        ),
        field('column', 'Sort by column (0 = whole line)', 'number', { min: 0, max: 100, default: 0 }),
        select('delimiter', 'Column separator', [['comma', 'Comma'], ['tab', 'Tab'], ['space', 'Space'], ['semicolon', 'Semicolon'], ['pipe', 'Pipe']]),
        checkbox('caseSensitive', 'Case-sensitive (uppercase first)'),
        checkbox('ignoreArticles', 'Ignore "The", "A" and "An" at the start'),
        checkbox('unique', 'Remove duplicate lines'),
        checkbox('removeEmpty', 'Remove empty lines', true),
        checkbox('trim', 'Trim spaces from each line', true),
      ],
    },
    guide: {
      howItWorks: [
        'Each line is one item. Natural order compares numbers inside text by value, so "item2" comes before "item10"; strict order compares character codes, as many code editors do.',
        'Number sorting finds the first number in each line (ignoring currency symbols and thousands commas), so "$1,200 laptop" sorts as 1200. Lines without numbers go last.',
        'With a column number, only that column of comma-, tab- or otherwise separated lines is compared - handy for CSV data.',
        'Shuffle uses a cryptographically secure random generator, so every order is equally likely.',
      ],
      requirements: ['A list with one item per line.'],
      tips: ['Sort a book or film list with "Ignore The, A, An" so "The Matrix" files under M.', 'Paste a spreadsheet column, sort it and paste it back.', 'Turn on "Remove duplicate lines" to sort and de-duplicate in one step.'],
      limitations: ['Sorting follows English alphabet rules; some languages order accented letters differently.'],
      privacy: TEXT_PRIVACY,
      examples: [
        { label: 'Natural A-Z', input: { text: 'item10\nitem2\nItem1\nbanana\nApple' } },
        { label: 'By price, highest first', input: { text: '$30 mouse\n$1,200 laptop\n$450 phone\n$89 keyboard', order: 'numeric-desc' } },
        { label: 'CSV by 2nd column', input: { text: 'Bob,30\nAda,36\nCy,25', order: 'numeric', column: 2 } },
        { label: 'Shuffle a list', input: { text: 'Alice\nBob\nCarol\nDave\nEve', order: 'random' } },
      ],
    },
    faqs: [
      { q: 'How do I sort lines alphabetically?', a: 'Paste your list, keep "A → Z, natural" selected and click Run. The sorted list appears on the right, ready to copy.' },
      { q: 'What is natural sort?', a: 'A sort that treats numbers inside text as numbers: file2, file10, file100 rather than the computer order file10, file100, file2.' },
      { q: 'Can I sort by a column?', a: 'Yes. Enter the column number (1 for the first) and choose the separator. Only that column is compared, but whole lines are kept together.' },
    ],
  },
  {
    name: 'Random Word Generator',
    slug: 'random-word-generator',
    shortDesc: 'Generate random English words for games, writing and passwords',
    longDesc: 'Generate random common English words - filtered by length, first letters or letters they contain - for word games, Pictionary and charades, writing prompts, brainstorming, test data or memorable passphrases.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      noTextInput: true,
      runLabel: 'Generate words',
      options: [
        field('count', 'How many words', 'number', { min: 1, max: 500, default: 10 }),
        field('minLength', 'Shortest word (letters)', 'number', { min: 1, max: 20, default: 3 }),
        field('maxLength', 'Longest word (letters)', 'number', { min: 1, max: 20, default: 9 }),
        field('startsWith', 'Starts with (optional)', 'text'),
        field('contains', 'Contains (optional)', 'text'),
        select('separator', 'Show as', [['newline', 'One per line'], ['comma', 'Comma separated'], ['space', 'Space separated']]),
        checkbox('unique', 'No repeats', true),
        checkbox('capitalize', 'Capitalise each word'),
      ],
    },
    guide: {
      howItWorks: [
        'Words are drawn from a list of about 1,500 short, common English words that are easy to read and spell.',
        'Your filters (length, starting letters, letters it contains) narrow the list, then words are picked with a cryptographically secure random generator.',
        'With "No repeats", each word appears at most once.',
      ],
      requirements: ['Nothing - set the filters you want and generate.'],
      tips: [
        'Writing prompt: generate 3 words and write a short story that uses them all.',
        'Party games: generate 20 nouns for Pictionary or charades.',
        'Passphrases: 4-5 random words are much easier to remember than a random password - see the Password Generator for secure passphrases.',
      ],
      limitations: ['The list contains everyday words only - no rare words, names or offensive words.'],
      privacy: 'Words are picked in your browser.',
      examples: [
        { label: '10 random words', input: { count: 10 } },
        { label: '5-letter words', input: { count: 15, minLength: 5, maxLength: 5 } },
        { label: 'Words starting with "st"', input: { count: 10, startsWith: 'st' } },
        { label: 'Writing prompt (3 words)', input: { count: 3, separator: 'comma', capitalize: true } },
      ],
    },
    faqs: [
      { q: 'What can I use random words for?', a: 'Word games and Pictionary, creative writing prompts, naming and brainstorming, teaching vocabulary, test data, and memorable passphrases.' },
      { q: 'Are the words truly random?', a: 'Yes - they are chosen with your browser\'s cryptographically secure random number generator, so every matching word is equally likely.' },
    ],
  },
  {
    name: 'Text to Hashtags',
    slug: 'text-to-hashtags',
    shortDesc: 'Turn keywords, phrases or a caption into hashtags',
    longDesc: 'Convert words, phrases or a whole caption into clean hashtags for Instagram, TikTok, X and LinkedIn: #PascalCase or #lowercase, common filler words removed, duplicates dropped and a limit you choose.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      compactInput: true,
      placeholder: 'Sunset hike in the Lake District with friends',
      options: [
        select('mode', 'Make hashtags from', [['words', 'Each word'], ['lines', 'Each line or comma-separated phrase']]),
        select('style', 'Style', [['pascal', '#PascalCase (most readable)'], ['camel', '#camelCase'], ['lower', '#lowercase']]),
        when(checkbox('removeStopwords', 'Skip filler words (the, and, with...)', true), 'mode', 'words'),
        field('max', 'Maximum hashtags', 'number', { min: 1, max: 100, default: 30 }),
        select('separator', 'Separate with', [['space', 'Spaces'], ['newline', 'New lines'], ['comma', 'Commas']]),
      ],
    },
    guide: {
      howItWorks: [
        'Your text is split into words (or into phrases, one per line or between commas).',
        'Punctuation is removed and multi-word phrases are joined: "summer sale" becomes #SummerSale. Letters with accents and other alphabets are kept.',
        'Filler words such as "the" and "with" are skipped, duplicates are dropped and hashtags that would be only numbers are left out.',
      ],
      requirements: ['Words, phrases or a caption.'],
      tips: [
        'Capitalising each word (#PascalCase) makes hashtags readable and helps screen readers say them correctly.',
        'Mix a few broad hashtags with specific ones; 3-5 relevant hashtags usually work better than 30 generic ones.',
        'Instagram allows up to 30 hashtags per post; X and LinkedIn posts work best with one to three.',
      ],
      privacy: TEXT_PRIVACY,
      examples: [
        { label: 'From a caption', input: { text: 'Sunset hike in the Lake District with friends' } },
        { label: 'From phrases', input: { text: 'digital marketing\nsocial media tips\ncontent strategy', mode: 'lines' } },
        { label: 'Lowercase, one per line', input: { text: 'coffee, latte art, morning routine', mode: 'lines', style: 'lower', separator: 'newline' } },
      ],
    },
    faqs: [
      { q: 'Should hashtags use capital letters?', a: 'Hashtags are not case-sensitive, but capitalising each word (#ThrowbackThursday) makes them easier to read and lets screen readers pronounce them properly.' },
      { q: 'How many hashtags should I use?', a: 'Instagram allows 30, but a handful of relevant ones usually performs better. On X and LinkedIn, one to three is plenty.' },
      { q: 'Can hashtags contain spaces or symbols?', a: 'No - a hashtag ends at the first space or punctuation mark, which is why phrases are joined into one word.' },
    ],
  },
  {
    name: 'Comma Separator',
    slug: 'comma-separator',
    shortDesc: 'Turn a column or list into comma-separated values (and back)',
    longDesc: 'Convert a list with one item per line - such as a column copied from Excel - into a comma-separated list, with optional quotes for SQL IN (...) lists, duplicates removed and sorting. Or split comma-separated text back into lines.',
    type: 'TEXT',
    processorConfig: {
      module: 'text',
      placeholder: 'apple\nbanana\ncherry\napple',
      options: [
        select('splitBy', 'Items are separated by', LIST_SEPARATORS, 'newline'),
        when(field('splitCustom', 'Split on', 'text', { placeholder: 'e.g. ;' }), 'splitBy', 'custom'),
        select('joinWith', 'Join them with', [['comma', 'Comma (a,b,c)'], ['custom', 'Comma and space, or something else...'], ['newline', 'New lines (one per line)'], ['semicolon', 'Semicolon'], ['tab', 'Tab']], 'comma'),
        when(field('joinCustom', 'Join with', 'text', { default: ', ' }), 'joinWith', 'custom'),
        select('wrap', 'Wrap each item in', [['none', 'Nothing'], ['single', "Single quotes 'a' (SQL)"], ['double', 'Double quotes "a"']]),
        select('sortItems', 'Sort', [['none', 'Keep original order'], ['asc', 'A → Z'], ['desc', 'Z → A']]),
        checkbox('unique', 'Remove duplicates'),
        checkbox('removeEmpty', 'Remove empty items', true),
        checkbox('trimItems', 'Trim spaces', true),
      ],
    },
    guide: {
      howItWorks: [
        'Your list is split into items (by new lines unless you choose otherwise), and each item is trimmed.',
        'Empty items and, if you like, duplicates are removed and the items can be sorted.',
        'Items are joined with commas - optionally wrapped in quotes, with quotes inside items doubled as SQL and CSV expect.',
      ],
      requirements: ['A list - one item per line, or separated by something else you choose.'],
      tips: [
        'SQL: choose single quotes to get \'a\',\'b\',\'c\' ready for WHERE id IN (...).',
        'To go the other way, set "Items are separated by" to Comma and "Join them with" to New lines.',
        'For prefixes, suffixes and more separators, use the full Text Separator tool.',
      ],
      privacy: TEXT_PRIVACY,
      examples: [
        { label: 'Column to commas', input: { text: 'apple\nbanana\ncherry\napple' } },
        { label: "SQL IN list ('a','b')", input: { text: '1001\n1002\n1003\n1002', wrap: 'single', unique: true } },
        { label: 'Comma and space', input: { text: 'red\ngreen\nblue', joinWith: 'custom', joinCustom: ', ' } },
        { label: 'Commas back to lines', input: { text: 'red, green, blue, yellow', splitBy: 'comma', joinWith: 'newline' } },
      ],
    },
    faqs: [
      { q: 'How do I convert a column to a comma-separated list?', a: 'Copy the column from Excel or Google Sheets, paste it here and click Run. Each cell becomes one item, joined with commas.' },
      { q: 'How do I add quotes around each item?', a: 'Choose single or double quotes under "Wrap each item in". Single quotes are what SQL needs for text values.' },
    ],
  },
];

export const disclaimerTool: CatalogTool = {
  name: 'Disclaimer Generator',
  slug: 'disclaimer-generator',
  shortDesc: 'Create a website disclaimer: general, medical, financial, affiliate and more',
  longDesc: 'Generate a disclaimer for your website or blog: a general "information only" disclaimer plus optional sections for medical, financial, legal or fitness content, affiliate links, sponsored posts, testimonials, personal views and AI-assisted writing. Download as Markdown, HTML or text.',
  type: 'TEXT',
  processorConfig: {
    module: 'seo',
    noTextInput: true,
    downloadExtension: 'md',
    previewHtml: true,
    previewHeight: 600,
    options: [
      field('company', 'Company or owner name', 'text', { placeholder: 'Acme Ltd' }),
      field('website', 'Website name or URL', 'text', { placeholder: 'acme.com' }),
      field('email', 'Contact email', 'text', { placeholder: 'hello@acme.com' }),
      select('format', 'Output format', [['markdown', 'Markdown (.md)'], ['html', 'HTML (paste into a web page)'], ['text', 'Plain text']]),
      select('kind', 'Your content is about', [['general', 'General topics'], ['medical', 'Health or medicine'], ['financial', 'Money, investing or tax'], ['legal', 'Law'], ['fitness', 'Fitness or nutrition']]),
      checkbox('affiliate', 'I use affiliate links'),
      checkbox('sponsored', 'I publish sponsored posts'),
      checkbox('testimonials', 'I show testimonials or results'),
      checkbox('views', 'Posts are personal opinions'),
      checkbox('ai', 'Some content is written with AI help'),
    ],
  },
  guide: {
    howItWorks: [
      'You tell the tool who runs the site, how to contact you and what kind of content you publish.',
      'It assembles numbered sections in plain English: a general "information only" disclaimer, a professional-advice section for medical, financial, legal or fitness topics, and the optional sections you tick.',
      'You get a formatted preview plus Markdown, HTML or plain text to put on a Disclaimer page.',
    ],
    requirements: ['Your name or company, website and a contact email.'],
    tips: [
      'Link the disclaimer in your footer, and add a short note near affiliate links themselves - regulators such as the US FTC and UK ASA expect the disclosure to be clear and close to the link.',
      'Health and finance sites should still say "this is not advice" in the articles, not only on the disclaimer page.',
      'Update the "last updated" date whenever you change the text.',
    ],
    limitations: ['This is a template, not legal advice. It cannot remove liability that the law does not allow you to exclude - have it reviewed for your country and situation.'],
    privacy: 'Everything is generated in your browser. The details you enter are not sent to our server or stored.',
    examples: [
      { label: 'Finance blog with affiliates', input: { company: 'Penny Wise Media', website: 'pennywise.blog', email: 'hello@pennywise.blog', kind: 'financial', affiliate: true, views: true } },
      { label: 'Health site', input: { company: 'Wellness Notes', website: 'wellnessnotes.com', email: 'editor@wellnessnotes.com', kind: 'medical', ai: true } },
      { label: 'General blog, HTML', input: { company: 'Jane Doe', website: 'janedoe.com', email: 'jane@janedoe.com', sponsored: true, format: 'html' } },
    ],
  },
  faqs: [
    { q: 'Do I need a disclaimer on my website?', a: 'It is not always legally required, but it is strongly recommended if you give information people might act on (health, money, law), earn from affiliate links or sponsorships, or share personal opinions.' },
    { q: 'What should an affiliate disclaimer say?', a: 'That you may earn a commission when readers buy through your links, at no extra cost to them. Show it clearly near the links, not only on a separate page.' },
    { q: 'Does a disclaimer protect me from lawsuits?', a: 'It helps set expectations, but it cannot protect you from everything - for example negligence or consumer rights that cannot be waived. Ask a lawyer for advice on your situation.' },
  ],
};

// ---------- Image Tools: more formats ----------

const IMAGE_PRIVACY = 'Your image never leaves your device - it is converted by your browser and nothing is uploaded.';
const SAMPLE = { photo: '/samples/sample-photo.jpg', logo: '/samples/sample-logo.png', icon: '/samples/sample-icon.png', favicon: '/samples/sample-favicon.ico' };

const BATCH_FAQ = { q: 'Can I process several images at once?', a: 'Yes. Select or drop up to 20 images together. The same settings are applied to each one, and you can download them one by one or all together as a ZIP file.' };

const FORMAT_INFO: Record<'gif' | 'bmp' | 'ico', { name: string; fact: string }> = {
  gif: { name: 'GIF', fact: 'GIF is a lossless format limited to 256 colours, with simple on/off transparency. It is ideal for simple graphics and supported everywhere, but photos lose colour detail.' },
  bmp: { name: 'BMP', fact: 'BMP (Windows bitmap) stores every pixel uncompressed, so files are large but readable by almost any program, including old software and embedded devices.' },
  ico: { name: 'ICO', fact: 'ICO is the Windows icon format, used for favicons. One .ico file can hold several sizes (16×16 for browser tabs, 32×32 and 48×48 for shortcuts, 256×256 for high-DPI desktops).' },
};

const formatOptions = (to: 'gif' | 'bmp' | 'ico') =>
  to === 'gif'
    ? [select('gifColors', 'Colours', [['256', '256 (best quality)'], ['128', '128'], ['64', '64'], ['32', '32'], ['16', '16 (smallest file)']])]
    : to === 'bmp'
      ? [checkbox('keepAlpha', 'Keep transparency (32-bit BMP)'), when(field('background', 'Background for transparent areas', 'color', { default: '#ffffff' }), 'keepAlpha', false)]
      : [select('icoSizes', 'Icon sizes', [['favicon', 'Favicon: 16, 32, 48 px'], ['app', 'Full set: 16 to 256 px'], ['single', 'One size (up to 256 px)']])];

function formatTool(from: 'png' | 'jpg', to: 'gif' | 'bmp' | 'ico'): CatalogTool {
  const a = from.toUpperCase();
  const b = FORMAT_INFO[to].name;
  const fromMime = from === 'png' ? 'image/png' : 'image/jpeg';
  return {
    name: `${a} to ${b}`,
    slug: `${from}-to-${to}`,
    shortDesc: to === 'ico' ? `Convert ${a} images to ICO icons and favicons` : `Convert ${a} images to ${b}`,
    longDesc:
      to === 'ico'
        ? `Turn a ${a} image into a multi-size .ico file for a website favicon or Windows icon - 16, 32 and 48 px, or the full set up to 256 px - right in your browser.`
        : `Convert ${a} images to ${b} in your browser - nothing is uploaded. ${FORMAT_INFO[to].fact}`,
    type: 'IMAGE',
    processorConfig: {
      module: 'image',
      runLabel: `Convert to ${b}`,
      batch: true,
      accept: `${fromMime},image/*`,
      acceptLabel: `${a} image`,
      downloadSuffix: to === 'ico' ? 'icon' : 'converted',
      defaults: { format: to, expected: fromMime },
      options: formatOptions(to),
    },
    guide: {
      howItWorks: [
        `Your ${a} file is decoded by the browser into raw pixels.`,
        to === 'gif'
          ? 'The colours are reduced to a palette of at most 256 (using a fast quantiser), each pixel is mapped to its nearest palette colour, and the result is compressed with LZW, as the GIF standard requires.'
          : to === 'bmp'
            ? 'The pixels are written row by row into a Windows bitmap - 24-bit by default, or 32-bit with an alpha channel when you keep transparency.'
            : 'The image is resized to each icon size (centred in a square with transparent space if needed), each size is saved as PNG, and all of them are packed into one .ico file.',
        'Nothing is uploaded: the new file is created on your device and downloaded directly.',
      ],
      requirements: [`A ${a} image (other image types are accepted too). Up to 25 MB.`, ...(to === 'ico' ? ['For sharp icons, a square image of at least 256×256 px.'] : [])],
      tips: [
        FORMAT_INFO[to].fact,
        to === 'ico'
          ? 'Add the favicon with <link rel="icon" href="/favicon.ico" sizes="any"> - and modern sites usually add an SVG or PNG icon and an apple-touch-icon too.'
          : to === 'gif'
            ? 'Fewer colours means a smaller file; logos and simple graphics often look identical with 32 or 64 colours.'
            : 'If you need a smaller file that every program can open, PNG is usually a better choice than BMP.',
      ],
      limitations: [
        ...(to === 'gif' ? ['Partial transparency (soft edges) becomes either fully transparent or fully opaque.', 'Creates a still image, not an animation.'] : []),
        ...(to === 'bmp' ? ['Some older programs ignore the transparency in 32-bit BMPs.'] : []),
        'Metadata such as EXIF and GPS location is not copied.',
      ],
      privacy: IMAGE_PRIVACY,
      examples: [{ label: `Sample ${a}`, input: { sampleImage: from === 'png' ? (to === 'ico' ? SAMPLE.icon : SAMPLE.logo) : SAMPLE.photo } }],
    },
    faqs: [
      BATCH_FAQ,
      {
        q: `How do I convert ${a} to ${b}?`,
        a: `Choose your ${a} file (or drag it in), ${to === 'ico' ? 'pick the icon sizes' : 'adjust the options if you like'} and click "Convert to ${b}". The ${b} file downloads straight from your browser.`,
      },
      to === 'ico'
        ? { q: 'What size should a favicon be?', a: 'Include 16×16 and 32×32 for browser tabs and 48×48 for Windows shortcuts - the Favicon option creates all three in one file.' }
        : to === 'gif'
          ? { q: 'Why does my photo look worse as a GIF?', a: 'GIF can only use 256 colours, so smooth gradients in photos show visible steps (banding). Use JPG or WebP for photos.' }
          : { q: 'Why is the BMP file so big?', a: 'BMP stores every pixel without compression - a 1920×1080 image is about 6 MB. That is expected.' },
      { q: 'Is my image uploaded?', a: 'No. The conversion runs entirely in your browser.' },
    ],
  };
}

export const imageTools: CatalogTool[] = [
  {
    name: 'Image Converter',
    slug: 'image-converter',
    shortDesc: 'Convert images between PNG, JPG, WebP, GIF, BMP and ICO',
    longDesc: 'Convert any image - PNG, JPG, WebP, GIF, BMP, ICO, SVG or AVIF - to PNG, JPG, WebP, GIF, BMP or ICO, with quality, background and icon-size options. Everything happens in your browser.',
    type: 'IMAGE',
    featured: true,
    processorConfig: {
      module: 'image',
      batch: true,
      runLabel: 'Convert',
      acceptLabel: 'PNG, JPG, WebP, GIF, BMP, ICO, SVG, AVIF',
      downloadSuffix: 'converted',
      options: [
        select('format', 'Convert to', [['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP'], ['gif', 'GIF'], ['bmp', 'BMP'], ['ico', 'ICO (icon / favicon)']]),
        when({ key: 'quality', type: 'range', label: 'Quality', min: 0.1, max: 1, step: 0.05, unit: '%', default: 0.9 }, 'format', 'jpeg', 'webp'),
        when(field('background', 'Background for transparent areas', 'color', { default: '#ffffff' }), 'format', 'jpeg', 'bmp'),
        when(checkbox('keepAlpha', 'Keep transparency (32-bit BMP)'), 'format', 'bmp'),
        when(select('gifColors', 'Colours', [['256', '256 (best quality)'], ['128', '128'], ['64', '64'], ['32', '32'], ['16', '16 (smallest file)']]), 'format', 'gif'),
        when(select('icoSizes', 'Icon sizes', [['favicon', 'Favicon: 16, 32, 48 px'], ['app', 'Full set: 16 to 256 px'], ['single', 'One size (up to 256 px)']]), 'format', 'ico'),
      ],
    },
    guide: {
      howItWorks: [
        'The browser decodes your image into pixels (ICO files are read with a built-in decoder, using their largest size).',
        'PNG, JPG and WebP are saved by the browser itself. GIF, BMP and ICO - which browsers cannot save - are written by encoders built into this tool.',
        'Formats without transparency (JPG, and 24-bit BMP) get a background colour you choose; GIF keeps fully transparent pixels.',
      ],
      requirements: ['An image up to 25 MB.'],
      tips: [
        'Photos: JPG or WebP. Logos, screenshots and graphics: PNG. Simple animations and very old systems: GIF. Favicons: ICO.',
        'WebP files are usually 25-35% smaller than JPG at the same quality, and every modern browser supports them.',
        'Converting a JPG to PNG does not bring back detail that JPG compression removed.',
      ],
      limitations: ['Animated GIFs and WebPs are converted as a still image (first frame).', 'Metadata (EXIF, GPS, colour profiles) is not copied.'],
      privacy: IMAGE_PRIVACY,
      examples: [
        { label: 'Photo to WebP', input: { sampleImage: SAMPLE.photo, format: 'webp' } },
        { label: 'Logo to GIF', input: { sampleImage: SAMPLE.logo, format: 'gif', gifColors: '64' } },
        { label: 'Icon to favicon', input: { sampleImage: SAMPLE.icon, format: 'ico' } },
        { label: 'ICO to PNG', input: { sampleImage: SAMPLE.favicon, format: 'png' } },
      ],
    },
    faqs: [
      BATCH_FAQ,
      { q: 'Which image format should I use?', a: 'JPG or WebP for photos, PNG for graphics with sharp edges or transparency, GIF for simple graphics that must work everywhere, ICO for favicons and Windows icons, and BMP only when a program requires it.' },
      { q: 'Can I convert HEIC photos from my iPhone?', a: 'Only if your browser can open them (Safari on Apple devices can). Otherwise, change the iPhone camera setting to "Most Compatible" so it saves JPG.' },
      { q: 'Are my images uploaded?', a: 'No. Every conversion happens in your browser, so the image never leaves your device.' },
    ],
  },
  formatTool('png', 'bmp'),
  formatTool('png', 'gif'),
  formatTool('png', 'ico'),
  formatTool('jpg', 'bmp'),
  formatTool('jpg', 'gif'),
  formatTool('jpg', 'ico'),
  {
    name: 'ICO to PNG',
    slug: 'ico-to-png',
    shortDesc: 'Extract PNG images from ICO icon and favicon files',
    longDesc: 'Open an .ico file - a favicon or Windows icon - see every size it contains, and save the largest (or any size you choose) as a PNG with transparency.',
    type: 'IMAGE',
    processorConfig: {
      module: 'image',
      runLabel: 'Extract PNG',
      accept: '.ico,image/x-icon,image/vnd.microsoft.icon',
      acceptLabel: 'ICO icon file',
      downloadSuffix: 'icon',
      options: [select('pick', 'Size to extract', [['largest', 'Largest available'], ['16', '16×16'], ['32', '32×32'], ['48', '48×48'], ['64', '64×64'], ['128', '128×128'], ['256', '256×256']])],
    },
    guide: {
      howItWorks: [
        'The icon file\'s directory is read to list every image inside it, with its size and colour depth.',
        'Modern icons store PNG images, which are extracted as they are. Classic icons store bitmaps (1 to 32 bits per pixel) plus a transparency mask; those are decoded and turned into a PNG with transparency.',
        'You get the size you chose, or the closest one available.',
      ],
      requirements: ['An .ico file (a favicon.ico or a Windows icon).'],
      tips: ['To grab a website\'s favicon, open example.com/favicon.ico in your browser, save it, then open it here.', 'Choose 256×256 when available for the sharpest result.'],
      limitations: ['Animated cursors (.ani) are not supported.'],
      privacy: IMAGE_PRIVACY,
      examples: [
        { label: 'Sample favicon (largest)', input: { sampleImage: SAMPLE.favicon } },
        { label: 'Just the 32×32', input: { sampleImage: SAMPLE.favicon, pick: '32' } },
      ],
    },
    faqs: [
      { q: 'How do I convert a favicon.ico to PNG?', a: 'Open the .ico file here and click "Extract PNG". The largest size inside is saved as a PNG with its transparency.' },
      { q: 'Why does my ICO file contain several images?', a: 'Icons include several sizes so Windows and browsers can pick the sharpest one for each place: tabs, taskbars, desktops and high-DPI screens.' },
    ],
  },
];

export const base64ImageTool: CatalogTool = {
  name: 'Base64 to Image',
  slug: 'base64-to-image',
  shortDesc: 'Decode Base64 or a data URL back into an image you can view and download',
  longDesc: 'Paste Base64 image data or a data:image URL to see the image, check its format, size and dimensions, and download it as a file. PNG, JPG, GIF, WebP, BMP, ICO, SVG and AVIF are recognised automatically.',
  type: 'TEXT',
  processorConfig: {
    module: 'image',
    hideText: true,
    runLabel: 'Decode image',
    placeholder: 'data:image/png;base64,iVBORw0KGgo... or just the Base64 text',
  },
  guide: {
    howItWorks: [
      'The data: prefix, quotes, spaces and line breaks are removed, leaving the Base64 text. URL-safe Base64 (- and _) is accepted too.',
      'The Base64 is decoded to bytes, and the first bytes (the "magic number") reveal the real image format - even if the data URL claims a different one.',
      'The image is shown with its dimensions and file size, and Download saves it with the right file extension.',
    ],
    requirements: ['Base64-encoded image data - for example copied from CSS, HTML, JSON or an API response.'],
    tips: ['Paste a whole CSS line like url("data:image/png;base64,...") - the url() wrapper is removed for you.', 'Use Image to Base64 to go the other way.'],
    limitations: ['Only images are decoded; other files (PDFs, fonts) are reported as not an image.'],
    privacy: 'Decoding happens in your browser - the data is never uploaded.',
    examples: [
      {
        label: 'Tiny PNG data URL',
        input: { text: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAASElEQVR42mPwd3vKAMT/ycQMlGgG4yFmAAyQZQAyINkAXJqxGoCuCJ9mDAOwKSbJAHQNhDTjDANiNeMNRGI0D8GUiMsAirIzALEyon3MlO4xAAAAAElFTkSuQmCC' },
      },
      { label: 'SVG as Base64', input: { text: 'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48Y2lyY2xlIGN4PSI1MCIgY3k9IjUwIiByPSI0MCIgZmlsbD0iIzRmNDZlNSIvPjwvc3ZnPg==' } },
    ],
  },
  faqs: [
    { q: 'How do I convert Base64 to an image?', a: 'Paste the Base64 text (with or without the data:image/... prefix) and click "Decode image". The picture appears, and Download saves it as a normal image file.' },
    { q: 'How can I tell what kind of image Base64 contains?', a: 'The first decoded bytes identify the format - PNG files start with 89 50 4E 47, JPG with FF D8 FF and so on. The tool reads them and shows the real format.' },
    { q: 'Why is Base64 used for images?', a: 'It turns binary image data into plain text, so small images can be embedded directly in HTML, CSS, JSON or emails without separate files.' },
  ],
};
