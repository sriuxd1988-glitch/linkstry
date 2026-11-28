import { CatalogCategory, checkbox, field, select, when } from './types';

/**
 * Text & Encoding category: 16 tools, each with a full guide, examples and FAQs.
 * Everything runs in the browser (module "encoding").
 */

const m = 'encoding';
const BROWSER_PRIVACY = 'Everything happens in your browser - the text you enter is never uploaded.';

const rotOptions = [
  select('variant', 'Variant', [
    ['rot13', 'ROT13 - letters only'],
    ['rot18', 'ROT18 - letters and digits'],
    ['rot47', 'ROT47 - all printable ASCII'],
  ]),
];

const wrapField = field('wrap', 'Wrap lines at (0 = no wrapping)', 'number', { min: 0, max: 1000, default: 0, placeholder: '76 for email (MIME)' });

export const encodingCatalog: CatalogCategory = {
  category: 'encoding-text-unicode',
  tools: [
    // 1. Base64 Encode/Decode
    {
      name: 'Base64 Encode/Decode',
      slug: 'base64-encode-decode',
      shortDesc: 'Encode text to Base64 or decode Base64 back to text',
      longDesc:
        'Encode text as Base64 (standard or URL-safe) or decode Base64 back to text. Decoding also recognises images, PDFs and other files hidden in Base64 and previews images.',
      type: 'TEXT',
      featured: true,
      processorConfig: {
        module: m,
        operations: ['encode', 'decode'],
        options: [when(checkbox('urlSafe', 'URL-safe output (- and _, no padding)'), 'operation', 'encode'), when(wrapField, 'operation', 'encode')],
      },
      guide: {
        howItWorks: [
          'Encode: your text is converted to UTF-8 bytes, then every 3 bytes (24 bits) are split into four 6-bit groups, each written as one of 64 characters (A-Z, a-z, 0-9, + and /). "=" pads the end.',
          'Decode: the reverse - each Base64 character is turned back into 6 bits, and the bytes are read as UTF-8 text.',
          'If the decoded bytes are not text, we identify the file type from its first bytes (PNG, JPEG, PDF, ZIP…) and show images as a preview.',
        ],
        requirements: [
          'To encode: any text, including emoji and accented characters.',
          'To decode: Base64 text. Spaces and line breaks are ignored, missing "=" padding is added, and URL-safe Base64 and data: URLs are accepted.',
        ],
        tips: [
          'Base64 makes data about 33% larger - it is for transporting bytes safely through text-only channels, not for saving space.',
          'Use URL-safe output for tokens in URLs and filenames (JWTs use it).',
          'Wrap at 76 characters when pasting into email (MIME) messages.',
        ],
        limitations: ['Base64 is encoding, not encryption: anyone can decode it. Never use it to hide passwords or secrets.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Encode "Hello, World! 👋"', input: { operation: 'encode', text: 'Hello, World! 👋' } },
          { label: 'Decode SGVsbG8gV29ybGQ=', input: { operation: 'decode', text: 'SGVsbG8gV29ybGQ=' } },
          { label: 'Decode a tiny PNG image', input: { operation: 'decode', text: 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAJklEQVR4nGP8z8Dwn4EIwESMolGFowqpoxAAZu4CDkX0fLQAAAAASUVORK5CYII=' } },
        ],
      },
      faqs: [
        { q: 'What is Base64 used for?', a: 'Sending binary data (images, files, keys) through systems that only handle text: email attachments, data: URLs in HTML/CSS, JSON APIs, JWT tokens and basic HTTP authentication headers.' },
        { q: 'Is Base64 secure?', a: 'No. It is a reversible encoding with no key - anyone can decode it instantly. Use real encryption to protect data.' },
        { q: 'Why does my output end with "=" or "=="?', a: 'Base64 works in blocks of 3 bytes. When the input length is not a multiple of 3, "=" padding fills the last block so the output length is a multiple of 4.' },
      ],
    },

    // 2. URL Encoder/Decoder (two-way suite)
    {
      name: 'URL Encoder / Decoder (Suite)',
      slug: 'url-encoder-decoder',
      shortDesc: 'Two-way encoder and decoder with query parameters table',
      longDesc: 'Percent-encode text for safe use in URLs, or decode %XX sequences back to readable text - including double-encoded URLs - with query parameters listed as a table.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        operations: ['encode', 'decode'],
        options: [
          when(select('mode', 'Encode as', [['component', 'Query value / path segment'], ['full', 'Full URL (keep :/?&=)']]), 'operation', 'encode'),
          when(checkbox('spaceAsPlus', 'Encode spaces as + (HTML forms)'), 'operation', 'encode'),
          when(checkbox('decodeAll', 'Decode repeatedly (double-encoded URLs)', true), 'operation', 'decode'),
        ],
      },
      guide: {
        howItWorks: [
          'Encode: characters that have special meaning in URLs (space, &, =, ?, /, #…) and all non-ASCII characters are converted to UTF-8 bytes, each written as % followed by two hex digits.',
          'Decode: every %XX sequence is turned back into its byte, and the bytes are read as UTF-8. "+" is treated as a space, as in HTML form data.',
          'With "Decode repeatedly", text encoded several times (e.g. %2520) is decoded until nothing changes. Query parameters in the result are listed in a table.',
        ],
        requirements: ['Any text or URL. For decoding, every % must be followed by two hexadecimal digits.'],
        tips: [
          '"Query value" encoding is right for a single parameter value; "Full URL" keeps the URL structure (: / ? & =) intact.',
          'Seeing %2520 in a URL? It was encoded twice (%25 is the percent sign itself).',
        ],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Encode a search query', input: { operation: 'encode', text: 'café & crème brûlée' } },
          { label: 'Decode a URL', input: { operation: 'decode', text: 'https://example.com/search?q=caf%C3%A9%20%26%20cr%C3%A8me&lang=fr' } },
          { label: 'Double-encoded', input: { operation: 'decode', text: 'hello%2520world%253F' } },
        ],
      },
      faqs: [
        { q: 'Why do URLs need encoding?', a: 'URLs may only contain a limited set of ASCII characters, and some characters (? & = / #) have special meanings. Encoding lets you include spaces, symbols and other languages without breaking the URL.' },
        { q: 'Should a space be %20 or +?', a: 'Both mean a space in query strings submitted by HTML forms. In paths, only %20 is correct. When unsure, use %20.' },
      ],
    },

    // 3. HTML Entity Encode
    {
      name: 'HTML Entity Encode',
      slug: 'html-entity-encode',
      shortDesc: 'Escape text into HTML entities',
      longDesc: 'Convert characters such as <, >, & and quotes into HTML entities so text displays literally in a web page - optionally encoding accented letters, symbols and emoji too.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('mode', 'What to encode', [
            ['special', 'Only HTML special characters (& < > " \')'],
            ['named', 'Also non-ASCII, using names (&eacute;)'],
            ['numeric', 'Also non-ASCII, using numbers (&#xE9;)'],
            ['everything', 'Every character (numeric)'],
          ]),
        ],
      },
      guide: {
        howItWorks: [
          'The text is scanned character by character.',
          'HTML special characters are always replaced: & → &amp;, < → &lt;, > → &gt;, " → &quot;, \' → &#x27;.',
          'Depending on the mode, accented letters, symbols and emoji are also replaced - by a named entity where one exists (© → &copy;) or by their Unicode number (&#xA9;).',
        ],
        requirements: ['Any text or HTML code you want to show as plain text on a page.'],
        tips: [
          'To show code samples on a web page, encode them first - otherwise the browser treats them as real HTML.',
          'Escaping user input before inserting it into HTML is a basic defence against cross-site scripting (XSS).',
          'Modern pages served as UTF-8 do not need non-ASCII characters encoded - use "Only HTML special characters" unless an old system requires it.',
        ],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'HTML code', input: { text: '<a href="/page?x=1&y=2">Click</a>' } },
          { label: 'Accented text (named)', input: { text: 'Café © 2026 — naïve résumé', mode: 'named' } },
          { label: 'Emoji (numeric)', input: { text: 'I ❤️ HTML 🎉', mode: 'numeric' } },
        ],
      },
      faqs: [
        { q: 'What are HTML entities?', a: 'Codes that represent characters in HTML: named ones like &amp;copy; or numeric ones like &amp;#169;. Browsers display them as the character instead of interpreting it as code.' },
        { q: 'Does encoding stop XSS attacks?', a: 'Escaping < > & " \' when inserting text into HTML content is an essential part of preventing XSS, but attributes, URLs and JavaScript contexts need their own escaping rules.' },
      ],
    },

    // 4. HTML Entity Decode
    {
      name: 'HTML Entity Decode',
      slug: 'html-entity-decode',
      shortDesc: 'Convert HTML entities back to characters',
      longDesc: 'Decode named (&copy;), decimal (&#169;) and hex (&#xA9;) HTML entities into readable text - including double-encoded text like &amp;lt;.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        placeholder: '&lt;p&gt;Caf&eacute; &amp; cr&#232;me&lt;/p&gt;',
        options: [checkbox('repeat', 'Decode repeatedly (double-encoded text)', true)],
      },
      guide: {
        howItWorks: [
          'Every entity in the text is found: named (&eacute;), decimal (&#233;) and hexadecimal (&#xE9;).',
          'Each is replaced with the character it stands for, using the full list of over 2,000 HTML named entities.',
          'If "Decode repeatedly" is on and the result still contains entities (e.g. &amp;lt; → &lt; → <), decoding runs again, up to 5 times.',
        ],
        requirements: ['Text containing HTML entities, e.g. copied from page source, an RSS feed or a database.'],
        tips: ['Text full of &amp;amp; usually means it was escaped twice somewhere in your pipeline - fix the double escaping at the source.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Escaped HTML', input: { text: '&lt;p class=&quot;intro&quot;&gt;Hello &amp; welcome&lt;/p&gt;' } },
          { label: 'Named + numeric', input: { text: 'Caf&eacute; &copy; 2026 &#8211; &#x1F600;' } },
          { label: 'Double-encoded', input: { text: '&amp;lt;b&amp;gt;bold&amp;lt;/b&amp;gt;' } },
        ],
      },
      faqs: [
        { q: 'Why do I see &amp;amp; in my text?', a: 'The text was HTML-escaped twice. Decoding once gives &amp;, decoding again gives &. Keep "Decode repeatedly" on to fix it in one step.' },
      ],
    },

    // 5. URL Encoder
    {
      name: 'URL Encoder',
      slug: 'url-encoder',
      shortDesc: 'Percent-encode text, query strings, and paths for URLs',
      longDesc: 'Encode text so it can be safely used in a URL query string or path - with options for form-style "+" spaces and encoding a list line by line.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [
          select('mode', 'Encode as', [['component', 'Query value / path segment'], ['full', 'Full URL (keep :/?&=)']]),
          checkbox('spaceAsPlus', 'Encode spaces as + (HTML forms)'),
          checkbox('perLine', 'Encode each line separately'),
        ],
      },
      guide: {
        howItWorks: [
          'Each character is checked against the set of characters allowed unencoded in URLs (letters, digits and - _ . ~).',
          'Everything else is converted to its UTF-8 bytes, each written as % plus two hex digits: a space becomes %20, é becomes %C3%A9.',
          '"Full URL" mode leaves URL structure characters (: / ? # & =) alone so a whole address stays valid.',
        ],
        requirements: ['The text, value or URL you want to put in a link.'],
        tips: ['Encode each query parameter value separately, then join them with & - encoding the whole query string would also encode the & and = separators.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Query value', input: { text: 'name=John Smith & co' } },
          { label: 'Full URL with spaces', input: { text: 'https://example.com/my files/report 2026.pdf', mode: 'full' } },
          { label: 'Form style (+)', input: { text: 'hello world', spaceAsPlus: true } },
        ],
      },
      faqs: [{ q: 'What is the difference between the two modes?', a: '"Query value" (encodeURIComponent) encodes everything except letters, digits and - _ . ! ~ * \' ( ). "Full URL" (encodeURI) additionally keeps : / ? # [ ] @ & = + $ , so the URL structure is preserved.' }],
    },

    // 6. URL Decoder
    {
      name: 'URL Decoder',
      slug: 'url-decoder',
      shortDesc: 'Decode %XX sequences back to readable text and query params',
      longDesc: 'Turn percent-encoded URL text (%20, %3D, %C3%A9…) back into readable characters, unwrap double encoding, and see the query parameters as a table.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [checkbox('plusAsSpace', 'Treat + as a space', true), checkbox('decodeAll', 'Decode repeatedly (double-encoded URLs)', true)],
      },
      guide: {
        howItWorks: [
          'Every %XX sequence is converted back to the byte it represents, and the bytes are read as UTF-8 text.',
          '"+" is turned into a space, as used by HTML form submissions (turn this off if your text contains real plus signs).',
          'If the result still contains encoded sequences, it is decoded again (up to 5 times) and the number of passes is shown.',
          'Any query string in the result is split into a parameter/value table.',
        ],
        requirements: ['Percent-encoded text or a URL. Each % must be followed by two hexadecimal digits.'],
        tips: ['Tracking links often wrap the real destination in an encoded "url=" parameter - decode them to see where they really go.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Encoded search URL', input: { text: 'https://www.google.com/search?q=caf%C3%A9+near+me&hl=en' } },
          { label: 'Double-encoded', input: { text: 'hello%2520world%253F' } },
          { label: 'Tracking redirect', input: { text: 'https://example.com/redirect?url=https%3A%2F%2Fshop.example%2Fitem%3Fid%3D42%26ref%3Dmail' } },
        ],
      },
      faqs: [{ q: 'Why does decoding fail with "malformed % escape sequence"?', a: 'A % sign is not followed by two hex digits (for example "100%" or "%G1"). Real percent signs must be encoded as %25.' }],
    },

    // 7. Text To Binary
    {
      name: 'Text To Binary',
      slug: 'text-to-binary',
      shortDesc: 'Convert text to binary, hex, octal or decimal bytes',
      longDesc: 'Convert any text - including emoji and accented letters - into binary (or hex, octal or decimal) using UTF-8, with a character-by-character breakdown.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        textFirst: true,
        options: [
          select('format', 'Output', [['binary', 'Binary (01001000)'], ['hex', 'Hexadecimal (48)'], ['octal', 'Octal (110)'], ['decimal', 'Decimal (72)']]),
          select('separator', 'Separate bytes with', [['space', 'Space'], ['none', 'Nothing'], ['newline', 'New line']]),
        ],
      },
      guide: {
        howItWorks: [
          'Each character is converted to its Unicode code point (e.g. "H" is U+0048).',
          'The code point is encoded as UTF-8: 1 byte for basic Latin letters, 2-4 bytes for accented letters, other alphabets and emoji.',
          'Each byte is written as 8 binary digits (or in hex, octal or decimal). The table below shows the breakdown for every character.',
        ],
        requirements: ['Any text.'],
        tips: ['Emoji take 4 bytes (32 bits) each, which is why they make binary output much longer.', 'Use hex output to compare with what you see in a hex editor or network capture.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hi"', input: { text: 'Hi' } },
          { label: 'Emoji in hex', input: { text: 'Hello 👋', format: 'hex' } },
          { label: 'Accented letters', input: { text: 'café', format: 'binary' } },
        ],
      },
      faqs: [
        { q: 'Why does "é" become 16 bits?', a: 'In UTF-8, characters beyond basic ASCII need more than one byte. "é" (U+00E9) is stored as two bytes: 11000011 10101001.' },
        { q: 'What is the difference between ASCII and UTF-8?', a: 'ASCII covers 128 characters in 7 bits. UTF-8 is backwards compatible with ASCII and extends it to all of Unicode using 1 to 4 bytes per character.' },
      ],
    },

    // 8. Binary to Text
    {
      name: 'Binary to Text',
      slug: 'binary-to-text',
      shortDesc: 'Convert binary back into readable text',
      longDesc: 'Decode 8-bit binary (UTF-8) into text. Spaces, line breaks and 0b prefixes between bytes are ignored.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: '01001000 01101001' },
      guide: {
        howItWorks: [
          'All characters other than 0 and 1 are removed (spaces, line breaks, 0b prefixes).',
          'The bits are split into groups of 8 - one byte each.',
          'The bytes are decoded as UTF-8 text. If they do not form valid UTF-8, you get a clear error rather than garbled output.',
        ],
        requirements: ['Binary digits whose total count is a multiple of 8 (for example 01001000 01101001).'],
        tips: ['Got an error about a multiple of 8? A digit is missing or extra somewhere - each byte must have exactly eight bits.'],
        limitations: ['7-bit ASCII binary (groups of 7) is not supported - pad each group to 8 bits first.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hi"', input: { text: '01001000 01101001' } },
          { label: 'With 0b prefixes', input: { text: '0b01001111 0b01001011' } },
          { label: 'Emoji bytes', input: { text: '11110000 10011111 10010001 10001011' } },
        ],
      },
      faqs: [{ q: 'Why does it say the bytes are not valid UTF-8?', a: 'Multi-byte UTF-8 characters follow strict bit patterns. A single wrong bit, or bytes from a different encoding (like Latin-1), breaks the pattern.' }],
    },

    // 9. Text to Base64
    {
      name: 'Text to Base64',
      slug: 'text-to-base64',
      shortDesc: 'Encode text as Base64',
      longDesc: 'Encode any text (UTF-8) as standard or URL-safe Base64, optionally wrapped into lines for email.',
      type: 'TEXT',
      processorConfig: { module: m, options: [checkbox('urlSafe', 'URL-safe (- and _ instead of + and /, no padding)'), wrapField] },
      guide: {
        howItWorks: [
          'Your text is converted to UTF-8 bytes.',
          'Every 3 bytes (24 bits) become four Base64 characters, each representing 6 bits.',
          '"=" padding completes the last group; URL-safe mode swaps + and / for - and _ and drops the padding.',
        ],
        requirements: ['Any text.'],
        tips: ['The output is always about 4/3 the size of the input bytes.', 'Wrap at 76 characters for email (MIME); leave unwrapped for APIs, JSON and data: URLs.'],
        limitations: ['Base64 is not encryption - anyone can decode it.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Simple text', input: { text: 'Hello, World!' } },
          { label: 'Basic auth header value', input: { text: 'username:password' } },
          { label: 'URL-safe', input: { text: 'subjects?_d=1&x=ÿ', urlSafe: true } },
        ],
      },
      faqs: [{ q: 'How is this used for HTTP Basic authentication?', a: 'The header is "Authorization: Basic " followed by Base64 of "username:password". That is easy to decode, so Basic auth must only be used over HTTPS.' }],
    },

    // 10. Base64 To Text
    {
      name: 'Base64 To Text',
      slug: 'base64-to-text',
      shortDesc: 'Decode Base64 into text - or detect and preview files',
      longDesc: 'Decode standard or URL-safe Base64 (and data: URLs) back into text. If the content is a file, the type is detected and images are previewed.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: 'SGVsbG8gd29ybGQ=' },
      guide: {
        howItWorks: [
          'Whitespace is removed, URL-safe characters are normalised, a data: URL prefix is stripped and missing padding is added.',
          'Each group of 4 characters is decoded back into 3 bytes.',
          'If the bytes are valid UTF-8 text, the text is shown. Otherwise the file type is identified from its first bytes ("magic numbers") and images are displayed.',
        ],
        requirements: ['Base64 text (standard or URL-safe) or a data:…;base64, URL.'],
        tips: ['Decoding a JWT? Paste just the middle part (between the two dots) to read its payload.'],
        limitations: ['Non-image files are identified and shown as a hex preview, but not offered as a download.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Text', input: { text: 'SGVsbG8sIOS4lueVjCEg8J+Riw==' } },
          { label: 'JWT payload', input: { text: 'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkphbmUgRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ' } },
          { label: 'Image data URL', input: { text: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAJklEQVR4nGP8z8Dwn4EIwESMolGFowqpoxAAZu4CDkX0fLQAAAAASUVORK5CYII=' } },
        ],
      },
      faqs: [
        { q: 'Why is the result garbled?', a: 'The Base64 probably holds binary data or text in a non-UTF-8 encoding. This tool detects common file types; for other binary data you will see a hex preview instead.' },
        { q: 'What is URL-safe Base64?', a: 'A variant that uses - and _ instead of + and / (which have special meanings in URLs) and usually drops the = padding. It is used in JWTs and many web APIs.' },
      ],
    },

    // 11. ROT13 Encoder
    {
      name: 'ROT13 Encoder',
      slug: 'rot13-encoder',
      shortDesc: 'Encode text with ROT13, ROT18 or ROT47',
      longDesc: 'Hide spoilers and puzzle answers with the ROT13 letter-rotation cipher, or use ROT18 (letters and digits) and ROT47 (all printable characters).',
      type: 'TEXT',
      processorConfig: { module: m, options: rotOptions },
      guide: {
        howItWorks: [
          'ROT13 shifts every letter 13 places along the alphabet: A→N, B→O, … N→A. Case is kept and other characters are unchanged.',
          'Because the alphabet has 26 letters, shifting by 13 twice returns the original - the same operation encodes and decodes.',
          'ROT18 also rotates digits by 5; ROT47 rotates all 94 printable ASCII characters (letters, digits and symbols) by 47.',
        ],
        requirements: ['Any text. ROT13 only changes the English letters A-Z.'],
        tips: ['ROT13 is used on forums to hide spoilers and puzzle solutions - not for security.'],
        limitations: ['It offers no protection at all: anyone can reverse it instantly. Accented and non-Latin letters are left unchanged.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Hello, World!', input: { text: 'Hello, World!' } },
          { label: 'ROT18 with digits', input: { text: 'Meet at 10:30 at gate 4', variant: 'rot18' } },
          { label: 'ROT47', input: { text: 'Password: hunter2!', variant: 'rot47' } },
        ],
      },
      faqs: [{ q: 'Is ROT13 encryption?', a: 'Technically it is a Caesar cipher, but it has no key and is trivially reversible, so it provides no security. It is only meant to stop people reading something by accident.' }],
    },

    // 12. ROT13 Decoder
    {
      name: 'ROT13 Decoder',
      slug: 'rot13-decoder',
      shortDesc: 'Decode ROT13, ROT18 or ROT47 text',
      longDesc: 'Reveal ROT13 (or ROT18/ROT47) encoded spoilers and puzzle answers. These ciphers are their own inverse, so decoding is the same operation as encoding.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: 'Uryyb, Jbeyq!', options: rotOptions },
      guide: {
        howItWorks: [
          'Each letter is shifted 13 places back along the alphabet - which is the same as shifting it 13 places forward, since 13 + 13 = 26.',
          'ROT18 also shifts digits by 5; ROT47 shifts all printable ASCII characters by 47.',
          'Pick the same variant that was used to encode the text.',
        ],
        requirements: ['Text encoded with ROT13, ROT18 or ROT47.'],
        tips: ['If the output still looks scrambled, try another variant - text with scrambled symbols and digits is usually ROT47.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Uryyb, Jbeyq!', input: { text: 'Uryyb, Jbeyq!' } },
          { label: 'ROT47 text', input: { text: 'w6==@[ (@C=5P', variant: 'rot47' } },
        ],
      },
      faqs: [{ q: 'Why are there separate encoder and decoder tools?', a: 'For convenience - ROT13, ROT18 and ROT47 are symmetric, so both tools perform exactly the same transformation.' }],
    },

    // 13. Unicode to Punycode
    {
      name: 'Unicode to Punycode',
      slug: 'unicode-to-punycode',
      shortDesc: 'Convert international domain names to Punycode',
      longDesc: 'Convert internationalised domain names (IDN) such as münchen.de into their ASCII Punycode form (xn--mnchen-3ya.de) - in plain domains, URLs or email addresses - and spot look-alike domains.',
      type: 'TEXT',
      processorConfig: { module: m, hideText: true, placeholder: 'münchen.de\nhttps://bücher.example/shop\ninfo@例え.テスト', compactInput: true },
      guide: {
        howItWorks: [
          'Each line is checked for a URL or email address; only the domain part is converted.',
          'The domain is split into labels at the dots. Labels that are plain ASCII are kept as they are.',
          'Labels with other characters are lowercased and encoded with the Punycode algorithm (RFC 3492), then prefixed with "xn--".',
          'We also warn when a label mixes alphabets, such as Latin and Cyrillic - a common trick in phishing domains.',
        ],
        requirements: ['One or more domain names, URLs or email addresses, one per line.'],
        tips: [
          'DNS only understands ASCII, so every international domain is stored and looked up in its Punycode form.',
          'Use this when configuring DNS records, SSL certificates or server settings that do not accept Unicode.',
        ],
        limitations: ['This applies Punycode encoding; it does not apply every IDNA 2008 validation rule, so a converted domain is not guaranteed to be registrable.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'münchen.de', input: { text: 'münchen.de' } },
          { label: 'URL and email', input: { text: 'https://bücher.example/shop?id=1\ninfo@例え.テスト' } },
          { label: 'Look-alike domain', input: { text: 'аpple.com' } },
        ],
      },
      faqs: [
        { q: 'What is Punycode?', a: 'A way to represent Unicode characters using only the letters, digits and hyphens allowed in DNS. Browsers convert international domains to Punycode behind the scenes.' },
        { q: 'What is a homograph (look-alike) attack?', a: 'Registering a domain using letters from another alphabet that look identical - like Cyrillic "а" instead of Latin "a" in "аpple.com". The Punycode form (xn--pple-43d.com) reveals the difference.' },
      ],
    },

    // 14. Punycode to Unicode
    {
      name: 'Punycode to Unicode',
      slug: 'punycode-to-unicode',
      shortDesc: 'Convert Punycode domains back to Unicode',
      longDesc: 'Decode xn-- Punycode domain names into readable international characters - in plain domains, URLs or email addresses - with a warning for look-alike domains.',
      type: 'TEXT',
      processorConfig: { module: m, hideText: true, placeholder: 'xn--mnchen-3ya.de', compactInput: true },
      guide: {
        howItWorks: [
          'Each line is checked for a URL or email address; only the domain part is converted.',
          'Labels starting with "xn--" are decoded with the Punycode algorithm (RFC 3492) back to Unicode characters. Other labels are kept.',
          'Decoded labels that mix alphabets (e.g. Latin with Cyrillic) are flagged as possible look-alike domains.',
        ],
        requirements: ['One or more domains, URLs or email addresses containing xn-- labels, one per line.'],
        tips: ['See an xn-- domain in an email link? Decode it to see what it really spells before clicking.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'xn--mnchen-3ya.de', input: { text: 'xn--mnchen-3ya.de' } },
          { label: 'Japanese domain', input: { text: 'xn--r8jz45g.xn--zckzah' } },
          { label: 'Suspicious link', input: { text: 'https://xn--pple-43d.com/login' } },
        ],
      },
      faqs: [{ q: 'Why does my browser show xn-- instead of the real name?', a: 'Browsers show the Punycode form when a domain mixes scripts or looks suspicious, to protect against look-alike phishing domains.' }],
    },

    // 15. Encode Quoted Printable
    {
      name: 'Encode Quoted Printable',
      slug: 'quoted-printable-encode',
      shortDesc: 'Encode text as quoted-printable for email bodies or headers',
      longDesc: 'Encode text using quoted-printable (RFC 2045) for email bodies, or as RFC 2047 "encoded words" (=?UTF-8?Q?…?=) for email subject lines and headers.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        options: [select('mode', 'Encode for', [['body', 'Email body (RFC 2045)'], ['header', 'Email header / subject (RFC 2047)']])],
      },
      guide: {
        howItWorks: [
          'Text is converted to UTF-8 bytes.',
          'Printable ASCII characters stay as they are; everything else (accented letters, emoji, "=") becomes = followed by two hex digits, e.g. é → =C3=A9.',
          'Body mode keeps lines at most 76 characters long by adding "soft" line breaks (a line ending in =).',
          'Header mode produces encoded words like =?UTF-8?Q?Caf=C3=A9?=, with spaces written as underscores.',
        ],
        requirements: ['The email text or subject line to encode.'],
        tips: ['Quoted-printable is efficient for mostly-English text; for mostly non-Latin text, Base64 is shorter.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Email body', input: { text: 'Café prices = €3.50 today. Ünïcödé text stays readable.' } },
          { label: 'Subject line', input: { text: 'Résumé for the café job ☕', mode: 'header' } },
        ],
      },
      faqs: [{ q: 'Where is quoted-printable used?', a: 'In email (MIME). It keeps mostly-ASCII text readable in the raw message while safely carrying other characters through mail systems that only handle 7-bit ASCII.' }],
    },

    // 16. Decode Quoted Printable
    {
      name: 'Decode Quoted Printable',
      slug: 'quoted-printable-decode',
      shortDesc: 'Decode quoted-printable email bodies and headers',
      longDesc: 'Decode quoted-printable text (=C3=A9, soft line breaks) from raw email, and RFC 2047 encoded words (=?UTF-8?Q?…?= or ?B?) in subject lines - the format is detected automatically.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: 'Caf=C3=A9 au lait =E2=98=95' },
      guide: {
        howItWorks: [
          'We detect the format: email headers contain encoded words like =?UTF-8?Q?…?=, bodies contain =XX escapes and soft line breaks.',
          'Body: soft line breaks (= at the end of a line) are removed, then each =XX is turned back into its byte and the bytes are read as UTF-8.',
          'Header: each encoded word is decoded using its own character set (UTF-8, ISO-8859-1…) and Q (quoted) or B (Base64) encoding.',
        ],
        requirements: ['Quoted-printable text from an email source ("Show original" / "View source" in your mail app).'],
        tips: ['In Gmail use "Show original", in Outlook "View message source", to get the raw encoded text.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: 'Email body', input: { text: 'Caf=C3=A9 prices =3D =E2=82=AC3.50 today. This line is long and has a soft=\r\n line break.' } },
          { label: 'Subject (Q)', input: { text: '=?UTF-8?Q?R=C3=A9sum=C3=A9_for_the_caf=C3=A9_job_=E2=98=95?=' } },
          { label: 'Subject (Base64)', input: { text: '=?UTF-8?B?SGVsbG8g8J+Riw==?=' } },
        ],
      },
      faqs: [{ q: 'What does a trailing = on a line mean?', a: 'It is a "soft line break": the line was split only to keep it under 76 characters. Decoding joins the lines back together.' }],
    },
    // Number Base Converter
    {
      name: 'Number Base Converter',
      slug: 'number-base-converter',
      shortDesc: 'Convert numbers between binary, octal, decimal, hex and any base',
      longDesc:
        'Convert whole numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36 - all at once, for one number or a whole list. Handles huge numbers exactly, reads 0x/0b/0o prefixes, and shows negative numbers in two\'s complement.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        compactInput: true,
        textFirst: true,
        inputLabel: 'Number(s) - one per line',
        placeholder: '255\n0xFF\n0b11111111',
        options: [
          select('fromBase', 'Input base', [['auto', 'Detect (0x hex, 0b binary, 0o octal, else decimal)'], ['10', 'Decimal (10)'], ['2', 'Binary (2)'], ['8', 'Octal (8)'], ['16', 'Hexadecimal (16)'], ['custom', 'Other base...']]),
          when(field('customFrom', 'Input base (2-36)', 'number', { min: 2, max: 36, default: 36 }), 'fromBase', 'custom'),
          select('toBase', 'Convert to', [['2', 'Binary (2)'], ['8', 'Octal (8)'], ['10', 'Decimal (10)'], ['16', 'Hexadecimal (16)'], ['custom', 'Other base...']]),
          when(field('customTo', 'Output base (2-36)', 'number', { min: 2, max: 36, default: 36 }), 'toBase', 'custom'),
          select('width', 'Negative numbers', [['none', 'With a minus sign'], ['8', "Two's complement, 8-bit"], ['16', "Two's complement, 16-bit"], ['32', "Two's complement, 32-bit"], ['64', "Two's complement, 64-bit"]]),
          checkbox('group', 'Group digits (1101 0110, FF 00)', true),
          checkbox('upper', 'Uppercase hex letters', true),
        ],
      },
      guide: {
        howItWorks: [
          'Each digit is multiplied by a power of the base and added up: in base 16, "FF" = 15 × 16 + 15 = 255. The tool does this with arbitrary-precision (BigInt) arithmetic, so even 100-digit numbers convert exactly.',
          'The number is then written in every other base by repeatedly dividing by the base and keeping the remainders - the table shows decimal, binary, octal and hex side by side.',
          'With "Detect", prefixes choose the base: 0x for hex, 0b for binary, 0o for octal; anything else is read as decimal. Spaces, underscores and thousands commas are ignored.',
          'For negative numbers you can choose a fixed bit width to see the two\'s complement pattern computers actually store - for example -1 in 8 bits is 1111 1111 (FF).',
        ],
        requirements: ['One or more whole numbers, one per line. Letters are allowed as digits in bases above 10 (A = 10 ... Z = 35).'],
        tips: [
          'Each hex digit is exactly 4 binary digits, so hex is a compact way to write binary: 1101 0110 = D6.',
          '"Fits in" tells you the smallest integer type (8, 16, 32 or 64-bit) that can hold the number - useful when choosing a data type.',
          'Use base 36 for short IDs: it uses all digits and letters, so 1,234,567 becomes QGLJ.',
          'Paste a column of numbers to convert them all at once and copy the table.',
        ],
        limitations: ['Whole numbers only - fractions such as 0.5 or 1.1 (binary) are not supported.', 'Up to 1,000 numbers at a time.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '255 in every base', input: { text: '255' } },
          { label: 'Hex colour parts', input: { text: '0x1E\n0x90\n0xFF', toBase: '10' } },
          { label: '-1 as 32-bit hex', input: { text: '-1', fromBase: '10', toBase: '16', width: '32' } },
          { label: 'Base 36 ID', input: { text: '1234567', fromBase: '10', toBase: 'custom', customTo: 36 } },
        ],
      },
      faqs: [
        { q: 'How do I convert binary to decimal?', a: 'Multiply each bit by its place value (1, 2, 4, 8, 16... from the right) and add them up: 1011 = 8 + 0 + 2 + 1 = 11. Or paste the binary number here (add 0b, or choose Binary as the input base) and read the Decimal column.' },
        { q: 'How do I convert decimal to hex?', a: 'Divide by 16 repeatedly and write the remainders from last to first, using A-F for 10-15: 255 ÷ 16 = 15 remainder 15, so 255 = FF. This tool does it instantly for any size of number.' },
        { q: 'What is two\'s complement?', a: 'The way computers store negative integers: invert all bits of the positive number and add 1. In 8 bits, -1 is 11111111 and -128 is 10000000. It lets the same circuits add positive and negative numbers.' },
        { q: 'Why is hexadecimal used in programming?', a: 'Because one hex digit maps to exactly four bits, hex is a short, readable way to write binary data - colours (#FF8800), memory addresses, byte values and hashes all use it.' },
        { q: 'What is the largest base supported?', a: 'Base 36, which uses the digits 0-9 and the letters A-Z.' },
      ],
    },

    // Text to Hex
    {
      name: 'Text to Hex',
      slug: 'text-to-hex',
      shortDesc: 'Convert text to hexadecimal bytes (UTF-8)',
      longDesc: 'Convert text - including emoji and accented letters - to hexadecimal bytes using UTF-8, with your choice of separator, 0x, \\x or % prefix and letter case, plus a character-by-character table.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        textFirst: true,
        options: [
          select('separator', 'Separate bytes with', [['space', 'Space'], ['none', 'Nothing'], ['colon', 'Colon (48:69)'], ['comma', 'Comma'], ['newline', 'New line']]),
          select('prefix', 'Prefix each byte with', [['none', 'Nothing'], ['0x', '0x (0x48)'], ['backslash', '\\x (\\x48)'], ['percent', '% (URL style)']]),
          checkbox('upper', 'Uppercase letters (A-F)', true),
        ],
      },
      guide: {
        howItWorks: [
          'Each character is encoded as UTF-8 bytes: 1 byte for English letters, digits and punctuation, 2-4 bytes for accented letters, other alphabets and emoji.',
          'Each byte (0-255) is written as two hexadecimal digits, 00 to FF. "H" is 72 in decimal, which is 48 in hex.',
          'The table shows every character with its Unicode code point and its bytes in hex and binary.',
        ],
        requirements: ['Any text.'],
        tips: [
          'Choose the \\x prefix for strings in C, Python or JavaScript ("\\x48\\x69"), and 0x for arrays of byte values.',
          'The % prefix gives URL percent-encoding of every byte.',
          'Compare the output with what you see in a hex editor or network capture.',
        ],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hello"', input: { text: 'Hello' } },
          { label: 'Emoji (4 bytes)', input: { text: 'OK 👍' } },
          { label: 'C-style \\x string', input: { text: 'Hi!', prefix: 'backslash', separator: 'none' } },
          { label: 'Colon separated', input: { text: 'café', separator: 'colon', upper: false } },
        ],
      },
      faqs: [
        { q: 'How do I convert text to hex?', a: 'Each character is turned into its byte value(s) in UTF-8, and each byte is written as two hex digits. "Hi" becomes 48 69. Type your text here and the hex appears instantly.' },
        { q: 'Why does one character give several hex bytes?', a: 'Characters outside basic English need more than one byte in UTF-8: "é" is C3 A9 and an emoji such as 👍 is F0 9F 91 8D.' },
        { q: 'Is text to hex the same as ASCII to hex?', a: 'For plain English text, yes - UTF-8 matches ASCII for the first 128 characters. They differ only for accented letters, other scripts and emoji.' },
      ],
    },

    // Hex to Text
    {
      name: 'Hex to Text',
      slug: 'hex-to-text',
      shortDesc: 'Convert hexadecimal bytes back into readable text',
      longDesc: 'Decode hex bytes to text. Spaces, colons, commas and 0x, \\x or % prefixes are ignored, so you can paste hex from code, logs, hex editors or URLs.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: '48 65 6C 6C 6F 20 F0 9F 91 8B' },
      guide: {
        howItWorks: [
          'Separators and prefixes (spaces, colons, commas, 0x, \\x, %) are removed, leaving only hex digits.',
          'Each pair of digits becomes one byte: 48 = 72.',
          'The bytes are decoded as UTF-8 text. If they are not valid UTF-8, they are read as Latin-1 (one character per byte) and you are told, because the hex is probably binary data or in an older encoding.',
        ],
        requirements: ['Hex digits (0-9, A-F) with two digits per byte, for example 48 65 6C 6C 6F.'],
        tips: ['An error about two digits per byte means a digit is missing or extra somewhere.', 'Hex dumps from tools like xxd include offsets and an ASCII column - paste only the hex bytes.'],
        limitations: ['Binary files (images, executables) are not text, so their hex decodes to unreadable characters.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hello"', input: { text: '48 65 6C 6C 6F' } },
          { label: '0x prefixed', input: { text: '0x57 0x6F 0x72 0x6C 0x64' } },
          { label: 'Emoji bytes', input: { text: 'F0 9F 91 8B' } },
          { label: '\\x escaped string', input: { text: '\\x63\\x61\\x66\\xC3\\xA9' } },
        ],
      },
      faqs: [
        { q: 'How do I convert hex to text?', a: 'Split the hex into pairs of digits, convert each pair to a byte value, and read the bytes as text (UTF-8). Paste the hex here and the text appears instantly.' },
        { q: 'What does "read as Latin-1" mean?', a: 'The bytes do not form valid UTF-8, so each byte was shown as one Latin-1 character instead. If the result looks wrong, the hex is probably not text.' },
        { q: 'Can I paste hex with spaces or colons?', a: 'Yes. Spaces, colons, commas, line breaks and 0x, \\x or % prefixes are all ignored.' },
      ],
    },

    // Text to ASCII
    {
      name: 'Text to ASCII',
      slug: 'text-to-ascii',
      shortDesc: 'Convert text to ASCII / Unicode decimal character codes',
      longDesc: 'Turn text into decimal character codes - ASCII for English letters (A = 65), Unicode code points for everything else, or UTF-8 byte values - with a table of every character in decimal and hex.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        textFirst: true,
        options: [
          select('mode', 'Codes', [['codepoint', 'Character codes (ASCII / Unicode)'], ['utf8', 'UTF-8 byte values']]),
          select('separator', 'Separate codes with', [['space', 'Space'], ['comma', 'Comma'], ['newline', 'New line']]),
        ],
      },
      guide: {
        howItWorks: [
          'Every character has a number: ASCII defines 0-127 (A = 65, a = 97, space = 32) and Unicode extends this to over a million characters (é = 233, € = 8364, 😀 = 128512).',
          'With "Character codes" you get one number per character - the ASCII code for English text, the Unicode code point for anything else.',
          'With "UTF-8 byte values" you get the bytes actually stored in a file: one per English character, 2-4 for others (é = 195 169).',
        ],
        requirements: ['Any text.'],
        tips: ['Uppercase and lowercase letters differ by exactly 32: A = 65, a = 97.', 'Digits 0-9 are codes 48-57, so the code minus 48 gives the digit.', 'Control characters such as tab (9) and new line (10) are included.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hello"', input: { text: 'Hello' } },
          { label: 'Alphabet A-Z', input: { text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', separator: 'comma' } },
          { label: 'Accents and emoji', input: { text: 'Café ☕' } },
          { label: 'UTF-8 bytes', input: { text: 'Café', mode: 'utf8' } },
        ],
      },
      faqs: [
        { q: 'What is the ASCII code of A?', a: 'Uppercase A is 65 and lowercase a is 97. The alphabet runs in order from there: B = 66, C = 67, and so on.' },
        { q: 'What is the difference between ASCII and Unicode?', a: 'ASCII has 128 characters (English letters, digits, punctuation and control codes). Unicode includes ASCII as its first 128 codes and adds every other script, symbol and emoji - over 149,000 characters.' },
        { q: 'Why is é 233 in one mode and 195 169 in the other?', a: '233 is its Unicode code point. UTF-8, the encoding used in files and on the web, stores that code as two bytes: 195 and 169.' },
      ],
    },

    // ASCII to Text
    {
      name: 'ASCII to Text',
      slug: 'ascii-to-text',
      shortDesc: 'Convert decimal ASCII / Unicode character codes to text',
      longDesc: 'Turn decimal character codes such as 72 101 108 108 111 back into text. Works with ASCII codes, Unicode code points and UTF-8 byte values, separated by spaces, commas or new lines.',
      type: 'TEXT',
      processorConfig: { module: m, placeholder: '72 101 108 108 111' },
      guide: {
        howItWorks: [
          'All the whole numbers in your input are found - any separator works (spaces, commas, new lines).',
          'If every code is below 128, it is plain ASCII. If the codes are all bytes (below 256) and form valid UTF-8, they are decoded as UTF-8 bytes.',
          'Otherwise each number is treated as a Unicode code point, so codes like 8364 (€) and 128512 (😀) work too. "Read as" tells you which was used.',
        ],
        requirements: ['Decimal numbers from 0 to 1,114,111, separated by anything that is not a digit.'],
        tips: ['Hex codes (like 0x48) are not decimal - use Hex to Text for those.', 'Codes 0-31 are invisible control characters (9 is a tab, 10 a new line).'],
        limitations: ['Mixing UTF-8 byte values and code points in one input is ambiguous; keep to one kind.'],
        privacy: BROWSER_PRIVACY,
        examples: [
          { label: '"Hello"', input: { text: '72 101 108 108 111' } },
          { label: 'Comma separated', input: { text: '65,83,67,73,73' } },
          { label: 'Unicode code points', input: { text: '9749 32 8364 32 128512' } },
          { label: 'UTF-8 bytes', input: { text: '67 97 102 195 169' } },
        ],
      },
      faqs: [
        { q: 'How do I convert ASCII codes to text?', a: 'Look up each number in the ASCII table (65 = A, 97 = a, 32 = space) - or paste the numbers here and the text appears instantly.' },
        { q: 'Can it decode codes above 127?', a: 'Yes. Numbers above 127 are read as Unicode code points (233 = é, 8364 = €) or, when they form valid UTF-8, as UTF-8 bytes.' },
        { q: 'What separators can I use?', a: 'Any - spaces, commas, semicolons, tabs or new lines. Every whole number in the input is used.' },
      ],
    },
  ],
};
