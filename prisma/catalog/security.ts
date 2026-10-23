import { CatalogCategory, checkbox, field, select, when } from './types';

const m = 'security';

const formatOption = select('format', 'Output format', [
  ['hex', 'Hex (lowercase)'],
  ['HEX', 'Hex (UPPERCASE)'],
  ['base64', 'Base64'],
]);
const expectedOption = field('expected', 'Compare with expected hash (optional)', 'text', { wide: true, placeholder: 'Paste a checksum from a download page' });
const hmacOption = field('hmacKey', 'HMAC secret key (optional)', 'text', { placeholder: 'Leave empty for a plain hash' });
const fileSupport = { acceptFile: true, fileLabel: 'Hash a file' };
const SAMPLE_LOGO_SHA256 = '5b3c91b1eb02a1d790990dcf5b38b3e848b87c6ca1c7aee0ae963f737f15b6db';

/**
 * Security & Hashing: 7 tools, each with a full guide (how it works,
 * requirements, tips, limitations, privacy), examples and FAQs.
 */
export const securityCatalog: CatalogCategory = {
  category: 'security-hashing',
  tools: [
    // 1. Hash Generator
    {
      name: 'Hash Generator',
      slug: 'hash-generator',
      shortDesc: 'Generate MD5, SHA and CRC32 hashes of text or files, and verify checksums',
      longDesc:
        'Calculate MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 hashes of text or any file at once, verify a download against its published checksum, or create HMAC signatures with a secret key. Everything runs in your browser.',
      type: 'SECURITY',
      processorConfig: { module: m, ...fileSupport, hideText: true, runLabel: 'Generate hashes', options: [formatOption, hmacOption, expectedOption] },
      guide: {
        howItWorks: [
          'Type text or open a file. Text is converted to bytes using UTF-8; files are read byte for byte in your browser.',
          'The bytes go through six algorithms at once: MD5, SHA-1, SHA-256, SHA-384 and SHA-512 (with your browser\'s Web Crypto API) and CRC32.',
          'With a secret key, the tool creates HMACs instead - keyed hashes used to sign API requests and webhooks.',
          'Paste an expected checksum and the tool tells you which algorithm matches, so you can confirm a download is complete and untampered.',
        ],
        requirements: ['Some text, or a file up to 100 MB.', 'A modern browser (all current browsers support Web Crypto).'],
        tips: [
          'To verify a download, open the file and paste the checksum from the publisher\'s site - prefixes like "sha256:" are fine.',
          'Use SHA-256 or better for anything security-related; MD5 and SHA-1 are broken and only fit for spotting accidental changes.',
          'One changed character or byte gives a completely different hash - that is how you know the data changed.',
          'Never store passwords as plain hashes; use the Bcrypt Generator instead.',
        ],
        limitations: [
          'Hashes cannot be reversed. A "decrypt MD5" site only looks values up in tables of common inputs.',
          'Text hashes depend on exact bytes: a trailing space or Windows line endings (CRLF) change the result.',
          'SHA-3 and BLAKE are not included because browsers do not provide them natively.',
        ],
        privacy: 'Your text and files are processed entirely in your browser and never uploaded.',
        examples: [
          { label: '"hello world"', input: { text: 'hello world' } },
          { label: 'Verify a file checksum', input: { sampleFile: '/samples/sample-logo.png', expected: `sha256:${SAMPLE_LOGO_SHA256}` } },
          { label: 'HMAC signature', input: { text: '{"event":"payment.succeeded","id":"evt_123"}', hmacKey: 'whsec_test_secret' } },
          { label: 'Base64 output', input: { text: 'The quick brown fox jumps over the lazy dog', format: 'base64' } },
        ],
      },
      faqs: [
        { q: 'What is a hash?', a: 'A fixed-length fingerprint of data. The same input always gives the same hash, any change gives a completely different one, and you cannot work backwards from the hash to the input.' },
        { q: 'How do I verify a downloaded file?', a: 'Open the file here, paste the checksum the publisher lists (usually SHA-256) into "Compare with expected hash" and run. ✓ means your copy is identical to theirs; ✗ means it is corrupted, incomplete or a different file.' },
        { q: 'What is HMAC?', a: 'A hash mixed with a secret key. Only someone with the key can produce or check it, so services like Stripe, GitHub and Slack use HMAC-SHA256 to sign webhooks and API requests.' },
        { q: 'Which algorithm should I use?', a: 'SHA-256 for checksums, signatures and general use. CRC32 only detects accidental errors (it is used in ZIP files and networks). MD5 and SHA-1 only for compatibility with old systems.' },
      ],
    },

    // 2. Password Generator
    {
      name: 'Password Generator',
      slug: 'random-password-generator',
      shortDesc: 'Generate strong random passwords, memorable passphrases or PINs',
      longDesc:
        'Generate strong random passwords, easy-to-remember passphrases of random words, or numeric PINs - with control over length and character types, look-alike characters removed if you like, and the strength of each result.',
      type: 'SECURITY',
      featured: true,
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Generate',
        options: [
          select('mode', 'Type', [['random', 'Random password'], ['passphrase', 'Passphrase (random words)'], ['pin', 'PIN (numbers only)']]),
          when({ key: 'length', type: 'range', label: 'Length', min: 4, max: 64, step: 1, default: 16 }, 'mode', 'random'),
          when({ key: 'words', type: 'range', label: 'Number of words', min: 3, max: 12, step: 1, default: 6 }, 'mode', 'passphrase'),
          when(field('pinLength', 'PIN length', 'number', { min: 4, max: 12, default: 6 }), 'mode', 'pin'),
          field('count', 'How many', 'number', { min: 1, max: 50, default: 5 }),
          when(checkbox('uppercase', 'Uppercase (A-Z)', true), 'mode', 'random'),
          when(checkbox('lowercase', 'Lowercase (a-z)', true), 'mode', 'random'),
          when(checkbox('numbers', 'Numbers (0-9)', true), 'mode', 'random'),
          when(checkbox('symbols', 'Symbols (!@#$...)', true), 'mode', 'random'),
          when(checkbox('excludeSimilar', 'Avoid look-alikes (I l 1 O 0 o)', false), 'mode', 'random'),
          when(checkbox('excludeAmbiguous', 'Avoid hard-to-type symbols ({ } [ ] / \\ " ...)', false), 'mode', 'random'),
          when(select('separator', 'Separator', [['-', 'Hyphen (correct-horse)'], [' ', 'Space'], ['.', 'Dot'], ['_', 'Underscore'], ['none', 'None']]), 'mode', 'passphrase'),
          when(checkbox('capitalize', 'Capitalise each word', false), 'mode', 'passphrase'),
          when(checkbox('addNumber', 'Add a number', false), 'mode', 'passphrase'),
        ],
      },
      guide: {
        howItWorks: [
          'Every character or word is picked with your browser\'s cryptographically secure random generator (crypto.getRandomValues), without the bias of Math.random.',
          'Random passwords include at least one character from each type you select, then the characters are shuffled.',
          'Passphrases pick random words from a list of about 1,500 common words; strength comes from the number of words, not from complexity.',
          'The strength is calculated from the possible combinations (entropy in bits), with an estimate of how long an offline attack would take.',
        ],
        requirements: ['Nothing - just choose the type and settings. Use a password manager to store what you generate.'],
        tips: [
          'Aim for at least 60 bits of entropy (16 random characters, or a 6-word passphrase).',
          'Passphrases are ideal for things you must type or remember, like your password manager\'s master password.',
          'Use a different password for every account - a password manager makes this easy.',
          'Turn on "Avoid look-alikes" when a password will be read aloud or typed from paper.',
        ],
        limitations: [
          'Some websites limit length or allowed symbols - adjust the settings to fit.',
          'PINs are weak by nature; they are only safe where wrong attempts are limited (phones, bank cards).',
        ],
        privacy: 'Passwords are generated in your browser and never sent or stored anywhere.',
        examples: [
          { label: '16 characters', input: { mode: 'random', length: 16 } },
          { label: 'Easy to read aloud', input: { mode: 'random', length: 14, symbols: false, excludeSimilar: true } },
          { label: 'Passphrase', input: { mode: 'passphrase', words: 6, capitalize: true, addNumber: true } },
          { label: '6-digit PIN', input: { mode: 'pin', pinLength: 6 } },
        ],
      },
      faqs: [
        { q: 'Is a passphrase as safe as a random password?', a: 'Yes, when the words are chosen randomly. Six random words from a 1,500-word list give about 63 bits of entropy - similar to an 11-character random password - and are much easier to remember.' },
        { q: 'How long should my password be?', a: 'At least 12 characters for ordinary accounts and 16 or more for important ones such as email, banking and your password manager. Length matters more than complexity.' },
        { q: 'Are these passwords stored anywhere?', a: 'No. They are created in your browser and disappear when you leave the page. Copy them straight into your password manager.' },
        { q: 'What does entropy mean?', a: 'The number of guesses an attacker needs, written as a power of two. Each extra bit doubles the work: 60 bits means about a quintillion (10^18) possibilities.' },
      ],
    },

    // 3. Password Strength Test
    {
      name: 'Password Strength Test',
      slug: 'password-strength-test',
      shortDesc: 'Check how strong a password is and whether it has been leaked',
      longDesc:
        'Estimate a password\'s strength and entropy, see how long it would take to crack in four attack scenarios, find out which checks it fails and how to improve it, and optionally check it against billions of leaked passwords - safely, without sending the password.',
      type: 'SECURITY',
      processorConfig: {
        module: m,
        compactInput: true,
        hideText: true,
        runLabel: 'Test password',
        inputLabel: 'Password',
        placeholder: 'Type a password to test',
        options: [checkbox('checkBreaches', 'Check known data breaches (Have I Been Pwned, privacy-safe)', false)],
      },
      guide: {
        howItWorks: [
          'The password is checked for length, character types, common passwords, common words (even with l33t swaps like P@ssw0rd), repeats, sequences and dates.',
          'Entropy (in bits) estimates how many guesses an attacker needs; patterns reduce it because attackers try them first.',
          'Crack times are shown for four scenarios, from a rate-limited website login to an offline attack on a fast hash.',
          'If you enable the breach check, only the first 5 characters of the password\'s SHA-1 hash are sent to Have I Been Pwned; the matching happens on your device (k-anonymity).',
        ],
        requirements: ['A password to test. Consider testing a similar password rather than your real one.'],
        tips: [
          'A password found in a breach should never be used again, however complex it looks - attackers try leaked passwords first.',
          'Length beats complexity: "correct-horse-battery-staple" is far stronger than "P@ss1".',
          'Use the Password Generator to create a strong replacement.',
        ],
        limitations: [
          'Strength is an estimate. Real attackers use huge dictionaries and know personal details (names, birthdays) the tool cannot know.',
          'Crack times assume the attacker must guess; a password reused on a hacked site is exposed instantly.',
        ],
        privacy: 'The test runs in your browser and the password is never sent. The optional breach check sends only a 5-character hash prefix, which cannot reveal your password.',
        examples: [
          { label: 'Summer2024!', input: { text: 'Summer2024!' } },
          { label: 'P@ssw0rd123 (breach check)', input: { text: 'P@ssw0rd123', checkBreaches: true } },
          { label: 'Passphrase', input: { text: 'velvet-harbor-cactus-mango-orbit-tulip' } },
          { label: 'Random 16', input: { text: 'T7#qL9!vRz2@wXp4' } },
        ],
      },
      faqs: [
        { q: 'Is it safe to type my password here?', a: 'The test runs only in your browser - nothing is sent or stored. Even so, it is good practice to test a similar password instead of your real one.' },
        { q: 'How does the breach check work without sending my password?', a: 'Your browser hashes the password with SHA-1 and sends only the first 5 of the 40 hex characters. Have I Been Pwned returns all leaked hashes starting with those 5 characters (hundreds of them), and your browser looks for a match locally.' },
        { q: 'Why is "P@ssw0rd!" weak when it has every character type?', a: 'Attackers know these substitutions. It is the word "password" with predictable swaps, so it is one of the first things cracking tools try.' },
        { q: 'What makes a password strong?', a: 'Length and randomness: 16+ random characters or 5-6 random words, unique for each site and stored in a password manager. Turn on two-factor authentication too.' },
      ],
    },

    // 4. SHA Generator
    {
      name: 'SHA Generator',
      slug: 'sha-generator',
      shortDesc: 'Generate SHA-1, SHA-256, SHA-384 and SHA-512 hashes and HMACs',
      longDesc:
        'Calculate SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or files at once with your browser\'s built-in cryptography, create HMAC-SHA signatures with a secret key, and verify checksums.',
      type: 'SECURITY',
      processorConfig: { module: m, ...fileSupport, runLabel: 'Generate', hideText: true, options: [formatOption, hmacOption, expectedOption] },
      guide: {
        howItWorks: [
          'Text is encoded as UTF-8 bytes (or a file is read byte for byte) in your browser.',
          'The Web Crypto API computes all four SHA hashes - the same implementation browsers use for HTTPS.',
          'Add a secret key to get HMAC-SHA signatures, as used for webhooks and API authentication.',
          'Paste an expected value to check which hash it matches.',
        ],
        requirements: ['Some text, or a file up to 100 MB.'],
        tips: [
          'SHA-256 is the standard choice: used in TLS certificates, Git, Bitcoin and software downloads.',
          'SHA-512 is often faster than SHA-256 on 64-bit computers.',
          'Verifying a webhook? Hash the raw request body exactly as received, with the secret from your provider.',
        ],
        limitations: [
          'SHA-1 is broken (collisions have been demonstrated since 2017) - use it only where an old system requires it.',
          'SHA hashes are too fast for storing passwords; use bcrypt.',
          'SHA-3 is not available in browsers natively, so it is not included.',
        ],
        privacy: 'Everything runs in your browser; text, files and keys are never uploaded.',
        examples: [
          { label: '"abc" (test vector)', input: { text: 'abc' } },
          { label: 'HMAC-SHA256 webhook', input: { text: 'timestamp=1700000000&body={"ok":true}', hmacKey: 'my-webhook-secret' } },
          { label: 'Hash a file', input: { sampleFile: '/samples/sample-logo.png' } },
        ],
      },
      faqs: [
        { q: 'What do the numbers in SHA-256 and SHA-512 mean?', a: 'The length of the hash in bits. SHA-256 gives 256 bits (64 hex characters), SHA-512 gives 512 bits (128 hex characters). Longer hashes are harder to collide.' },
        { q: 'Is SHA-256 secure?', a: 'Yes. No practical attacks are known against SHA-256, SHA-384 or SHA-512. It is used everywhere from HTTPS certificates to cryptocurrencies.' },
        { q: 'Hex or Base64?', a: 'They are the same bytes written differently. Hex uses 0-9 and a-f; Base64 is shorter and common in HTTP headers and JSON (for example Subresource Integrity values).' },
        { q: 'Why is my hash different from another tool\'s?', a: 'Usually invisible differences in the input: a trailing newline, spaces, or Windows (CRLF) vs Unix (LF) line endings. Hashing a file avoids copy-paste differences.' },
      ],
    },

    // 5. MD5 Generator
    {
      name: 'MD5 Generator',
      slug: 'md5-generator',
      shortDesc: 'Generate MD5 hashes of text, files or a list of lines',
      longDesc:
        'Calculate the MD5 hash of text or a file, hash every line of a list separately, and verify an MD5 checksum. MD5 is fine for checksums and caching keys but must not be used for passwords or security.',
      type: 'SECURITY',
      processorConfig: {
        module: m,
        ...fileSupport,
        runLabel: 'Generate',
        options: [formatOption, checkbox('perLine', 'Hash each line separately', false), expectedOption],
      },
      guide: {
        howItWorks: [
          'Text is converted to UTF-8 bytes (or a file is read in your browser) and run through the MD5 algorithm, which produces a 128-bit hash shown as 32 hex characters.',
          'With "Hash each line separately", every line gets its own hash - handy for lists of emails or IDs.',
          'Paste an expected value to confirm a file matches its published MD5 checksum.',
        ],
        requirements: ['Some text, a list of lines, or a file up to 100 MB.'],
        tips: [
          'MD5 is still common for file checksums, ETags, cache keys and de-duplication.',
          'Some ad and email platforms want MD5 hashes of lowercase, trimmed email addresses - clean the list first.',
          'For anything security-related use SHA-256 (Hash Generator) or bcrypt (passwords).',
        ],
        limitations: [
          'MD5 is cryptographically broken: different inputs with the same hash can be created in seconds.',
          'MD5 cannot be "decrypted"; sites that claim to only look up hashes of common words.',
        ],
        privacy: 'Your text and files are processed in your browser and never uploaded.',
        examples: [
          { label: 'Test vector', input: { text: 'The quick brown fox jumps over the lazy dog' } },
          { label: 'List of emails', input: { text: 'alice@example.com\nbob@example.com\ncarol@example.com', perLine: true } },
          { label: 'Hash a file', input: { sampleFile: '/samples/sample-logo.png' } },
        ],
      },
      faqs: [
        { q: 'Can MD5 be decrypted?', a: 'No - a hash is one-way. "MD5 decrypt" sites keep huge tables of hashes of common words and passwords; they find a match only if the original was in their table.' },
        { q: 'Why is MD5 insecure?', a: 'Researchers can create two different files with the same MD5 hash (a collision), and its speed makes brute-forcing passwords easy. It is fine for detecting accidental corruption, not for security.' },
        { q: 'Is MD5 the same in every language?', a: 'Yes, for the same bytes. Differences usually come from text encoding (UTF-8 vs others), trailing newlines or uppercase vs lowercase hex output.' },
        { q: 'Should I use MD5 for passwords?', a: 'Never. Use bcrypt, scrypt or Argon2, which are deliberately slow and salted.' },
      ],
    },

    // 6. Bcrypt Generator
    {
      name: 'Bcrypt Generator',
      slug: 'bcrypt-generator',
      shortDesc: 'Hash passwords with bcrypt or verify a bcrypt hash',
      longDesc:
        'Create bcrypt password hashes with a chosen cost factor, or check whether a password matches an existing bcrypt hash. See each part of the hash explained, how long it took, and warnings for weak settings. Runs in your browser.',
      type: 'SECURITY',
      processorConfig: {
        module: m,
        compactInput: true,
        inputLabel: 'Password',
        operations: ['hash', 'verify'],
        textFirst: true,
        options: [
          when(field('rounds', 'Cost factor (4-14)', 'number', { min: 4, max: 14, default: 10 }), 'operation', 'hash'),
          when(field('hash', 'Bcrypt hash to verify against', 'text', { wide: true, placeholder: '$2a$10$...' }), 'operation', 'verify'),
        ],
      },
      guide: {
        howItWorks: [
          'A random 128-bit salt is created, then the password and salt go through 2^cost rounds of the Blowfish-based bcrypt algorithm.',
          'The result packs everything needed to check a password later: algorithm version, cost, salt and hash, in 60 characters.',
          'To verify, the tool re-hashes the password with the salt and cost stored in the hash and compares the results.',
          'The anatomy table explains each part, and the timing shows how slow the hash is - slowness is what protects passwords.',
        ],
        requirements: ['A password. To verify, also the full 60-character bcrypt hash ($2a$, $2b$ or $2y$).'],
        tips: [
          'Choose the highest cost your server can handle while keeping logins around 100-500 ms; 10-12 is typical today.',
          'Hashing the same password twice gives different results because the salt is random - that is expected.',
          'bcrypt only uses the first 72 bytes of a password; the tool warns if yours is longer.',
          'For new systems, Argon2id is the modern recommendation; bcrypt remains a solid, widely supported choice.',
        ],
        limitations: [
          'Your browser may be faster or slower than your server, so timings are a guide.',
          'Costs above 14 are disabled because they would freeze the page for many seconds.',
        ],
        privacy: 'Hashing and verification run in your browser; passwords and hashes are never sent anywhere.',
        examples: [
          { label: 'Hash (cost 10)', input: { text: 'correct horse battery staple', operation: 'hash', rounds: 10 } },
          { label: 'Verify a match', input: { text: 'secret', operation: 'verify', hash: '$2a$10$H8j0wrmqnPnsWzmLQwKcO.8038gN88Ql32B64TwZxu.x8OAnL9t.O' } },
          { label: 'Verify a mismatch', input: { text: 'Secret', operation: 'verify', hash: '$2a$10$H8j0wrmqnPnsWzmLQwKcO.8038gN88Ql32B64TwZxu.x8OAnL9t.O' } },
        ],
      },
      faqs: [
        { q: 'Why does the same password give different hashes?', a: 'Each hash uses a new random salt. This stops attackers using precomputed tables and hides which users share a password. Verification still works because the salt is stored inside the hash.' },
        { q: 'What cost factor should I use?', a: 'The highest your server can afford: about 100-500 ms per hash. Today that is usually 10-12. Each +1 doubles the time for you and for attackers.' },
        { q: 'What is the difference between $2a$, $2b$ and $2y$?', a: 'Version markers from bug fixes in different implementations. Modern libraries treat them the same for normal passwords, and all three can be verified here.' },
        { q: 'Can a bcrypt hash be reversed?', a: 'No. Attackers can only guess passwords one by one, and bcrypt\'s slowness makes each guess expensive. Strong, unique passwords stay safe.' },
      ],
    },

    // 7. UUID Generator
    {
      name: 'UUID Generator',
      slug: 'uuid-generator',
      shortDesc: 'Generate random v4 or time-ordered v7 UUIDs, and inspect any UUID',
      longDesc:
        'Generate one or many UUIDs - random version 4 or time-ordered version 7, which sort by creation time and suit database keys - using a cryptographically secure generator. Or paste a UUID to see its version, variant and creation time.',
      type: 'SECURITY',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Run',
        options: [
          select('mode', 'Mode', [['generate', 'Generate UUIDs'], ['inspect', 'Inspect a UUID']]),
          when(select('version', 'Version', [['v4', 'v4 - random'], ['v7', 'v7 - time-ordered (for databases)']]), 'mode', 'generate'),
          when(field('count', 'How many', 'number', { min: 1, max: 1000, default: 5 }), 'mode', 'generate'),
          when(checkbox('hyphens', 'Include hyphens', true), 'mode', 'generate'),
          when(checkbox('uppercase', 'Uppercase', false), 'mode', 'generate'),
          when(checkbox('braces', 'Wrap in {braces}', false), 'mode', 'generate'),
          when(field('uuid', 'UUID to inspect', 'text', { wide: true, placeholder: '018f3c1e-7b2a-7c4d-9e8f-1a2b3c4d5e6f' }), 'mode', 'inspect'),
        ],
      },
      guide: {
        howItWorks: [
          'Version 4 UUIDs are 122 random bits from your browser\'s secure random generator, plus 6 fixed bits marking the version and variant.',
          'Version 7 UUIDs start with the current time in milliseconds, then random bits, so they sort in creation order; UUIDs made in the same batch keep their order.',
          'Inspect mode reads the version and variant bits of any UUID, and for time-based versions (1, 6, 7) shows when it was created.',
        ],
        requirements: ['Nothing to generate. To inspect, a UUID in any common form (with or without hyphens, braces or urn:uuid:).'],
        tips: [
          'Use v7 for database primary keys: new rows land at the end of the index, which keeps inserts fast.',
          'Use v4 when the ID must not reveal when it was created.',
          'Microsoft calls UUIDs "GUIDs" and often writes them in {braces} and uppercase.',
        ],
        limitations: ['UUIDs are unique, not secret - do not use them as passwords or access tokens.', 'v7 UUIDs reveal their creation time to anyone who has them.'],
        privacy: 'UUIDs are generated and inspected in your browser.',
        examples: [
          { label: '5 random (v4)', input: { mode: 'generate', version: 'v4', count: 5 } },
          { label: '10 time-ordered (v7)', input: { mode: 'generate', version: 'v7', count: 10 } },
          { label: 'Inspect a v7 UUID', input: { mode: 'inspect', uuid: '018f3c1e-7b2a-7c4d-9e8f-1a2b3c4d5e6f' } },
          { label: 'Inspect a v1 UUID', input: { mode: 'inspect', uuid: 'c232ab00-9414-11ec-b3c8-9e6bdeced846' } },
        ],
      },
      faqs: [
        { q: 'Can two UUIDs ever be the same?', a: 'In theory yes, in practice no. With 122 random bits you would need to generate about a billion UUIDs per second for 85 years to have a 50% chance of one duplicate.' },
        { q: 'v4 or v7 - which should I use?', a: 'v7 for database keys and anything you want sorted by time; v4 when the ID should not reveal its creation time. Both are standardised in RFC 9562 (2024).' },
        { q: 'What is the difference between a UUID and a GUID?', a: 'Nothing technical - GUID is Microsoft\'s name for a UUID. Windows tools often show them uppercase and in braces.' },
        { q: 'Are UUIDs safe to use as secret tokens?', a: 'No. They are designed to be unique, not unguessable for every version (v1 and v7 contain timestamps). Use a dedicated random token for secrets.' },
      ],
    },
  ],
};
