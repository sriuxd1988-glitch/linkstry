import { CatalogCategory, checkbox, field, select, when } from './types';

const m = 'text';

const SEPARATORS: [string, string][] = [
  ['newline', 'New line'],
  ['comma', 'Comma'],
  ['space', 'Space'],
  ['tab', 'Tab'],
  ['semicolon', 'Semicolon'],
  ['pipe', 'Pipe |'],
  ['none', 'Nothing'],
  ['custom', 'Custom...'],
];

const OUTPUT_SEPARATOR = select('outputSeparator', 'Output as', [['newline', 'One per line'], ['comma', 'Comma separated'], ['semicolon', 'Semicolon separated (Outlook)']]);
const SORT = (key: string) => select(key, 'Sort', [['none', 'Keep original order'], ['asc', 'A → Z (natural)'], ['desc', 'Z → A']]);
const browserOnly = 'Your text never leaves your browser.';

/**
 * Developer Security category (text and developer utilities): each tool has a full guide
 * (how it works, requirements, tips, limitations, privacy), examples and FAQs.
 * The server-side tools of this category (SMTP, GZIP, source code, paste) are in network.ts.
 */
export const developerCatalog: CatalogCategory = {
  category: 'developer-security',
  tools: [
    // 1. JS Obfuscator
    {
      name: 'JS Obfuscator',
      slug: 'js-obfuscator',
      shortDesc: 'Obfuscate JavaScript to make it hard to read and copy',
      longDesc:
        'Protect JavaScript source by renaming identifiers, encrypting strings and flattening control flow, with optional domain locking, self-defending code and console removal. Runs entirely in your browser.',
      type: 'CODE',
      processorConfig: {
        module: m,
        placeholder: 'function greet(name) {\n  return "Hello, " + name;\n}',
        downloadExtension: 'js',
        options: [
          select('preset', 'Strength', [['low', 'Low (fast, small output)'], ['medium', 'Medium'], ['high', 'High (slow, large output)']]),
          field('domainLock', 'Only run on these domains (optional)', 'text', { placeholder: 'example.com, .example.org' }),
          checkbox('renameGlobals', 'Rename global variables and functions', false),
          checkbox('disableConsoleOutput', 'Disable console.log output', false),
          checkbox('selfDefending', 'Self-defending (breaks if reformatted)', false),
        ],
      },
      guide: {
        howItWorks: [
          'Your code is parsed and rewritten by the javascript-obfuscator engine in your browser.',
          'Variable and function names become meaningless (_0x3a1f), strings move into an encoded array, and higher strengths scramble the control flow and add dead code.',
          'Optional extras lock the script to your domains, remove console output, or make the code stop working if someone tries to beautify it.',
          'The size stats show how much bigger and slower the result is - stronger settings cost more.',
        ],
        requirements: ['Valid JavaScript (ES2022 is supported). TypeScript or JSX must be compiled to JavaScript first.'],
        tips: [
          'Only rename globals if nothing outside the file (HTML onclick, other scripts) calls them by name.',
          'Test the obfuscated file before deploying - especially with Medium and High.',
          'Keep your original source in version control; obfuscation cannot be undone exactly.',
          'Domain lock is a deterrent for copied scripts - list every domain the script runs on, including staging.',
        ],
        limitations: [
          'Obfuscation slows people down; it does not make code secret. Never put passwords or API secrets in front-end code.',
          'High strength can make code several times larger and noticeably slower.',
        ],
        privacy: 'Your code is processed in your browser and never uploaded.',
        examples: [
          { label: 'Simple function', input: { text: 'function greet(name) {\n  const message = "Hello, " + name + "!";\n  console.log(message);\n  return message;\n}\ngreet("World");' } },
          { label: 'Domain-locked, no console', input: { text: 'const apiBase = "https://api.example.com";\nfunction load() { console.log("loading"); return fetch(apiBase + "/items"); }\nload();', preset: 'medium', domainLock: 'example.com', disableConsoleOutput: true } },
        ],
      },
      faqs: [
        { q: 'Can obfuscated JavaScript be reversed?', a: 'Partly. Tools can reformat it and rename things back to something readable, but original names, comments and structure are lost. Obfuscation raises the effort; it is not encryption.' },
        { q: 'Will obfuscation slow my site down?', a: 'Low adds little overhead. Medium and High add control-flow flattening and dead code, which can make the file several times larger and slower to run - use them only for small, sensitive parts.' },
        { q: 'Should I obfuscate instead of minifying?', a: 'They do different jobs: minifying makes code small and fast; obfuscating makes it hard to read. For performance use the JS Minifier; obfuscate only when you need to protect logic.' },
        { q: 'Is it safe to hide API keys this way?', a: 'No. Anything sent to the browser can be extracted. Keep secrets on your server and call it from the front end.' },
      ],
    },

    // 2. SQL Beautifier
    {
      name: 'SQL Beautifier',
      slug: 'sql-beautifier',
      shortDesc: 'Format, indent or minify SQL queries for any database',
      longDesc:
        'Pretty-print SQL with consistent indentation and keyword case, or minify it onto one line. Supports MySQL, PostgreSQL, SQLite, MariaDB, SQL Server, Oracle PL/SQL, BigQuery and Snowflake.',
      type: 'CODE',
      processorConfig: {
        module: m,
        placeholder: "select id, name from users where status = 'active' and created_at > now() - interval '7 days' order by name",
        downloadExtension: 'sql',
        options: [
          select('mode', 'Action', [['format', 'Format (beautify)'], ['minify', 'Minify to one line']]),
          when(
            select('dialect', 'Dialect', [
              ['sql', 'Standard SQL'],
              ['mysql', 'MySQL'],
              ['postgresql', 'PostgreSQL'],
              ['sqlite', 'SQLite'],
              ['mariadb', 'MariaDB'],
              ['tsql', 'SQL Server (T-SQL)'],
              ['plsql', 'Oracle PL/SQL'],
              ['bigquery', 'BigQuery'],
              ['snowflake', 'Snowflake'],
            ]),
            'mode',
            'format'
          ),
          when(select('keywordCase', 'Keywords', [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['preserve', 'Keep as typed']]), 'mode', 'format'),
          when(field('indent', 'Indent size', 'number', { min: 1, max: 8, default: 2 }), 'mode', 'format'),
          when(field('linesBetweenQueries', 'Blank lines between queries', 'number', { min: 0, max: 5, default: 1 }), 'mode', 'format'),
        ],
      },
      guide: {
        howItWorks: [
          'Format mode parses your SQL with sql-formatter using the rules of the dialect you pick, then lays out each clause (SELECT, FROM, WHERE, JOIN...) on its own line with consistent indentation.',
          'Keywords can be upper-cased, lower-cased or left as typed; names and string values are never changed.',
          'Minify mode removes comments and extra whitespace, but leaves quoted strings untouched, giving a compact one-line query.',
        ],
        requirements: ['One or more SQL statements, separated by semicolons. Any dialect works - choose yours for the best results.'],
        tips: [
          'If parsing fails, choose your database\'s dialect: special syntax like PostgreSQL ::casts or T-SQL [brackets] needs it.',
          'Minify long queries before putting them into code, logs or config files.',
          'Formatting does not change what the query does - it only changes whitespace and keyword case.',
        ],
        limitations: ['The formatter does not run or validate your query against a database, so logical errors are not detected.', 'Very unusual vendor syntax may not be recognised.'],
        privacy: 'Your SQL stays in your browser.',
        examples: [
          { label: 'Messy query', input: { text: "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.status='active' group by u.id,u.name having count(o.id)>5 order by orders desc limit 10" } },
          { label: 'PostgreSQL, lowercase', input: { text: "SELECT id, data->>'email' AS email, created_at::date FROM accounts WHERE created_at > now() - interval '30 days';", dialect: 'postgresql', keywordCase: 'lower' } },
          { label: 'Minify', input: { mode: 'minify', text: "-- active users\nSELECT id,\n       name\nFROM users\nWHERE status = 'active'   /* only active */\nORDER BY name;" } },
        ],
      },
      faqs: [
        { q: 'Does formatting change my query?', a: 'No. Only whitespace, line breaks and (if chosen) the case of SQL keywords change. Table names, column names and string values stay exactly as written.' },
        { q: 'Why does it say it could not parse my SQL?', a: 'The formatter uses grammar rules per database. Pick your dialect (for example PostgreSQL or SQL Server), and check for unbalanced quotes or brackets.' },
        { q: 'Should SQL keywords be uppercase?', a: 'It is a style choice. Uppercase keywords (SELECT, FROM) make queries easy to scan and are the most common convention; databases do not care.' },
        { q: 'Is it safe to paste production queries?', a: 'Yes - formatting runs in your browser and nothing is sent anywhere. Still avoid sharing queries that contain real customer data.' },
      ],
    },

    // 3. Wheel Color Picker
    {
      name: 'Wheel Color Picker',
      slug: 'wheel-color-picker',
      shortDesc: 'Pick colours from a wheel or your screen, with harmonies and contrast',
      longDesc:
        'Choose a colour from an interactive hue/saturation wheel, type any CSS colour or pick one from your screen. Copy it as HEX, RGB, HSL, HSV or CMYK, check its contrast against white and black text, and explore matching colour harmonies.',
      type: 'FUN',
      processorConfig: { widget: 'color-picker' },
      guide: {
        howItWorks: [
          'Drag on the wheel to choose hue (angle) and saturation (distance from the centre); the slider sets brightness.',
          'Type any colour your browser understands - #ff8800, rgb(255 136 0), hsl(32 100% 50%) or a name like tomato - and the wheel jumps to it.',
          'In Chrome and Edge, "Pick" lets you sample a colour from anywhere on your screen.',
          'Contrast ratios against white and black text follow the WCAG accessibility formula, and the harmonies (complementary, triadic, shades...) are calculated on the colour wheel.',
        ],
        requirements: ['A modern browser. The screen picker needs Chrome, Edge or another Chromium browser.'],
        tips: [
          'For readable body text aim for at least 4.5:1 contrast (WCAG AA); large headings need 3:1.',
          'Complementary colours make strong accents; analogous colours feel calm and cohesive.',
          'Use the shades and tints rows to build hover and disabled states for buttons.',
          'CMYK values are a rough guide - print colours depend on the printer and paper profile.',
        ],
        limitations: ['The wheel works in sRGB; wide-gamut colours (Display P3) are clipped.', 'The screen picker is not available in Firefox or Safari.'],
        privacy: 'Everything happens in your browser; picked colours are not sent anywhere.',
      },
      faqs: [
        { q: 'What is the difference between HSL and HSV?', a: 'Both describe colour as hue plus two other values. In HSV (used by most colour wheels) 100% value is the brightest version of the colour; in HSL (used in CSS) 100% lightness is always white.' },
        { q: 'What contrast ratio do I need?', a: 'WCAG AA requires 4.5:1 for normal text and 3:1 for large text (about 24px, or 19px bold). AAA asks for 7:1. Higher contrast helps people with low vision and anyone reading in sunlight.' },
        { q: 'How do I pick a colour from an image or website?', a: 'Click "Pick" (Chrome, Edge, Opera) and click anywhere on your screen. In other browsers use the Image Color Picker tool with a screenshot.' },
        { q: 'Why does the CMYK value not match my printer?', a: 'Converting screen colours (RGB) to print (CMYK) depends on inks, paper and colour profiles. These values use the simple standard formula - ask your printer for their profile for exact results.' },
      ],
    },

    // 4. Text Cleaner
    {
      name: 'Text Cleaner',
      slug: 'text-cleaner',
      shortDesc: 'Remove extra spaces, empty lines, invisible characters and emoji',
      longDesc:
        'Tidy up pasted text: trim lines, collapse repeated spaces, remove empty lines, fix invisible and non-breaking characters, straighten curly quotes, normalise dashes and remove emoji.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        placeholder: '  Text   pasted from   a PDF​ or website…\n\n\n  “Smart quotes” – and   extra   spaces  ',
        options: [
          checkbox('trimLines', 'Trim spaces at line ends', true),
          checkbox('collapseSpaces', 'Collapse repeated spaces', true),
          checkbox('removeEmptyLines', 'Remove empty lines', true),
          checkbox('removeInvisible', 'Fix invisible and non-breaking characters', true),
          checkbox('straightQuotes', 'Convert curly quotes to straight', false),
          checkbox('normalizeDashes', 'Convert – — dashes and … to plain - and ...', false),
          checkbox('removeEmoji', 'Remove emoji', false),
          checkbox('tabsToSpaces', 'Convert tabs to 4 spaces', false),
        ],
      },
      guide: {
        howItWorks: [
          'Invisible characters (zero-width spaces, byte-order marks, soft hyphens) are removed and unusual spaces such as non-breaking spaces become normal ones.',
          'Optional fixes straighten quotes, convert typographic dashes and ellipses, remove emoji and turn tabs into spaces.',
          'Repeated spaces are collapsed, every line is trimmed and empty lines are dropped - each step can be switched off.',
          'The stats show how many characters and lines were removed.',
        ],
        requirements: ['Any text - from a PDF, Word, a website, an email or a spreadsheet.'],
        tips: [
          'Invisible characters often break code, CSV imports, passwords and search - clean data before importing it.',
          'Turn on straight quotes and plain dashes before pasting text into code or a terminal.',
          'Keep empty lines (untick the option) when you want to preserve paragraphs.',
        ],
        limitations: ['Spelling and grammar are not changed.', 'Line breaks inside paragraphs (from PDFs) are kept - use the Line Break Remover for those.'],
        privacy: browserOnly,
        examples: [
          { label: 'Text from a PDF', input: { text: '  The quick   brown fox​ jumps over   the lazy dog.  \n\n\n   Second   paragraph  here.  ' } },
          { label: 'Make it code-safe', input: { text: '“Hello” – it’s … ready', straightQuotes: true, normalizeDashes: true } },
          { label: 'Remove emoji', input: { text: 'Great job 🎉🎉 team 👍🏽 see you tomorrow ☀️', removeEmoji: true } },
        ],
      },
      faqs: [
        { q: 'What are invisible characters?', a: 'Characters that take no visible space, such as zero-width spaces (U+200B), the byte-order mark (U+FEFF) and soft hyphens. They sneak in from websites and Word and can break code, searches and data imports.' },
        { q: 'What is a non-breaking space?', a: 'A space (U+00A0) that stops a line from wrapping. It looks like a normal space, but code and spreadsheets treat it differently, so the cleaner converts it.' },
        { q: 'Will it change my words?', a: 'No - only whitespace, invisible characters and (if you choose) quotes, dashes and emoji.' },
        { q: 'Can I keep paragraphs?', a: 'Yes. Untick "Remove empty lines" and paragraphs separated by blank lines are kept.' },
      ],
    },

    // 5. Email Extractor
    {
      name: 'Email Extractor',
      slug: 'email-extractor',
      shortDesc: 'Extract email addresses from any text or web page source',
      longDesc:
        'Find every email address in a block of text or HTML - including obfuscated ones like "name [at] example [dot] com" - remove duplicates, filter by domain, and output a list ready for your email client or spreadsheet.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          checkbox('unique', 'Remove duplicates', true),
          checkbox('sort', 'Sort alphabetically', false),
          checkbox('lowercase', 'Convert to lowercase', false),
          checkbox('findObfuscated', 'Find "name [at] domain [dot] com" too', false),
          field('domainFilter', 'Only these domains (optional)', 'text', { placeholder: 'gmail.com, company.com' }),
          OUTPUT_SEPARATOR,
        ],
      },
      guide: {
        howItWorks: [
          'The text is scanned for anything shaped like name@domain.tld, with trailing punctuation removed.',
          'Optionally, addresses written to dodge spam bots ("jane [at] example [dot] com") are recognised too.',
          'Duplicates are removed without regard to case, and you can keep only certain domains.',
          'The result is a list (one per line, or comma/semicolon separated for pasting into the To: field), plus a count per domain.',
        ],
        requirements: ['Any text: a document, CSV, email thread or the HTML source of a page.'],
        tips: [
          'Choose "Semicolon separated" to paste straight into Outlook\'s To: or Bcc: field.',
          'Run the result through the E-mail Validator to catch typos like gmial.com.',
          'Only email people who agreed to hear from you - privacy laws (GDPR, CAN-SPAM) apply to scraped lists.',
        ],
        limitations: ['Addresses split across lines, inside images or hidden by JavaScript cannot be found.', 'Extraction checks the shape only; it cannot tell whether a mailbox exists.'],
        privacy: browserOnly,
        examples: [
          { label: 'Mixed text', input: { text: 'Contact sales@acme.com or Support@Acme.com.\nCC: jane.doe+news@gmail.com; bob@example.org\nOld: sales@acme.com' } },
          { label: 'Obfuscated addresses', input: { text: 'Write to jane [at] example [dot] com or press(at)company(dot)org.', findObfuscated: true } },
          { label: 'Outlook list, one domain', input: { text: 'a@acme.com, b@gmail.com, c@acme.com, d@yahoo.com', domainFilter: 'acme.com', outputSeparator: 'semicolon' } },
        ],
      },
      faqs: [
        { q: 'Can it extract emails from a website?', a: 'Paste the page\'s HTML source (use our Source Code Downloader or your browser\'s View Source). Addresses inserted by JavaScript or shown as images will not be in the source.' },
        { q: 'Are duplicates detected regardless of case?', a: 'Yes. Email addresses are effectively case-insensitive, so Jane@Example.com and jane@example.com count as one. The first spelling found is kept.' },
        { q: 'Is it legal to collect emails this way?', a: 'Extracting from your own data is fine. Sending marketing email to scraped addresses without consent is illegal in many countries.' },
        { q: 'What does "obfuscated" mean here?', a: 'Addresses written like "jane [at] example [dot] com" to fool spam bots. With the option on, the tool turns them back into real addresses.' },
      ],
    },

    // 6. URL Extractor
    {
      name: 'URL Extractor',
      slug: 'url-extractor',
      shortDesc: 'Extract links and domains from text or HTML',
      longDesc:
        'Pull every http://, https:// and www. link out of text or HTML source, list just the domains if you prefer, filter by site, and strip tracking parameters - with a count of links per domain.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('output', 'Show', [['urls', 'Full URLs'], ['domains', 'Domains only']]),
          checkbox('unique', 'Remove duplicates', true),
          checkbox('sort', 'Sort alphabetically', false),
          checkbox('removeTracking', 'Remove tracking parameters (utm_, fbclid...)', false),
          field('domainFilter', 'Only these domains (optional)', 'text', { placeholder: 'github.com, example.org' }),
        ],
      },
      guide: {
        howItWorks: [
          'The text is scanned for links starting with http://, https:// or www., and &amp; in HTML is decoded.',
          'Punctuation that ends a sentence is trimmed, while brackets that belong to the link (like Wikipedia pages) are kept.',
          'You can keep only certain sites, strip tracking parameters, or list just the domains.',
          'A table counts links per domain.',
        ],
        requirements: ['Text, Markdown, emails or HTML source containing links.'],
        tips: [
          'Use "Domains only" to see which sites a page links to - handy for SEO and security reviews.',
          'Follow up with the HTTP Status Code Checker to find broken links (up to 20 at a time).',
          'Relative links in HTML (href="/about") have no domain, so they are not extracted.',
        ],
        limitations: ['Links without http(s):// or www. (like example.com/page) are not detected, to avoid false matches.', 'Links built by JavaScript are not in the HTML source.'],
        privacy: browserOnly,
        examples: [
          { label: 'Text with links', input: { text: 'Docs: https://nextjs.org/docs. Repo (https://github.com/vercel/next.js) and www.example.com/page?utm_source=x&id=1.\nWiki: https://en.wikipedia.org/wiki/Next.js_(framework)' } },
          { label: 'Domains in HTML', input: { output: 'domains', text: '<a href="https://github.com/a">A</a> <a href="https://docs.github.com/b">B</a> <a href="https://twitter.com/x?ref=1&amp;s=2">X</a> <img src="https://cdn.example.com/i.png">' } },
          { label: 'Clean tracking links', input: { removeTracking: true, text: 'https://shop.example.com/p/1?utm_source=newsletter&utm_medium=email&color=red\nhttps://example.com/?fbclid=IwAR0abc' } },
        ],
      },
      faqs: [
        { q: 'Does it find links in HTML attributes?', a: 'Yes - any absolute URL in the source is found, whether in href, src or plain text. Relative links (/about) have no domain and are skipped.' },
        { q: 'Why was a trailing bracket or full stop removed?', a: 'Links often end a sentence or sit inside brackets. Punctuation at the end is trimmed unless the link itself opened a bracket, as Wikipedia URLs do.' },
        { q: 'What are tracking parameters?', a: 'Additions like utm_source or fbclid that tell analytics where a click came from. Removing them keeps the same page and gives cleaner, more private links.' },
        { q: 'How many links can it handle?', a: 'Thousands - it runs in your browser and is limited only by the 5 MB input size.' },
      ],
    },

    // 7. Word Count
    {
      name: 'Word Count',
      slug: 'word-count',
      shortDesc: 'Count words, characters, sentences, reading time and readability',
      longDesc:
        'Count words, characters (with and without spaces), sentences, paragraphs and lines; estimate reading and speaking time; see average word and sentence length, a readability score, and whether your text fits common limits like tweets and meta descriptions.',
      type: 'TEXT',
      featured: true,
      processorConfig: { module: m, hideText: true, runLabel: 'Count', outputLabel: 'Statistics' },
      guide: {
        howItWorks: [
          'Words are runs of letters or digits in any language (contractions like "it\'s" count as one word).',
          'Characters are counted as you see them, so an emoji or accented letter counts once.',
          'Reading time uses 238 words per minute and speaking time 150, typical adult averages.',
          'The Flesch reading-ease score (for English, 20+ words) estimates how easy the text is: 60-70 is plain English.',
          'The table shows whether your text fits common limits, from SEO titles to LinkedIn posts.',
        ],
        requirements: ['Any text. Paste from Word, Google Docs or a web page - formatting is ignored.'],
        tips: [
          'Aim for 15-20 words per sentence for easy reading.',
          'For SEO, keep titles under 60 and meta descriptions under 160 characters.',
          'X (Twitter) counts links as 23 characters and some emoji as 2, so treat the 280 check as a guide.',
        ],
        limitations: ['Readability scores are designed for English; results for other languages are only indicative.', 'Sentence detection relies on . ! ? so abbreviations like "e.g." can add extra sentences.'],
        privacy: browserOnly,
        examples: [
          { label: 'Short article', input: { text: 'Writing clearly is a skill anyone can learn. Start with short sentences. Use common words instead of jargon. Read your draft aloud and cut anything that does not help the reader.\n\nThen ask a friend to read it. If they stumble, rewrite that part. Clear writing respects the reader\'s time.' } },
          { label: 'Tweet length check', input: { text: 'Big news: our new dashboard is live! Faster charts, dark mode and keyboard shortcuts for everything. Try it today and tell us what you think 👇' } },
        ],
      },
      faqs: [
        { q: 'How are words counted?', a: 'A word is any run of letters or numbers, so "don\'t" is one word and "3D-printed" is two. Punctuation and emoji are not words.' },
        { q: 'Why does my character count differ from Word?', a: 'This tool counts what you see: an emoji or a letter with an accent is one character. Some programs count the underlying code units instead, which can be more.' },
        { q: 'What is the Flesch reading-ease score?', a: 'A formula based on sentence length and syllables per word. 90-100 is very easy (age 11), 60-70 is plain English (age 13-15), and below 30 is very difficult (university level).' },
        { q: 'How is reading time calculated?', a: 'Words ÷ 238 words per minute, the average silent reading speed for adults. Speaking time uses 150 words per minute, a typical presentation pace.' },
      ],
    },

    // 8. Text Separator
    {
      name: 'Text Separator',
      slug: 'text-separator',
      shortDesc: 'Split a list and re-join it with any separator, quotes or prefix',
      longDesc:
        'Turn a list separated by new lines into a comma-separated list (or any other separator) and back again. Remove duplicates, sort naturally, and wrap each item in quotes or a prefix/suffix - perfect for SQL IN (...) lists and CSV.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('splitBy', 'Split by', SEPARATORS, 'newline'),
          when(field('splitCustom', 'Custom split separator', 'text', { placeholder: 'e.g. ; or \\n' }), 'splitBy', 'custom'),
          select('joinWith', 'Join with', SEPARATORS, 'comma'),
          when(field('joinCustom', 'Custom join separator', 'text', { placeholder: 'e.g. ", "' }), 'joinWith', 'custom'),
          select('wrap', 'Wrap each item in', [['none', 'Nothing'], ['single', "Single quotes 'a'"], ['double', 'Double quotes "a"'], ['backtick', 'Backticks `a`']]),
          SORT('sortItems'),
          field('prefix', 'Prefix', 'text'),
          field('suffix', 'Suffix', 'text'),
          checkbox('trimItems', 'Trim each item', true),
          checkbox('removeEmpty', 'Remove empty items', true),
          checkbox('unique', 'Remove duplicates', false),
        ],
      },
      guide: {
        howItWorks: [
          'The text is split into items using the separator you choose (new lines, commas, tabs... or your own).',
          'Each item can be trimmed, de-duplicated and sorted naturally (item2 before item10).',
          'Items can be wrapped in quotes - with quotes inside an item doubled, as SQL and CSV expect - and given a prefix or suffix.',
          'Finally the items are joined with the new separator.',
        ],
        requirements: ['A list in any format: one item per line, comma-separated, tab-separated (copied from a spreadsheet column)...'],
        tips: [
          'SQL IN list: split by new line, join with ", ", wrap in single quotes → \'a\', \'b\', \'c\'.',
          'Copy a spreadsheet column and split by new line to turn it into a comma-separated list.',
          'Use \\n or \\t in custom separators for new lines and tabs.',
        ],
        limitations: ['Separators inside quoted CSV fields are not treated specially - use CSV to JSON for real CSV files.'],
        privacy: browserOnly,
        examples: [
          { label: 'Lines → CSV', input: { text: 'apple\nbanana\ncherry\nbanana' } },
          { label: 'SQL IN list', input: { text: 'ORD-1001\nORD-1002\nO\'Brien\nORD-1003', joinWith: 'custom', joinCustom: ', ', wrap: 'single', unique: true } },
          { label: 'CSV → sorted lines', input: { text: 'file10, file2, file1, file2', splitBy: 'comma', joinWith: 'newline', sortItems: 'asc', unique: true } },
        ],
      },
      faqs: [
        { q: 'How do I make a list for a SQL IN clause?', a: 'Paste one value per line, join with a custom ", " separator and wrap items in single quotes. Apostrophes inside values are doubled (O\'\'Brien), which is how SQL escapes them.' },
        { q: 'What is natural sorting?', a: 'Sorting numbers by value inside text, so "file2" comes before "file10" - the way people expect, unlike plain alphabetical order.' },
        { q: 'How do I use a tab or new line as a custom separator?', a: 'Type \\t for a tab and \\n for a new line in the custom separator field.' },
        { q: 'Can I split by a word?', a: 'Yes - choose Custom and type the word or symbol to split on, such as " and " or " | ".' },
      ],
    },

    // 9. Text to Slug
    {
      name: 'Text to Slug',
      slug: 'text-to-slug',
      shortDesc: 'Convert titles into clean, SEO-friendly URL slugs',
      longDesc:
        'Turn titles into clean URL slugs: accents removed, spaces and symbols replaced, optional stop-word removal and a maximum length cut at a word boundary. One slug per line, with lengths shown.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        compactInput: true,
        placeholder: 'Ten Tips for Café Owners & Baristas!',
        options: [
          select('separator', 'Word separator', [['-', 'Hyphen (-)'], ['_', 'Underscore (_)'], ['.', 'Dot (.)']]),
          field('maxLength', 'Max length (0 = no limit)', 'number', { min: 0, max: 500, default: 0 }),
          checkbox('removeStopWords', 'Remove small words (a, the, of, and...)', false),
          checkbox('keepCase', 'Keep capital letters', false),
        ],
      },
      guide: {
        howItWorks: [
          'Accents are removed (é → e, ß → ss), & becomes "and", and every other symbol or space becomes the separator.',
          'Optionally, small words like "the" and "of" are dropped, and the slug is cut to a maximum length at a word boundary.',
          'Each line becomes its own slug; with several lines a table shows each slug and its length.',
        ],
        requirements: ['A title or a list of titles, one per line.'],
        tips: [
          'Google recommends hyphens rather than underscores between words in URLs.',
          'Short, descriptive slugs (3-5 words, under ~60 characters) are easiest to read and share.',
          'Avoid changing a published slug - if you must, add a 301 redirect from the old URL.',
        ],
        limitations: ['Non-Latin scripts (Chinese, Arabic, Cyrillic...) are not transliterated and are removed.'],
        privacy: browserOnly,
        examples: [
          { label: 'Blog title', input: { text: 'Ten Tips for Café Owners & Baristas!' } },
          { label: 'Short SEO slugs', input: { text: 'The Ultimate Guide to the Best Hiking Trails in the Swiss Alps\nHow to Make a Perfect Cup of Coffee at Home', removeStopWords: true, maxLength: 40 } },
          { label: 'Underscore file names', input: { text: 'Quarterly Report Q3 2026 (Final)', separator: '_' } },
        ],
      },
      faqs: [
        { q: 'What is a slug?', a: 'The readable part of a URL that identifies a page, like "ten-tips-for-cafe-owners" in example.com/blog/ten-tips-for-cafe-owners.' },
        { q: 'Hyphens or underscores?', a: 'Hyphens. Google treats hyphens as word separators but joins words linked by underscores, so hyphens are better for SEO and readability.' },
        { q: 'Should I remove stop words?', a: 'Often yes - "best-hiking-trails-swiss-alps" is shorter and just as clear. Keep them when the meaning would change, e.g. "to-be-or-not-to-be".' },
        { q: 'Do slugs have to be lowercase?', a: 'URLs can be case-sensitive on many servers, so lowercase avoids duplicate pages and broken links. Keep capitals only if your system needs them.' },
      ],
    },

    // 10. Duplicate Lines Remover
    {
      name: 'Duplicate Lines Remover',
      slug: 'duplicate-lines-remover',
      shortDesc: 'Remove duplicate lines, or find which lines repeat',
      longDesc:
        'Delete repeated lines while keeping the first occurrence in its original order - or keep only lines that appear once, or list just the duplicates with how often each appears. Optional natural sorting.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('mode', 'Keep', [['keep-first', 'Every line once (remove repeats)'], ['unique-only', 'Only lines that appear once'], ['duplicates-only', 'Only lines that repeat']]),
          SORT('sort'),
          checkbox('ignoreCase', 'Ignore case', false),
          checkbox('trim', 'Ignore spaces at line ends', true),
          checkbox('removeEmpty', 'Remove empty lines', true),
        ],
      },
      guide: {
        howItWorks: [
          'Each line is compared with the ones before it - optionally ignoring case and surrounding spaces.',
          '"Every line once" keeps the first occurrence in its original position; the other modes keep only unique or only repeated lines.',
          'A table lists every repeated line and how many times it appeared.',
        ],
        requirements: ['A list with one item per line - emails, keywords, SKUs, log lines...'],
        tips: [
          'Use "Only lines that repeat" to find duplicate orders, IDs or emails in a list.',
          'Turn on "Ignore case" for emails and domains, which are case-insensitive.',
          'Combine with sorting to get a clean, alphabetised unique list.',
        ],
        limitations: ['Lines must match exactly (apart from case and outer spaces) - near-duplicates with typos are not merged.'],
        privacy: browserOnly,
        examples: [
          { label: 'Remove repeats', input: { text: 'apple\nbanana\nApple\napple\ncherry\nbanana' } },
          { label: 'Find duplicates', input: { text: 'ORD-1001\nORD-1002\nORD-1001\nORD-1003\nORD-1002\nORD-1001', mode: 'duplicates-only' } },
          { label: 'Unique emails, sorted', input: { text: 'Bob@example.com\nalice@example.com\nbob@example.com\ncarol@example.com', ignoreCase: true, sort: 'asc' } },
        ],
      },
      faqs: [
        { q: 'Which copy of a duplicate is kept?', a: 'The first one, in its original position, so the order of your list does not change (unless you choose to sort).' },
        { q: 'What is the difference between the modes?', a: '"Every line once" removes repeats; "Only lines that appear once" drops every line that has a duplicate; "Only lines that repeat" shows just the duplicated values.' },
        { q: 'Does it work with large lists?', a: 'Yes - hundreds of thousands of lines, up to the 5 MB input limit, processed instantly in your browser.' },
        { q: 'Can it ignore differences in capitals?', a: 'Tick "Ignore case" and Apple, APPLE and apple count as the same line.' },
      ],
    },

    // 11. Line Break Remover
    {
      name: 'Line Break Remover',
      slug: 'line-break-remover',
      shortDesc: 'Remove line breaks from text copied from PDFs and emails',
      longDesc:
        'Join lines of text into flowing paragraphs - ideal for text copied from PDFs, emails or terminals. Optionally keep paragraph breaks, rejoin words hyphenated across lines, and choose what replaces each break.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          checkbox('keepParagraphs', 'Keep paragraph breaks (blank lines)', false),
          checkbox('fixHyphenation', 'Rejoin words split with a hyphen (exam-\\nple)', true),
          select('replaceWith', 'Replace line breaks with', [['space', 'A space'], ['none', 'Nothing'], ['custom', 'Custom...']]),
          when(field('customReplacement', 'Replacement', 'text', { placeholder: ' / ' }), 'replaceWith', 'custom'),
        ],
      },
      guide: {
        howItWorks: [
          'Every line is trimmed and joined to the next with a space (or nothing, or your own text).',
          'Words broken across lines with a hyphen - common in PDFs - are joined back together when the next line continues in lowercase.',
          'With "Keep paragraph breaks", blank lines stay so each paragraph remains separate.',
        ],
        requirements: ['Text with unwanted line breaks, such as a paragraph copied from a PDF.'],
        tips: [
          'Keep paragraph breaks for multi-paragraph documents; untick it to get one long line.',
          'Use a custom replacement like ", " to turn a column of values into a single line.',
          'Hyphenated compound words that end a line (e.g. "well-\\nknown") will be joined as "wellknown" - review the result.',
        ],
        limitations: ['Text that relies on line breaks for layout (poems, addresses, code) will lose that layout.'],
        privacy: browserOnly,
        examples: [
          { label: 'Text from a PDF', input: { text: 'The results of the exper-\niment show that the new\nmethod is faster than the\nprevious approach.\n\nFurther work will focus\non larger data sets.', keepParagraphs: true } },
          { label: 'Column to one line', input: { text: 'red\ngreen\nblue', replaceWith: 'custom', customReplacement: ', ' } },
        ],
      },
      faqs: [
        { q: 'Why does text from a PDF have line breaks everywhere?', a: 'PDFs store text line by line as it is laid out on the page, so copying keeps a break at the end of every line. This tool joins them back into paragraphs.' },
        { q: 'How do I keep paragraphs?', a: 'Tick "Keep paragraph breaks". Lines inside a paragraph are joined, while blank lines between paragraphs are kept.' },
        { q: 'What does rejoining hyphenated words do?', a: 'PDFs often split long words across lines with a hyphen ("exam-" + "ple"). When the next line starts in lowercase, the hyphen and break are removed to restore "example".' },
        { q: 'Does it remove spaces too?', a: 'Spaces at the start and end of lines are trimmed; spaces inside lines are kept. Use the Text Cleaner to collapse repeated spaces.' },
      ],
    },

    // 12. Text Replacer
    {
      name: 'Text Replacer',
      slug: 'text-replacer',
      shortDesc: 'Find and replace text, with regex and batch rules',
      longDesc:
        'Replace every occurrence of a word or phrase - or apply a whole list of find → replace rules at once. Supports case-sensitive, whole-word and regular expression matching with $1 group references.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('mode', 'Mode', [['single', 'One find & replace'], ['batch', 'Several rules (find => replace per line)']]),
          when(field('find', 'Find', 'text'), 'mode', 'single'),
          when(field('replace', 'Replace with', 'text'), 'mode', 'single'),
          when(field('rules', 'Rules, one per line', 'textarea', { placeholder: 'colour => color\nfavourite => favorite\n# lines starting with # are ignored' }), 'mode', 'batch'),
          checkbox('caseSensitive', 'Case sensitive', false),
          checkbox('wholeWord', 'Whole words only', false),
          checkbox('useRegex', 'Regular expressions ($1 for groups)', false),
        ],
      },
      guide: {
        howItWorks: [
          'Every match of your search is replaced; the stats show how many replacements were made and how many lines changed.',
          'Batch mode applies several "find => replace" rules in order - e.g. to convert British to American spelling.',
          'With regular expressions, ^ and $ match at the start and end of every line, and $1, $2... insert captured groups.',
          'Whole-word mode avoids replacing "cat" inside "category".',
        ],
        requirements: ['Your text, plus what to find and what to replace it with (leave "Replace with" empty to delete matches).'],
        tips: [
          'Regex example: find (\\w+)@(\\w+)\\.com and replace with $2: $1 to rearrange email addresses.',
          'Rules run top to bottom, so put longer phrases before shorter ones that they contain.',
          'Use "Use as input" to chain several replacements.',
        ],
        limitations: ['Regex uses JavaScript syntax (lookbehind is supported; possessive quantifiers are not).', 'Very complex patterns on huge text can be slow.'],
        privacy: browserOnly,
        examples: [
          { label: 'Simple replace', input: { text: 'The cat sat on the category mat. Cat!', find: 'cat', replace: 'dog', wholeWord: true } },
          { label: 'British → American', input: { mode: 'batch', text: 'My favourite colour is grey. I organised the centre.', rules: 'favourite => favorite\ncolour => color\ngrey => gray\norganised => organized\ncentre => center' } },
          { label: 'Regex: swap names', input: { text: 'Smith, John\nDoe, Jane', find: '^(\\w+), (\\w+)$', replace: '$2 $1', useRegex: true } },
        ],
      },
      faqs: [
        { q: 'How do I delete every occurrence of a word?', a: 'Put the word in "Find" and leave "Replace with" empty.' },
        { q: 'What does $1 mean?', a: 'In regex mode, $1 is the text matched by the first pair of brackets in your pattern, $2 the second, and $& the whole match.' },
        { q: 'Can I replace line breaks?', a: 'Yes, with regex: find \\n and replace with what you want (for example a comma). The Line Break Remover makes common cases easier.' },
        { q: 'In what order do batch rules run?', a: 'Top to bottom, each on the result of the previous one. The table shows how many replacements each rule made.' },
      ],
    },

    // 13. Text Reverser
    {
      name: 'Text Reverser',
      slug: 'text-reverser',
      shortDesc: 'Reverse text, words, sentences or lines',
      longDesc: 'Reverse the characters of text (emoji-safe), the order of words, sentences or lines, or each word in place.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('mode', 'Reverse', [
            ['characters', 'All characters'],
            ['words', 'Word order'],
            ['sentences', 'Sentence order'],
            ['lines', 'Line order'],
            ['each-word', 'Each word in place'],
          ]),
        ],
      },
      guide: {
        howItWorks: [
          'Characters are reversed as whole symbols, so emoji, flags and accented letters stay intact.',
          'Word, sentence and line modes keep each piece readable but flip their order.',
          '"Each word in place" mirrors every word while keeping word order and punctuation.',
        ],
        requirements: ['Any text.'],
        tips: [
          'Reverse line order to flip a log file or list so the newest entries come first.',
          'Combine with the Palindrome Checker for word games.',
        ],
        limitations: ['Right-to-left scripts (Arabic, Hebrew) may display unexpectedly when reversed.'],
        privacy: browserOnly,
        examples: [
          { label: 'Characters', input: { text: 'Hello, World! 👋🏽' } },
          { label: 'Word order', input: { text: 'one two three four', mode: 'words' } },
          { label: 'Newest first', input: { text: '09:00 started\n09:05 loaded data\n09:07 finished', mode: 'lines' } },
        ],
      },
      faqs: [
        { q: 'Why do emoji survive reversal here?', a: 'Many emoji are made of several code points (skin tones, flags, families). The tool reverses visible characters (grapheme clusters), not raw code points, so they stay whole.' },
        { q: 'What is the difference between "Word order" and "Each word in place"?', a: '"Word order" turns "one two three" into "three two one"; "Each word in place" turns it into "eno owt eerht".' },
        { q: 'Can it reverse a list?', a: 'Yes - choose "Line order" to flip the order of lines.' },
        { q: 'Is reversed text a good way to hide information?', a: 'No - it is trivially undone. Use proper encryption for anything sensitive.' },
      ],
    },

    // 14. Word Density Counter
    {
      name: 'Word Density Counter',
      slug: 'word-density-counter',
      shortDesc: 'Find the most frequent keywords and phrases and their density',
      longDesc:
        'Analyse keyword frequency and density for SEO - single words or 2- and 3-word phrases - ignoring common words, numbers and your own stop words, with a warning for keywords used suspiciously often.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        hideText: true,
        outputLabel: 'Keywords',
        options: [
          select('phraseLength', 'Phrase length', [['1', 'Single words'], ['2', '2-word phrases'], ['3', '3-word phrases']]),
          field('minLength', 'Minimum word length', 'number', { min: 1, max: 20, default: 2 }),
          field('limit', 'Show top', 'number', { min: 1, max: 500, default: 50 }),
          field('customStopWords', 'Also ignore these words', 'text', { placeholder: 'brand, company' }),
          checkbox('excludeStopWords', 'Ignore common words (the, and, of...)', true),
          checkbox('ignoreNumbers', 'Ignore numbers', true),
        ],
      },
      guide: {
        howItWorks: [
          'The text is split into words (any language), lower-cased, and grouped into single words or 2- and 3-word phrases.',
          'Common English words (the, and, of...), numbers and any words you list are skipped.',
          'Density = how often a keyword appears ÷ total words (or phrases) × 100.',
          'Single keywords above about 3% are flagged, as that can read as keyword stuffing.',
        ],
        requirements: ['The text of a page or article - paste it from your editor, or use HTML Tags Stripper on a page\'s source first.'],
        tips: [
          'Your main topic should appear naturally in the top few keywords - if it does not, the page may not be clearly about it.',
          'Look at 2- and 3-word phrases: they show the real topics better than single words.',
          'Write for readers, not percentages; Google does not use a target keyword density.',
        ],
        limitations: ['Stop words are English only.', 'Synonyms and word forms (run, running) are counted separately.'],
        privacy: browserOnly,
        examples: [
          {
            label: 'Blog paragraph',
            input: { text: 'Coffee lovers know that fresh coffee beans make the best coffee. Grind your coffee beans just before brewing, and store coffee beans in an airtight container away from light. Good water matters too: filtered water brings out the flavour of fresh coffee.' },
          },
          {
            label: '2-word phrases',
            input: { phraseLength: '2', text: 'Coffee lovers know that fresh coffee beans make the best coffee. Grind your coffee beans just before brewing, and store coffee beans in an airtight container. Fresh coffee beans keep their flavour longer.' },
          },
        ],
      },
      faqs: [
        { q: 'What is a good keyword density?', a: 'There is no magic number. Most natural writing ends up around 1-2% for the main keyword. Much higher can look like keyword stuffing, which search engines may penalise.' },
        { q: 'Why are some words missing?', a: 'Common words (the, and, of...), numbers and words shorter than the minimum length are skipped so the meaningful keywords stand out. Untick the options to include them.' },
        { q: 'Should I check phrases or single words?', a: 'Both. Single words show the vocabulary; 2- and 3-word phrases show the actual topics people search for.' },
        { q: 'Does it work for other languages?', a: 'Word counting works in any language, but the built-in list of common words is English - add your own words to ignore.' },
      ],
    },

    // 15. Palindrome Checker
    {
      name: 'Palindrome Checker',
      slug: 'palindrome-checker',
      shortDesc: 'Check whether words or phrases are palindromes',
      longDesc:
        'Check if text reads the same forwards and backwards - ignoring case, spaces and punctuation if you like - check a whole list at once, and find the longest palindrome hidden inside any text.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        compactInput: true,
        runLabel: 'Check',
        placeholder: 'A man, a plan, a canal: Panama',
        options: [
          checkbox('ignoreCase', 'Ignore case', true),
          checkbox('ignoreNonAlphanumeric', 'Ignore spaces and punctuation', true),
          checkbox('perLine', 'Check each line separately', false),
        ],
      },
      guide: {
        howItWorks: [
          'The text is normalised (optionally lower-cased, with spaces and punctuation removed) and compared with its reverse.',
          'Accented letters and emoji are handled as whole characters.',
          'If the text is not a palindrome, the longest palindrome inside it is shown.',
          'With "Check each line separately", every line gets its own verdict.',
        ],
        requirements: ['A word, phrase, number or list (one per line).'],
        tips: ['Classic examples: "racecar", "Was it a car or a cat I saw?", "Never odd or even".', 'Numbers work too: 12321 is a palindrome.'],
        limitations: ['With "Ignore spaces and punctuation" off, a single space or comma can make a palindrome fail.'],
        privacy: browserOnly,
        examples: [
          { label: 'A man, a plan...', input: { text: 'A man, a plan, a canal: Panama' } },
          { label: 'Check a list', input: { text: 'racecar\nlevel\nhello\nWas it a car or a cat I saw?\n12321', perLine: true } },
          { label: 'Hidden palindrome', input: { text: 'The banana bandana' } },
        ],
      },
      faqs: [
        { q: 'What is a palindrome?', a: 'A word, phrase or number that reads the same forwards and backwards, like "level", "racecar" or 1221. For phrases, spaces, punctuation and capitals are usually ignored.' },
        { q: 'Is a single letter a palindrome?', a: 'Technically yes - it reads the same both ways. Empty text is not counted as a palindrome.' },
        { q: 'What is the longest palindrome inside?', a: 'If your text is not a palindrome, the tool finds the longest run of letters within it that is, e.g. "anana" inside "banana".' },
        { q: 'Does it work with other alphabets?', a: 'Yes - letters and digits in any script are supported.' },
      ],
    },

    // 16. Case Converter
    {
      name: 'Case Converter',
      slug: 'case-converter',
      shortDesc: 'Convert text to UPPER, lower, Title, camelCase, snake_case and more',
      longDesc:
        'Change text case: UPPERCASE, lowercase, Title Case, Headline Case (AP/Chicago style), Sentence case, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Train-Case, dot.case, path/case and more - or see every style at once.',
      type: 'TEXT',
      featured: true,
      processorConfig: {
        module: m,
        options: [
          select('case', 'Convert to', [
            ['all', 'Show all styles'],
            ['upper', 'UPPERCASE'],
            ['lower', 'lowercase'],
            ['title', 'Title Case'],
            ['headline', 'Headline Case (small words lowercase)'],
            ['sentence', 'Sentence case'],
            ['camel', 'camelCase'],
            ['pascal', 'PascalCase'],
            ['snake', 'snake_case'],
            ['kebab', 'kebab-case'],
            ['constant', 'CONSTANT_CASE'],
            ['train', 'Train-Case'],
            ['dot', 'dot.case'],
            ['path', 'path/case'],
            ['alternating', 'aLtErNaTiNg'],
            ['inverse', 'iNVERSE'],
          ], 'upper'),
        ],
      },
      guide: {
        howItWorks: [
          'Text cases (upper, lower, title, sentence...) change letters while keeping spacing and punctuation.',
          'Headline Case capitalises important words but keeps short words (a, of, the, in...) lowercase unless they start or end the title.',
          'Programming cases split words at spaces, symbols and camelCase boundaries ("parseHTMLString" → parse, HTML, String) and rejoin them; each line is converted separately.',
          '"Show all styles" lists every conversion so you can copy the one you need.',
        ],
        requirements: ['Any text - a sentence, a title, or a list of variable names (one per line).'],
        tips: [
          'camelCase for JavaScript variables, PascalCase for classes and components, snake_case for Python and SQL, kebab-case for URLs and CSS.',
          'CONSTANT_CASE is the convention for environment variables and constants.',
          'Use Headline Case for article titles and Sentence case for UI text and buttons.',
        ],
        limitations: ['Proper nouns and acronyms (iPhone, NASA) are not recognised in Title, Sentence or lowercase modes.', 'Title rules vary by style guide; Headline Case follows common AP/Chicago rules.'],
        privacy: browserOnly,
        examples: [
          { label: 'All styles', input: { text: 'user account settings', case: 'all' } },
          { label: 'Headline Case', input: { text: 'the lord of the rings: the return of the king', case: 'headline' } },
          { label: 'Variables → snake_case', input: { text: 'firstName\nlastLoginAt\nparseHTMLString', case: 'snake' } },
        ],
      },
      faqs: [
        { q: 'What is the difference between Title Case and Headline Case?', a: 'Title Case capitalises every word. Headline Case (used by most publishers) keeps short words like "of", "the" and "in" lowercase unless they are first, last or follow a colon.' },
        { q: 'camelCase vs PascalCase?', a: 'Both join words without spaces. camelCase starts lowercase (userName), PascalCase starts uppercase (UserName).' },
        { q: 'Can it convert many names at once?', a: 'Yes - put one name per line. Each line is converted separately.' },
        { q: 'Why did "iPhone" become "Iphone"?', a: 'Case rules cannot know brand names. Fix proper nouns by hand after converting.' },
      ],
    },

    // 17. Shuffle Text Lines
    {
      name: 'Randomize / Shuffle Text Lines',
      slug: 'shuffle-text-lines',
      shortDesc: 'Shuffle lines or words into a random order, or pick random winners',
      longDesc:
        'Randomly reorder a list of lines or words - for draws, quiz questions, team assignments or playlists - or pick a number of random winners. Uses a cryptographically secure, unbiased shuffle.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        runLabel: 'Shuffle',
        options: [
          select('unit', 'Shuffle', [['lines', 'Lines'], ['words', 'Words']]),
          field('pick', 'Pick only this many (0 = all)', 'number', { min: 0, max: 100000, default: 0 }),
          checkbox('numbered', 'Number the results', false),
          checkbox('removeEmpty', 'Remove empty lines', true),
        ],
      },
      guide: {
        howItWorks: [
          'The list is shuffled with the Fisher-Yates algorithm using your browser\'s secure random generator, so every order is equally likely.',
          'To run a draw, set "Pick only this many" - the first N items of the shuffle are your winners, with no repeats.',
          'Results can be numbered for a ready-made running order.',
        ],
        requirements: ['A list with one item per line (or words separated by spaces).'],
        tips: [
          'For a giveaway, paste one entrant per line and pick the number of winners. Take a screenshot as a record.',
          'Remove duplicate entries first (Duplicate Lines Remover) if each person should have one chance.',
          'Shuffle again for a new random order - each run is independent.',
        ],
        limitations: ['Results cannot be reproduced later - there is no seed - so record the outcome if it matters.'],
        privacy: browserOnly,
        examples: [
          { label: 'Shuffle a list', input: { text: 'Alice\nBob\nCarol\nDave\nEve\nFrank' } },
          { label: 'Pick 2 winners', input: { text: 'Alice\nBob\nCarol\nDave\nEve\nFrank\nGrace\nHeidi', pick: 2, numbered: true } },
          { label: 'Shuffle words', input: { text: 'red green blue yellow purple', unit: 'words' } },
        ],
      },
      faqs: [
        { q: 'Is the shuffle truly random?', a: 'It uses crypto.getRandomValues, the browser\'s cryptographically secure generator, with an unbiased Fisher-Yates shuffle - every ordering is equally likely.' },
        { q: 'Can I use it for a giveaway?', a: 'Yes - paste entrants one per line and set how many winners to pick. Each person can only be picked once.' },
        { q: 'Why did empty lines disappear?', a: '"Remove empty lines" is on by default so blank lines are not picked. Untick it to keep them.' },
        { q: 'Can I get the same result again?', a: 'No - every shuffle is new. Copy or screenshot the result if you need a record.' },
      ],
    },

    // 18. Text Repeater
    {
      name: 'Text Repeater',
      slug: 'text-repeater',
      shortDesc: 'Repeat text any number of times, with optional numbering',
      longDesc:
        'Repeat a word, sentence or emoji up to 100,000 times, separated by new lines, spaces or a custom separator. Add {n} to number each copy - handy for test data like user1, user2, user3.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        compactInput: true,
        placeholder: 'Hello! (use {n} for a running number)',
        options: [
          field('count', 'Repeat count', 'number', { min: 1, max: 100000, default: 10 }),
          select('separator', 'Separator', SEPARATORS, 'newline'),
          when(field('customSeparator', 'Custom separator', 'text'), 'separator', 'custom'),
          field('startAt', 'First number for {n}', 'number', { default: 1 }),
        ],
      },
      guide: {
        howItWorks: [
          'Your text is repeated the number of times you choose and joined with the separator.',
          'Every {n} in the text is replaced with a running number, starting where you choose.',
          'The output is limited to 5 MB so your browser stays responsive.',
        ],
        requirements: ['Some text to repeat.'],
        tips: [
          'Generate test data: "user{n}@example.com" × 50 gives user1@example.com ... user50@example.com.',
          'Use \\n or \\t in a custom separator for new lines or tabs.',
          'Repeat a long line to test how a layout handles overflow.',
        ],
        limitations: ['Very large results (millions of characters) may be slow to copy or paste into other apps.'],
        privacy: browserOnly,
        examples: [
          { label: 'Emoji line', input: { text: '🎉', count: 20, separator: 'none' } },
          { label: 'Test emails', input: { text: 'user{n}@example.com', count: 10 } },
          { label: 'SQL inserts', input: { text: "INSERT INTO items (id, name) VALUES ({n}, 'Item {n}');", count: 5, startAt: 100 } },
        ],
      },
      faqs: [
        { q: 'How many times can I repeat text?', a: 'Up to 100,000 times, as long as the result stays under 5 MB.' },
        { q: 'How do I number each repetition?', a: 'Write {n} where the number should go, e.g. "Item {n}". Change "First number" to start somewhere other than 1.' },
        { q: 'Can I repeat on one line?', a: 'Choose Space, Comma or Nothing as the separator.' },
        { q: 'Why would I repeat text?', a: 'Common uses are test data, filling layouts during design, practice sheets and fun messages.' },
      ],
    },

    // 19. E-mail Validator
    {
      name: 'E-mail Validator',
      slug: 'email-validator',
      shortDesc: 'Check email addresses for errors, typos and throwaway inboxes',
      longDesc:
        'Validate the format of one or many email addresses and see why invalid ones fail. Also spots likely typos (gmial.com → gmail.com), disposable inboxes, role addresses like info@ and duplicates. Mailboxes are never contacted.',
      type: 'TEXT',
      processorConfig: { module: m, runLabel: 'Validate', hideText: true, placeholder: 'jane@example.com\nnot-an-email\nbob@gmial.com' },
      guide: {
        howItWorks: [
          'Addresses can be one per line or separated by commas or semicolons; "Jane <jane@x.com>" and mailto: forms are understood.',
          'Each address is checked against the email standard: a valid local part, a single @, a proper domain and top-level domain, and length limits.',
          'Valid addresses are also checked for likely typos in popular domains, disposable inbox services, shared role addresses and duplicates.',
        ],
        requirements: ['One or more email addresses.'],
        tips: [
          'Fix "Did you mean" suggestions before importing - typos are the most common reason for bounces.',
          'Role addresses (info@, sales@) are valid but often go to several people and are more likely to mark mail as spam.',
          'For sign-up forms, the only certain check is sending a confirmation email.',
        ],
        limitations: [
          'Format checks cannot tell whether a mailbox exists or accepts mail.',
          'The disposable-domain list covers the most common services, not every one.',
        ],
        privacy: 'Validation happens in your browser; no address is sent anywhere or emailed.',
        examples: [
          { label: 'Mixed list', input: { text: 'jane@example.com\nbad@\nbob@gmial.com\ntest@mailinator.com\ninfo@company.com\nJane@Example.com' } },
          { label: 'Pasted from Outlook', input: { text: 'Jane Doe <jane@example.com>; Bob <bob@hotmial.com>; carol@yaho.com' } },
        ],
      },
      faqs: [
        { q: 'Does this check whether the mailbox exists?', a: 'No. It checks that the address is correctly formed and flags likely problems. Only the receiving mail server knows if a mailbox exists, and many hide that to stop spammers.' },
        { q: 'What is a disposable email address?', a: 'An address from a throwaway inbox service (like Mailinator or 10MinuteMail) that people use to avoid giving their real email. Mail sent there is rarely read.' },
        { q: 'Why is a role address flagged?', a: 'Addresses like info@, support@ or admin@ belong to a team, not a person. They are valid, but marketing to them often hurts deliverability.' },
        { q: 'Are plus addresses valid?', a: 'Yes. jane+news@example.com is valid; Gmail and many others deliver it to jane@example.com, which helps people filter mail.' },
      ],
    },

    // 20. Random Number Generator
    {
      name: 'Random Number Generator',
      slug: 'random-number-generator',
      shortDesc: 'Generate secure random numbers in any range',
      longDesc:
        'Generate one or many secure random numbers between a minimum and maximum - whole or with decimals, with no repeats, excluded values and sorting - plus the sum, average, lowest and highest.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        options: [
          field('min', 'Minimum', 'number', { default: 1 }),
          field('max', 'Maximum', 'number', { default: 100 }),
          field('count', 'How many', 'number', { min: 1, max: 10000, default: 1 }),
          field('decimals', 'Decimal places', 'number', { min: 0, max: 10, default: 0 }),
          field('exclude', 'Exclude these numbers (optional)', 'text', { placeholder: '13, 42' }),
          select('separator', 'Separate with', [['newline', 'New lines'], ['comma', 'Commas'], ['space', 'Spaces']]),
          checkbox('unique', 'No repeats', false),
          checkbox('sort', 'Sort ascending', false),
        ],
      },
      guide: {
        howItWorks: [
          'Numbers come from your browser\'s cryptographically secure generator, using rejection sampling so every value in the range is equally likely.',
          'Both the minimum and maximum can be drawn. With decimals, every step (e.g. 0.01) is equally likely.',
          '"No repeats" draws without replacement; excluded numbers are never drawn.',
          'For several numbers, the sum, average, lowest and highest are shown.',
        ],
        requirements: ['A minimum and maximum. Negative numbers and decimals are allowed.'],
        tips: [
          'Lottery: 6 numbers from 1-49, no repeats, sorted.',
          'Dice: minimum 1, maximum 6; roll several at once with "How many".',
          'Exclude numbers that were already drawn to continue a raffle.',
        ],
        limitations: ['At most 10,000 numbers per run.', 'With "No repeats", you cannot ask for more numbers than exist in the range.'],
        privacy: 'Numbers are generated in your browser.',
        examples: [
          { label: 'Roll 5 dice', input: { min: 1, max: 6, count: 5 } },
          { label: 'Lottery 6 / 49', input: { min: 1, max: 49, count: 6, unique: true, sort: true, separator: 'comma' } },
          { label: 'Decimal prices', input: { min: 5, max: 50, count: 10, decimals: 2 } },
          { label: 'Raffle, skip drawn', input: { min: 1, max: 200, count: 3, unique: true, exclude: '17, 54, 121' } },
        ],
      },
      faqs: [
        { q: 'Are the numbers truly random?', a: 'They come from crypto.getRandomValues, a cryptographically secure source seeded by your operating system - suitable for draws and games, and much better than Math.random.' },
        { q: 'Are the minimum and maximum included?', a: 'Yes. With 1 to 6, both 1 and 6 can come up.' },
        { q: 'How does "No repeats" work?', a: 'Each number can be drawn only once, like drawing balls from a bag. You cannot draw more numbers than the range contains.' },
        { q: 'Can I generate negative or decimal numbers?', a: 'Yes. Set a negative minimum and choose the number of decimal places.' },
      ],
    },
    // Text Compare
    {
      name: 'Text Compare',
      slug: 'text-compare',
      shortDesc: 'Compare two texts and highlight every difference',
      longDesc:
        'Paste two versions of a text, document or code and see exactly what changed - added, removed and changed lines side by side, with the changed words highlighted. Compare by line, word or character, ignore case or spacing, and download the differences as a .diff file.',
      type: 'TEXT',
      featured: true,
      processorConfig: { widget: 'text-compare' },
      guide: {
        howItWorks: [
          'Both texts are split into lines (or words, or characters) and compared with the Myers diff algorithm - the same method used by git and most code review tools - to find the smallest set of changes.',
          'In line mode, a removed line followed by an added line is shown as one changed line, side by side, with the exact words that changed highlighted inside it.',
          'Ignore case and Ignore extra spaces make "Hello  World" and "hello world" count as the same, which is handy for copy-pasted text.',
          'The counts show how many lines (or words) were added, removed, changed and unchanged, plus an overall similarity percentage.',
          'Copy diff gives a standard unified diff (patch) you can paste into an email, a ticket or apply with git.',
        ],
        requirements: ['Two texts to compare: paste them, type them, or open a text file on each side (code, CSV, JSON, Markdown and other plain-text files).'],
        tips: [
          'Use Lines for code, lists, CSV and configuration files; Words for prose and documents; Characters to spot a single typo or a changed digit.',
          'Turn on Ignore extra spaces when one version was re-indented or copied from a PDF or email.',
          'Swap the two sides to see the change in the other direction.',
          'The comparison updates as you type, so you can fix differences and watch them disappear.',
        ],
        limitations: [
          'Only plain text is compared. For Word or PDF files, copy the text out of the document first - formatting differences are not detected.',
          'Very large texts are compared by line only (word and character comparisons are limited to keep your browser responsive).',
          'Moved blocks are shown as removed in one place and added in another.',
        ],
        privacy: 'Both texts are compared in your browser and never uploaded - safe for contracts, code and other private documents.',
        examples: [
          {
            label: 'Code change',
            input: {
              original: 'function total(items) {\n  let sum = 0;\n  for (const item of items) {\n    sum += item.price;\n  }\n  return sum;\n}',
              changed: 'function total(items, taxRate = 0) {\n  let sum = 0;\n  for (const item of items) {\n    sum += item.price * item.quantity;\n  }\n  return sum * (1 + taxRate);\n}',
            },
          },
          {
            label: 'Edited paragraph (words)',
            input: {
              original: 'Our store opens at 9am on weekdays and closes at 6pm. Deliveries are free for orders over $50.',
              changed: 'Our store opens at 8am on weekdays and closes at 7pm. Deliveries are free for orders over $40, and returns are always free.',
              mode: 'word',
            },
          },
          {
            label: 'Find a typo (characters)',
            input: { original: 'Recieve the package at the adress below.', changed: 'Receive the package at the address below.', mode: 'char' },
          },
          {
            label: 'Lists (ignore case and spaces)',
            input: { original: 'Apples\nbananas\n  Cherries\nDates', changed: 'apples\nBananas\ncherries\nElderberries\nDates', ignoreCase: true, ignoreWhitespace: true },
          },
        ],
      },
      faqs: [
        { q: 'How do I compare two texts for differences?', a: 'Paste the original on the left and the new version on the right. Differences appear instantly below: green for added, red for removed and amber for changed lines, with the changed words highlighted.' },
        { q: 'Can I compare two files?', a: 'Yes - use "Open file" above each box to load a plain-text file (code, CSV, JSON, Markdown, logs and so on). The files are read by your browser and never uploaded.' },
        { q: 'What is the difference between Lines, Words and Characters?', a: 'They set how finely the texts are compared. Lines is best for code and lists, Words for documents and sentences, and Characters to find tiny differences like a single wrong letter or digit.' },
        { q: 'What is a .diff (unified diff) file?', a: 'A standard text format that lists changes with - for removed and + for added lines, plus a few lines of context. Developers use it to share and apply changes, for example with git apply or patch.' },
        { q: 'Is this a plagiarism checker?', a: 'No. It compares two texts you provide. A plagiarism checker searches the web or a database for matching text, which this tool does not do.' },
      ],
    },

    // Lorem Ipsum Generator
    {
      name: 'Lorem Ipsum Generator',
      slug: 'lorem-ipsum-generator',
      shortDesc: 'Generate placeholder text in paragraphs, sentences, words or lists',
      longDesc:
        'Create lorem ipsum dummy text for designs, mock-ups and test pages: choose how many paragraphs, sentences, words or list items you need, and get plain text, HTML or Markdown ready to paste.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Generate',
        options: [
          field('count', 'How many', 'number', { min: 1, max: 1000, default: 3 }),
          select('unit', 'Of', [['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words'], ['list', 'List items']]),
          select('format', 'Format', [['plain', 'Plain text'], ['html', 'HTML (<p> / <ul>)'], ['markdown', 'Markdown']]),
          checkbox('startWithLorem', 'Start with "Lorem ipsum dolor sit amet…"', true),
        ],
      },
      guide: {
        howItWorks: [
          'Words are picked at random from the classic lorem ipsum vocabulary, which comes from Cicero\'s "De finibus bonorum et malorum", written in 45 BC.',
          'Sentences get 6-16 words with an occasional comma, and paragraphs get 4-8 sentences, so the text has a natural rhythm and line length.',
          'With "Start with Lorem ipsum", the text begins with the familiar opening that everyone recognises as placeholder text.',
          'HTML wraps paragraphs in <p> tags and lists in <ul><li>; Markdown separates paragraphs with blank lines and lists with dashes.',
        ],
        requirements: ['Just choose how much text you need. Nothing to type.'],
        tips: [
          'Use placeholder text to judge typography and layout without readers getting distracted by the words.',
          'Pick Words when you need an exact length, for example to test a 160-character limit.',
          'Choose HTML to paste straight into a page template or CMS source view.',
          'Replace all placeholder text before you publish - search engines and readers notice it.',
        ],
        limitations: ['The text is meaningless Latin-like filler, not real Latin sentences.', 'Up to 1,000 words, sentences or list items, or 200 paragraphs, at a time.'],
        privacy: 'The text is generated in your browser.',
        examples: [
          { label: '3 paragraphs', input: { count: 3, unit: 'paragraphs' } },
          { label: '50 words', input: { count: 50, unit: 'words' } },
          { label: 'HTML list of 5', input: { count: 5, unit: 'list', format: 'html' } },
          { label: '2 paragraphs, Markdown', input: { count: 2, unit: 'paragraphs', format: 'markdown', startWithLorem: false } },
        ],
      },
      faqs: [
        { q: 'What is lorem ipsum?', a: 'Scrambled Latin filler text used by designers and printers since the 1500s to show how a layout will look before the real content is ready. It comes from a work by Cicero written in 45 BC.' },
        { q: 'What does lorem ipsum mean?', a: 'Nothing on purpose - the words are altered and shuffled Latin, so readers focus on the design instead of the meaning. "Dolorem ipsum" in the original means roughly "pain itself".' },
        { q: 'Can I use lorem ipsum commercially?', a: 'Yes. The text is centuries old and in the public domain, so you can use it anywhere for free.' },
        { q: 'Why use placeholder text instead of real text?', a: 'It lets you judge fonts, spacing and layout early, and avoids people reviewing draft wording when you want feedback on the design.' },
      ],
    },
  ],
};
