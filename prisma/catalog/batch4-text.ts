import { CatalogTool, field, select } from './types';

/**
 * Batch 4 text and utility tools: small text, invisible characters, emoji picker, fake names
 * (Fun & Utilities) and the online text editor and citation generator (Text & Encoding).
 */

export const batch4FunTools: CatalogTool[] = [
  {
    name: 'Small Text Generator',
    slug: 'small-text-generator',
    shortDesc: 'Make tiny text: superscript, subscript and small caps',
    longDesc: 'Turn normal text into ˢᵘᵖᵉʳˢᶜʳⁱᵖᵗ, subscript (like H₂O) or ꜱᴍᴀʟʟ ᴄᴀᴘꜱ characters you can paste into Instagram bios, TikTok, Discord, usernames and chats - anywhere that has no formatting buttons.',
    type: 'TEXT',
    processorConfig: {
      module: 'fun',
      runLabel: 'Make it small',
      placeholder: 'Hello world',
      options: [select('style', 'Style to copy', [['superscript', 'Superscript (ᵗⁱⁿʸ ʳᵃⁱˢᵉᵈ)'], ['small-caps', 'Small capitals (ꜱᴍᴀʟʟ ᴄᴀᴘꜱ)'], ['subscript', 'Subscript (like H₂O)']])],
    },
    guide: {
      howItWorks: [
        'Unicode, the standard behind all text on computers, includes small versions of many letters - originally for phonetics, maths and chemistry (like the ² in m² or the ₂ in H₂O).',
        'Each letter you type is swapped for its small Unicode twin. Because these are real characters, not formatting, they stay small when you paste them anywhere.',
        'All three styles are shown at once; the output box holds the style you pick, ready to copy.',
      ],
      requirements: ['Any text up to 5,000 characters. Works best with English letters and numbers.'],
      tips: [
        'Small capitals cover the whole alphabet, so they are the most readable choice for whole sentences.',
        'Superscript is perfect for footnote marks (¹ ² ³), trademarks (ᵀᴹ) and exponents (x²).',
        'Use sparingly in usernames - some platforms block unusual characters.',
      ],
      limitations: [
        'Unicode has no superscript q and only 17 subscript letters, so a few letters stay normal size.',
        'Screen readers may read these characters oddly or not at all - avoid them for important information.',
      ],
      privacy: 'Runs in your browser - nothing you type is sent anywhere.',
      examples: [
        { label: 'Bio line', input: { text: 'coffee lover & night owl', style: 'small-caps' } },
        { label: 'Footnote', input: { text: 'See note 1', style: 'superscript' } },
        { label: 'Chemistry', input: { text: 'H2O CO2', style: 'subscript' } },
      ],
    },
    faqs: [
      { q: 'How do I get small text on Instagram or TikTok?', a: 'Type your text here, copy the small version and paste it into your bio, caption or comment. It works because the small letters are real Unicode characters.' },
      { q: 'Why are some letters not small?', a: 'Unicode simply does not have small versions of every letter - superscript has no "q" and subscript has only 17 letters. Small capitals cover the full alphabet.' },
      { q: 'Is this the same as making the font smaller?', a: 'No. Font size is formatting and is lost when you copy plain text. These characters are different symbols that look small everywhere.' },
    ],
  },
  {
    name: 'Invisible Character',
    slug: 'invisible-character',
    shortDesc: 'Copy blank and invisible characters, and find hidden ones in text',
    longDesc: 'Copy an invisible character (Hangul Filler, Braille Blank, zero-width space and more) for blank names in games, empty messages and spacing tricks - and paste any text to reveal invisible characters that are causing problems.',
    type: 'TEXT',
    processorConfig: { widget: 'invisible-character' },
    guide: {
      howItWorks: [
        'Some Unicode characters are deliberately blank: they take up space like a letter but show nothing, or have no width at all.',
        'Apps often refuse empty names or messages by trimming normal spaces - but many do not trim these characters, so they work as "blank" text.',
        'The checker scans pasted text for 30+ invisible and formatting characters and highlights each one with its code, so you can see exactly where they hide.',
      ],
      requirements: ['Nothing to install. Copy works in every modern browser.'],
      tips: [
        'For a blank name in Free Fire, PUBG or Among Us, try Hangul Filler (U+3164) first; if the game blocks it, try the Halfwidth Hangul Filler or Braille Blank.',
        'A blank WhatsApp or Instagram message: paste a Braille Pattern Blank.',
        'Text copied from the web will not match a search or password? Paste it in the checker - a hidden zero-width space or no-break space is a common cause.',
      ],
      limitations: ['Platforms change their rules - a character that works today may be blocked later.', 'Some apps show a box or question mark for characters their font does not include.'],
      privacy: 'Everything runs in your browser - text you check is not sent anywhere.',
      examples: [{ label: 'Text with hidden characters', input: { check: 'pass\\u200Bword and\\u00A0more\\uFEFF' } }],
    },
    faqs: [
      { q: 'How do I copy an invisible character?', a: 'Click "Copy" next to the character you want (or choose one and how many at the top), then paste it where you need it.' },
      { q: 'Which invisible character works for blank names?', a: 'Hangul Filler (U+3164) works in most games and apps. If it is blocked, try the Halfwidth Hangul Filler (U+FFA0) or Braille Pattern Blank (U+2800).' },
      { q: 'What is a zero-width space?', a: 'U+200B is a character with no width at all. It marks where a long word may break onto a new line, but it also sneaks into copied text and can break code, searches and passwords.' },
      { q: 'How do I remove invisible characters from text?', a: 'Paste the text into the checker and click "Copy cleaned text". Zero-width characters are removed and special spaces become normal spaces; emoji joiners are kept.' },
    ],
  },
  {
    name: 'Emoji Picker',
    slug: 'emoji-picker',
    shortDesc: 'Search and copy emoji with one click',
    longDesc: 'Find the right emoji fast: search by name or meaning, browse by group, click to copy, and build a message from several emoji. Shows each emoji\'s name, Unicode code points and HTML code.',
    type: 'TEXT',
    processorConfig: { widget: 'emoji-picker' },
    guide: {
      howItWorks: [
        'A curated set of the most used emoji is grouped like your phone\'s emoji keyboard: smileys, people, hearts and symbols, animals and nature, food, activities and travel, and objects.',
        'Search matches emoji names and extra keywords (so "lol" finds 😂 and "deal" finds 🤝).',
        'Clicking an emoji copies it, adds it to the message box and remembers it under "Recently used" in this browser.',
      ],
      requirements: ['A device with emoji fonts (all current phones and computers). Older systems may show a few newer emoji as boxes.'],
      tips: ['Build a whole line of emoji in the message box, then copy it once.', 'The HTML code (like &#x1F600;) lets you add emoji to web pages and emails that do not accept the character itself.', 'Emoji look different on Apple, Google, Microsoft and Samsung devices - the meaning is the same.'],
      limitations: ['Skin-tone variants are not listed separately - use your keyboard\'s long-press for those.', 'Very new emoji (Unicode 16 and later) are left out until most devices support them.'],
      privacy: 'Runs in your browser. Recently used emoji are stored only on this device.',
      examples: [
        { label: 'Hearts', input: { query: 'heart' } },
        { label: 'Celebrate', input: { query: 'celebrate' } },
      ],
    },
    faqs: [
      { q: 'How do I copy an emoji?', a: 'Click it. The emoji is copied straight away - paste it anywhere with Ctrl+V or ⌘V.' },
      { q: 'How do I type emoji on a computer?', a: 'On Windows press Windows key + . (period); on a Mac press Control + Command + Space. Or use this page and copy.' },
      { q: 'Why does an emoji look different on my friend\'s phone?', a: 'Each company draws its own emoji. The underlying character is the same, so the meaning is kept.' },
    ],
  },
  {
    name: 'Fake Name Generator',
    slug: 'fake-name-generator',
    shortDesc: 'Generate fictional identities for testing: name, address, email and more',
    longDesc: 'Create realistic but made-up people for testing forms, filling demo databases and designing mock-ups: name, gender, date of birth, email, username, phone, address and job - for 8 countries, as text, JSON or CSV.',
    type: 'TEXT',
    processorConfig: {
      module: 'fun',
      noTextInput: true,
      runLabel: 'Generate',
      outputLabel: 'Fictional identities',
      options: [
        select('country', 'Country', [['us', 'United States'], ['uk', 'United Kingdom'], ['ca', 'Canada'], ['au', 'Australia'], ['in', 'India'], ['de', 'Germany'], ['fr', 'France'], ['es', 'Spain']]),
        select('gender', 'Gender', [['any', 'Any'], ['female', 'Female'], ['male', 'Male']]),
        field('count', 'How many', 'number', { min: 1, max: 100, default: 1 }),
        field('minAge', 'Minimum age', 'number', { min: 18, max: 99, default: 18 }),
        field('maxAge', 'Maximum age', 'number', { min: 18, max: 99, default: 65 }),
        select('output', 'Format', [['text', 'Readable text'], ['json', 'JSON'], ['csv', 'CSV (spreadsheet)']]),
      ],
    },
    guide: {
      howItWorks: [
        'First and last names are picked at random from common names in the chosen country, and a city with a correctly formatted postcode for that country is added.',
        'The street, house number, date of birth (within your age range), username and job are random too, so every combination is made up.',
        'Emails use example.com, example.org and example.net - domains reserved for documentation that can never receive mail. US, Canadian and UK phone numbers come from ranges set aside for films and fiction.',
        'Your browser\'s secure random generator is used; nothing is stored or sent.',
      ],
      requirements: ['Nothing - choose a country and how many people you need (up to 100 at a time).'],
      tips: ['Use CSV to paste test users straight into a spreadsheet, or JSON to seed a test database.', 'Generate a mix of countries to test how your forms handle accents (Müller, Côté, García) and different postcode formats.'],
      limitations: [
        'Postcodes have the right format but may not exist; street and city combinations are random.',
        'Phone numbers for other countries are random numbers in the local format - do not call them.',
        'Only for testing, design and privacy: never use fake details to deceive anyone, open accounts or commit fraud.',
      ],
      privacy: 'Generated in your browser - nothing is stored or sent.',
      examples: [
        { label: 'One US person', input: { country: 'us', count: 1 } },
        { label: '10 UK users as CSV', input: { country: 'uk', count: 10, output: 'csv' } },
        { label: '5 German women, JSON', input: { country: 'de', gender: 'female', count: 5, output: 'json' } },
      ],
    },
    faqs: [
      { q: 'Are these real people?', a: 'No. Every identity is a random combination of common first names, surnames, cities and streets. Any resemblance to a real person is coincidence.' },
      { q: 'Can I use a fake name to sign up for websites?', a: 'Only where that is allowed and you are not misleading anyone. Using fake details to commit fraud, avoid bans or impersonate someone is illegal. This tool is meant for testing and design.' },
      { q: 'Will the emails work?', a: 'No - example.com, example.org and example.net are reserved and cannot receive mail. That makes them safe for test data.' },
    ],
  },
];

export const batch4TextTools: CatalogTool[] = [
  {
    name: 'Online Text Editor',
    slug: 'online-text-editor',
    shortDesc: 'Write and format text online, then save as Word, TXT, HTML, Markdown or PDF',
    longDesc: 'A clean online word processor: headings, bold, italic, lists, quotes and links, with a live word count and automatic saving in your browser. Export to Word (.doc), plain text, HTML or Markdown, or print to PDF.',
    type: 'TEXT',
    featured: true,
    processorConfig: { widget: 'text-editor' },
    guide: {
      howItWorks: [
        'The editor is a formatted text area built into your browser - type, paste and format with the toolbar or the usual shortcuts (Ctrl/⌘+B, I, U, Z).',
        'Everything you write is saved automatically in this browser\'s storage as you type, so closing the tab does not lose your work.',
        'Exports are created on your device: Word opens the .doc file with formatting, Markdown keeps headings, lists and links, and Print lets you "Save as PDF".',
      ],
      requirements: ['Any modern browser. Your text is saved per browser and device.'],
      tips: [
        'Turn on "Paste as plain text" to strip fonts and colours when copying from websites.',
        'Use headings (H1-H3) to structure longer documents - they become proper headings in Word and Markdown.',
        'Clearing your browser data deletes the saved document - export anything important.',
      ],
      limitations: ['No images, tables or collaborative editing.', 'The .doc file is a Word-compatible web page; Word may ask to confirm opening it.'],
      privacy: 'Your document never leaves your device. It is stored only in this browser.',
      examples: [
        {
          label: 'Sample document',
          input: {
            html: '<h1>Meeting notes</h1><p>Friday, <b>10:00</b> - product team</p><h2>Decisions</h2><ul><li>Launch the new <i>PDF tools</i> next week</li><li>Write a guide for each tool</li></ul><h2>Next steps</h2><ol><li>Finish testing</li><li>Publish the blog posts</li></ol><blockquote>Keep it simple and fast.</blockquote>',
          },
        },
      ],
    },
    faqs: [
      { q: 'Is my text saved?', a: 'Yes - automatically, in this browser on this device. It is still there when you come back, unless you clear your browsing data or use a private window.' },
      { q: 'Can I open the file in Microsoft Word or Google Docs?', a: 'Yes. Choose "Word (.doc)" and open it in Word, or upload it to Google Drive and open it with Google Docs. Headings, bold, italic and lists are kept.' },
      { q: 'How do I save as PDF?', a: 'Click "Print / PDF" and choose "Save as PDF" as the printer.' },
      { q: 'Does anyone else see my document?', a: 'No. Nothing is uploaded - there is no account and no server copy.' },
    ],
  },
  {
    name: 'Citation Generator',
    slug: 'citation-generator',
    shortDesc: 'Create APA, MLA, Chicago and Harvard citations - with DOI lookup',
    longDesc: 'Generate correctly formatted references for websites, journal articles and books in APA 7, MLA 9, Chicago 17 and Harvard style. Paste a DOI to fill in the details automatically, then build and copy a sorted bibliography.',
    type: 'TEXT',
    featured: true,
    processorConfig: { widget: 'citation-generator' },
    guide: {
      howItWorks: [
        'Choose the style and source type, then fill in the details - or paste a DOI (or a journal link containing one) and the details are fetched from Crossref, the official DOI registry for scholarly works.',
        'The reference is assembled following the style guide\'s rules for author names, dates, italics, punctuation and DOI links, and an in-text citation is shown alongside.',
        'Copy keeps the italics when you paste into Word or Google Docs. Add references to the bibliography to collect a sorted list you can copy in one go - and switch style to reformat all of them.',
      ],
      requirements: ['The source\'s details: authors, title, year and where it was published. For automatic filling, a DOI (most journal articles have one).'],
      tips: [
        'APA wants titles of articles in sentence case (only the first word and names capitalised) - check titles fetched from a DOI, which are often in title case.',
        'For web pages without a named person as author, enter the organisation (e.g. "World Health Organization").',
        'Always check the result against your teacher\'s or journal\'s instructions - many have small variations.',
      ],
      limitations: ['Covers websites, journal articles and books. Chapters, videos, reports and other types are not yet supported.', 'Chicago references use the bibliography format (notes are not generated).'],
      privacy: 'References are built in your browser and your bibliography is stored only on this device. A DOI lookup sends just the DOI to api.crossref.org.',
      examples: [
        { label: 'Look up a DOI', input: { doi: '10.1038/nature14539', style: 'apa' } },
        {
          label: 'Website, MLA',
          input: {
            style: 'mla',
            source: { type: 'website', organisation: 'World Health Organization', title: 'Healthy diet', container: 'World Health Organization', year: '2020', month: '4', day: '29', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet' },
          },
        },
      ],
    },
    faqs: [
      { q: 'What is the difference between APA, MLA, Chicago and Harvard?', a: 'APA (psychology, education, sciences) puts the year right after the author. MLA (literature, humanities) uses page numbers in the text and a "Works Cited" list. Chicago (history, publishing) offers footnotes or author-date. Harvard is an author-date style common in UK and Australian universities.' },
      { q: 'What is a DOI?', a: 'A Digital Object Identifier - a permanent ID for an article, like 10.1038/nature14539. It is usually printed on the first page or on the journal\'s web page.' },
      { q: 'Are the citations correct?', a: 'They follow the current editions (APA 7, MLA 9, Chicago 17) for the supported source types. Still check capitalisation and any special requirements from your school or publisher.' },
      { q: 'Is my bibliography saved?', a: 'Yes, in this browser only. Copy it into your document before clearing your browser data.' },
    ],
  },
];
