import { CatalogCategory, CatalogTool, checkbox, field, select, when } from './types';
import type { ToolGuide } from '../../types/tool';

const m = 'fun';
const browserOnly = 'Everything runs in your browser; nothing you enter is sent anywhere.';

const widget = (
  name: string,
  slug: string,
  shortDesc: string,
  longDesc: string,
  w: string,
  extra: { featured?: boolean; guide?: ToolGuide; faqs?: { q: string; a: string }[] } = {}
): CatalogTool => ({
  name,
  slug,
  shortDesc,
  longDesc,
  type: 'FUN',
  featured: extra.featured ?? false,
  processorConfig: { widget: w },
  guide: extra.guide,
  faqs: extra.faqs,
});

/**
 * Fun & Utilities: each tool has a full guide (how it works, requirements,
 * tips, limitations, privacy), examples and FAQs. The Currency Converter (server-side) is in network.ts.
 */
export const funCatalog: CatalogCategory = {
  category: 'fun-utilities',
  tools: [
    // 1. Glitch Text
    {
      name: 'Glitch Text Generator',
      slug: 'glitch-text-generator',
      shortDesc: 'Create creepy glitch (Zalgo) text - or clean it up again',
      longDesc: 'Turn normal text into glitchy "Zalgo" text by stacking combining marks above, through and below each letter - or paste glitch text to strip the marks and get readable text back.',
      type: 'FUN',
      processorConfig: {
        module: m,
        compactInput: true,
        runLabel: 'Glitch it',
        options: [
          select('mode', 'Action', [['glitch', 'Make glitch text'], ['clean', 'Clean glitch text (remove marks)']]),
          when({ key: 'intensity', type: 'range', label: 'Intensity', min: 1, max: 10, step: 1, default: 3 }, 'mode', 'glitch'),
          when(select('direction', 'Marks', [['all', 'Above, through and below'], ['up', 'Above only'], ['down', 'Below only'], ['middle', 'Through the letters']]), 'mode', 'glitch'),
        ],
      },
      guide: {
        howItWorks: [
          'Unicode has "combining marks" (accents and similar) that attach to the character before them.',
          'The generator stacks random combining marks above, through and/or below every letter - the more intensity, the taller the stack.',
          'Clean mode does the opposite: it removes all combining marks, turning Zalgo text back into plain letters.',
        ],
        requirements: ['Some text - a name, a word or a short message.'],
        tips: [
          'Lower intensity (1-3) stays readable and fits better in usernames and posts.',
          'Each letter gets several invisible characters, so glitch text uses up character limits quickly.',
          'Clean mode also removes ordinary accents (é → e).',
        ],
        limitations: ['Some apps strip combining marks or limit how many are shown.', 'Screen readers read glitch text poorly - avoid it for important information.'],
        privacy: browserOnly,
        examples: [
          { label: 'Spooky', input: { text: 'Hello darkness', intensity: 3 } },
          { label: 'Maximum chaos', input: { text: 'ERROR', intensity: 10 } },
          { label: 'Clean glitch text', input: { mode: 'clean', text: 'H̸̢͙̓e̵̛͈l̶̞͒l̴̩̈́ơ̷̹' } },
        ],
      },
      faqs: [
        { q: 'What is Zalgo text?', a: 'Text decorated with many Unicode combining marks so letters seem to "bleed" up and down. It is named after an internet horror meme.' },
        { q: 'Where can I use glitch text?', a: 'Most places that accept Unicode: Discord, X, Instagram bios, games and documents. Some sites strip or limit combining marks.' },
        { q: 'How do I remove glitch effects from text?', a: 'Choose "Clean glitch text", paste the text and run - all combining marks are removed.' },
        { q: 'Why is the result so long?', a: 'Every mark is a separate (invisible-width) character. At high intensity one letter can carry 30 marks.' },
      ],
    },

    // 2. Bubble / fancy text
    {
      name: 'Bubble Text Generator',
      slug: 'bubble-text-generator',
      shortDesc: 'Convert text into ⓑⓤⓑⓑⓛⓔ letters and 15 other fancy fonts',
      longDesc: 'Turn letters and numbers into bubble letters, bold, italic, script, gothic, double-struck, monospace, small caps, strikethrough and more Unicode styles you can paste anywhere - or see every style at once.',
      type: 'FUN',
      processorConfig: {
        module: m,
        compactInput: true,
        runLabel: 'Convert',
        options: [
          select('style', 'Style', [
            ['all', 'Show all styles'],
            ['outline', 'Bubble ⓐⓑⓒ'],
            ['filled', 'Filled bubble 🅐🅑🅒'],
            ['bold', 'Bold 𝐀𝐁𝐂'],
            ['italic', 'Italic 𝐴𝐵𝐶'],
            ['bold-italic', 'Bold italic 𝑨𝑩𝑪'],
            ['script', 'Script 𝓐𝓑𝓒'],
            ['fraktur', 'Gothic 𝕬𝕭𝕮'],
            ['double-struck', 'Double-struck 𝔸𝔹ℂ'],
            ['sans-bold', 'Sans bold 𝗔𝗕𝗖'],
            ['monospace', 'Monospace 𝙰𝙱𝙲'],
            ['fullwidth', 'Wide ＡＢＣ'],
            ['squared', 'Squared 🄰🄱🄲'],
            ['negative-squared', 'Negative squared 🅰🅱🅲'],
            ['small-caps', 'Small caps ᴀʙᴄ'],
            ['strike', 'Strikethrough'],
            ['underline', 'Underline'],
          ], 'outline'),
        ],
      },
      guide: {
        howItWorks: [
          'These are not fonts: each letter is swapped for a look-alike Unicode character (for example ⓐ is "circled latin small letter a").',
          'Because they are real characters, they keep their style wherever you paste them - bios, posts, usernames, documents.',
          'Strikethrough and underline add a combining line to each character.',
          '"Show all styles" lists every style so you can copy your favourite.',
        ],
        requirements: ['Some text. Letters A-Z and digits are converted; other characters are kept as they are.'],
        tips: [
          'Use fancy text sparingly - screen readers may read each letter as a symbol name, which hurts accessibility.',
          'Squared styles only have capital letters, so text is shown in capitals.',
          'Search engines and in-app search usually cannot find words written in fancy characters.',
        ],
        limitations: ['Accented letters and non-Latin scripts have no fancy equivalents.', 'Older devices may show some characters as empty boxes.'],
        privacy: browserOnly,
        examples: [
          { label: 'All styles', input: { text: 'Hello World 2026', style: 'all' } },
          { label: 'Bubble', input: { text: 'bubble text', style: 'outline' } },
          { label: 'Gothic', input: { text: 'Dark Ages', style: 'fraktur' } },
        ],
      },
      faqs: [
        { q: 'How do fancy text generators work?', a: 'Unicode contains alternate versions of the alphabet for maths and other uses (bold, script, circled...). The tool swaps each letter for its alternate, so the style travels with the text.' },
        { q: 'Can I use this text on Instagram, TikTok or Discord?', a: 'Yes - in bios, captions, names and messages. A few sites block some characters in usernames.' },
        { q: 'Is it bad for accessibility?', a: 'It can be. Screen readers may read "mathematical bold capital H" or skip the text. Keep important information in normal text.' },
        { q: 'Why do some characters show as boxes?', a: 'The device is missing a font for that character. Most modern phones and computers support all these styles.' },
      ],
    },

    // 3. Upside down
    {
      name: 'Upside Down Text Generator',
      slug: 'upside-down-text-generator',
      shortDesc: 'Flip text upside down (ʇxǝʇ uʍop ǝpısdn)',
      longDesc: 'Turn text upside down using look-alike Unicode characters - rotated 180° so it reads correctly when the screen is turned around, or with each letter flipped in place.',
      type: 'FUN',
      processorConfig: { module: m, compactInput: true, runLabel: 'Flip', options: [checkbox('reverse', 'Rotate fully (reverse the order too)', true)] },
      guide: {
        howItWorks: [
          'Each letter, digit and punctuation mark is replaced with a character that looks like it upside down (e → ǝ, ? → ¿).',
          'With full rotation the order of letters and lines is reversed as well, so the text reads correctly when you turn your phone around.',
          'Untick full rotation to flip each letter but keep the reading order.',
        ],
        requirements: ['Some text in English letters, numbers and common punctuation.'],
        tips: ['Great for jokes, puzzles and eye-catching bios.', 'Running the result through the tool again flips most text back.'],
        limitations: ['A few capital letters have no perfect upside-down twin and use the closest match.', 'Accented letters and other alphabets are not flipped.'],
        privacy: browserOnly,
        examples: [
          { label: 'Hello world!', input: { text: 'Hello world!' } },
          { label: 'Two lines', input: { text: 'Turn your\nphone around' } },
          { label: 'Flip letters only', input: { text: 'Australia', reverse: false } },
        ],
      },
      faqs: [
        { q: 'How does upside down text work?', a: 'There is no upside-down font. The tool swaps each character for a different Unicode character that happens to look like it rotated 180°.' },
        { q: 'Can I paste it anywhere?', a: 'Yes - it is ordinary Unicode text, so it works in messages, social media, games and documents.' },
        { q: 'Why is my text backwards?', a: 'Turning text upside down also reverses its order, so it reads correctly when the screen is rotated. Untick "Rotate fully" to keep the original order.' },
        { q: 'Can I flip it back?', a: 'Yes - paste the upside-down text and flip it again.' },
      ],
    },

    // 4. Dice
    {
      name: 'Dice Roller',
      slug: 'dice-roller',
      shortDesc: 'Roll virtual dice, including RPG notation like 2d20kh1+5',
      longDesc: 'Roll one or more fair dice with any number of sides (d4, d6, d8, d10, d12, d20, d100), or type tabletop notation such as 3d6+2, 4d6kh3 (keep highest 3) or 2d20kh1 (advantage) for several rolls at once.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Roll',
        options: [
          field('count', 'Number of dice', 'number', { min: 1, max: 100, default: 2 }),
          select('sides', 'Dice type', [['6', 'd6'], ['4', 'd4'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20'], ['100', 'd100']]),
          field('notation', 'Or dice notation (optional)', 'text', { wide: true, placeholder: '1d20+5, 2d6+3, 4d6kh3' }),
        ],
      },
      guide: {
        howItWorks: [
          'Each die is rolled with your browser\'s cryptographically secure random generator, so every face is equally likely.',
          'Choose a number of dice and a die type, or type notation: NdS rolls N dice with S sides, +M / -M adds a modifier, khX keeps the highest X and klX the lowest.',
          'Separate several rolls with commas, e.g. "1d20+5, 2d6+3" for an attack and its damage.',
          'Totals, averages and the highest and lowest roll are shown; a natural 20 on a d20 is celebrated.',
        ],
        requirements: ['Nothing - pick your dice or type notation.'],
        tips: [
          'Advantage in D&D 5e: 2d20kh1. Disadvantage: 2d20kl1.',
          'Classic ability scores: 4d6kh3 (roll four, keep the best three).',
          'd% is the same as d100.',
        ],
        limitations: ['At most 100 dice per roll and 20 rolls at a time.', 'Exploding dice and rerolls are not supported.'],
        privacy: browserOnly,
        examples: [
          { label: '2 × d6', input: { count: 2, sides: '6' } },
          { label: 'd20 with advantage +5', input: { notation: '2d20kh1+5' } },
          { label: 'Attack + damage', input: { notation: '1d20+7, 2d6+4' } },
          { label: 'Ability scores', input: { notation: '4d6kh3, 4d6kh3, 4d6kh3, 4d6kh3, 4d6kh3, 4d6kh3' } },
        ],
      },
      faqs: [
        { q: 'Are the dice fair?', a: 'Yes. Rolls use crypto.getRandomValues with rejection sampling, so each face has exactly the same chance - fairer than many physical dice.' },
        { q: 'What does 4d6kh3 mean?', a: 'Roll four six-sided dice and keep the highest three - the classic way to roll D&D ability scores.' },
        { q: 'How do I roll with advantage?', a: 'Type 2d20kh1 (keep the higher of two d20s). For disadvantage use 2d20kl1. Add +5 for your modifier: 2d20kh1+5.' },
        { q: 'Can I roll dice with unusual numbers of sides?', a: 'Yes - notation accepts any die from d2 to d1000, such as d3 or d30.' },
      ],
    },

    // 5. Coin flip
    {
      name: 'Virtual Coin Flip',
      slug: 'virtual-coin-flip',
      shortDesc: 'Flip a fair coin online - once or a thousand times',
      longDesc: 'Flip a fair virtual coin once, or many times to see the heads/tails tally, percentage and longest streak.',
      type: 'FUN',
      processorConfig: { module: m, noTextInput: true, runLabel: 'Flip', options: [field('count', 'Number of flips', 'number', { min: 1, max: 1000, default: 1 })] },
      guide: {
        howItWorks: [
          'Each flip uses your browser\'s secure random generator, giving exactly 50% heads and 50% tails odds.',
          'With many flips you get the sequence (H/T), the totals, the percentage of heads and the longest run of the same side.',
        ],
        requirements: ['Nothing - choose how many flips.'],
        tips: [
          'Flip 100 or 1,000 times to see the law of large numbers: the percentage drifts towards 50%.',
          'Long streaks are normal: in 100 flips a run of 6 or 7 is common.',
        ],
        limitations: ['At most 1,000 flips at once.'],
        privacy: browserOnly,
        examples: [
          { label: 'One flip', input: { count: 1 } },
          { label: 'Best of 3', input: { count: 3 } },
          { label: '1,000 flips', input: { count: 1000 } },
        ],
      },
      faqs: [
        { q: 'Is this coin flip really 50/50?', a: 'Yes. It uses a cryptographically secure random generator, so heads and tails are exactly equally likely and each flip is independent.' },
        { q: 'Why did I get 5 heads in a row?', a: 'Streaks are a normal part of randomness. The chance of 5 heads in a row is 1 in 32, so in 100 flips it usually happens at least once.' },
        { q: 'Is a real coin fair?', a: 'Almost - studies suggest a tossed coin lands on the side it started on about 51% of the time. A virtual coin has no such bias.' },
        { q: 'Can I use it to make decisions?', a: 'Of course. A tip: if you feel disappointed by the result, that tells you what you really wanted.' },
      ],
    },

    // 6. Aim Trainer
    widget('Aim Trainer', 'aim-trainer', 'Test and improve your mouse aim and reaction time', 'Click targets as fast as you can to measure your reaction time and accuracy. Choose 15, 30 or 50 targets and small, medium or large sizes, and beat your personal best for each setting.', 'aim-trainer', {
      guide: {
        howItWorks: [
          'A target appears at a random spot; the timer measures how long you take to click it.',
          'Clicks that miss the target lower your accuracy.',
          'After the last target you see your average and fastest time, accuracy and a rating. Your best average for each setting is saved in your browser.',
        ],
        requirements: ['A mouse, trackpad or touch screen. A mouse gives the most consistent results.'],
        tips: [
          'Smaller targets train precision; larger ones train speed.',
          'Warm up with a few rounds - results usually improve by 10-20%.',
          'Use the same setting to compare your progress over time.',
        ],
        limitations: ['Times include your display and input device latency, so results vary between computers.'],
        privacy: 'Your scores are stored only in this browser (local storage).',
      },
      faqs: [
        { q: 'What is a good aim trainer score?', a: 'With medium targets, under 400 ms average is excellent, 400-550 ms is good, and most people start around 600-750 ms.' },
        { q: 'Does accuracy matter?', a: 'Yes - fast but sloppy clicking is penalised by accuracy. Aim for 95% or more.' },
        { q: 'Why are my times slower on a laptop?', a: 'Trackpads, wireless mice and 60 Hz screens all add delay. A wired mouse and high-refresh screen give lower times.' },
        { q: 'Where are my best scores kept?', a: 'In your browser\'s local storage, separately for each target count and size. Clearing site data resets them.' },
      ],
    }),

    // 7. Age Calculator
    {
      name: 'Age Calculator',
      slug: 'age-calculator',
      shortDesc: 'Calculate exact age in years, months and days',
      longDesc: 'Calculate exact age from a date of birth - years, months and days, plus totals in months, weeks, days and hours, the next birthday, star sign, generation and when you turn 10,000 (or 15,000...) days old.',
      type: 'FUN',
      featured: true,
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Calculate',
        options: [
          field('birthDate', 'Date of birth', 'date', { wide: true }),
          field('asOf', 'Age on (leave empty for today)', 'date', { wide: true }),
        ],
      },
      guide: {
        howItWorks: [
          'Age is counted in whole calendar months, then the remaining days - the way people (and most legal systems) count age.',
          'Birthdays on 29 February are handled: in non-leap years the month ends on the 28th.',
          'Totals show the age in months, weeks, days and approximate hours, and the next round-number day milestone.',
          'Fill in "Age on" to find someone\'s age on a past or future date.',
        ],
        requirements: ['A date of birth. Optionally a second date to measure age on.'],
        tips: [
          'Use "Age on" for forms that ask your age on a specific date, such as exam or competition cut-off dates.',
          'Your 10,000th day is around age 27 - a fun day to celebrate.',
        ],
        limitations: ['Dates are calendar dates; time of birth and time zones are not considered.', 'Generation ranges are approximate and vary between sources.'],
        privacy: browserOnly,
        examples: [
          { label: 'Born 15 May 1990', input: { birthDate: '1990-05-15' } },
          { label: 'Leap day birthday', input: { birthDate: '2000-02-29', asOf: '2025-03-01' } },
          { label: 'Age on a cut-off date', input: { birthDate: '2008-09-01', asOf: '2026-08-31' } },
        ],
      },
      faqs: [
        { q: 'How is age calculated exactly?', a: 'By counting complete calendar months from the birth date, converting 12 months to a year, and then counting the remaining days.' },
        { q: 'When does someone born on 29 February have a birthday?', a: 'In non-leap years most countries treat 1 March (and some 28 February) as the birthday. The calculator counts the month as complete at the end of February.' },
        { q: 'How many days old am I?', a: 'Enter your date of birth - "Total days" shows it, and the next milestone (like 10,000 days) shows the date you will reach it.' },
        { q: 'Which generation am I?', a: 'Roughly: Baby Boomers 1946-1964, Gen X 1965-1980, Millennials 1981-1996, Gen Z 1997-2012, Gen Alpha 2013 onwards.' },
      ],
    },

    // 8. Between Dates
    {
      name: 'Between Dates Calculator',
      slug: 'between-dates-calculator',
      shortDesc: 'Count days between dates, or add and subtract days',
      longDesc: 'Find the number of days, weeks, months and business days between two dates - or add or subtract days, business days, weeks, months or years from a date to find a deadline.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Calculate',
        options: [
          select('mode', 'I want to', [['difference', 'Count the time between two dates'], ['add', 'Add or subtract from a date']]),
          field('startDate', 'Start date', 'date'),
          when(field('endDate', 'End date', 'date'), 'mode', 'difference'),
          when(checkbox('includeEnd', 'Include the end date', false), 'mode', 'difference'),
          when(select('direction', 'Add or subtract', [['add', 'Add'], ['subtract', 'Subtract']]), 'mode', 'add'),
          when(field('amount', 'Amount', 'number', { min: 0, max: 100000, default: 30 }), 'mode', 'add'),
          when(select('unit', 'Unit', [['days', 'Days'], ['business-days', 'Business days (Mon-Fri)'], ['weeks', 'Weeks'], ['months', 'Months'], ['years', 'Years']]), 'mode', 'add'),
        ],
      },
      guide: {
        howItWorks: [
          'Dates are treated as calendar days, so daylight-saving changes never add or lose a day.',
          'Counting mode gives total days, weeks and days, years-months-days, business days (Monday-Friday) and weekend days. Tick "Include the end date" to count both ends.',
          'Add mode moves a date forward or back. Months and years land on the same day number, clamped to the end of shorter months (31 January + 1 month = 28/29 February).',
          'Business days skip Saturdays and Sundays.',
        ],
        requirements: ['A start date, plus an end date (counting) or an amount to add or subtract.'],
        tips: [
          'Notice periods and invoice terms: add 30 days, or 10 business days, from today.',
          'Counting days in a holiday or a hotel stay? Untick "Include the end date" for nights, tick it for days.',
        ],
        limitations: ['Public holidays are not known, so business days only skip weekends.'],
        privacy: browserOnly,
        examples: [
          { label: 'Days in 2026', input: { startDate: '2026-01-01', endDate: '2026-12-31', includeEnd: true } },
          { label: '90 days from a date', input: { mode: 'add', startDate: '2026-10-21', amount: 90, unit: 'days' } },
          { label: '10 business days', input: { mode: 'add', startDate: '2026-10-23', amount: 10, unit: 'business-days' } },
          { label: 'Months back', input: { mode: 'add', startDate: '2026-03-31', amount: 1, unit: 'months', direction: 'subtract' } },
        ],
      },
      faqs: [
        { q: 'Should I include the end date?', a: 'It depends what you count. From Monday to Friday is 4 days apart (4 nights), but 5 days if you count both Monday and Friday (e.g. days of a conference).' },
        { q: 'What counts as a business day?', a: 'Monday to Friday. Public holidays differ by country and are not excluded, so subtract them yourself if needed.' },
        { q: 'What is 31 January plus one month?', a: 'There is no 31 February, so the result is the last day of February (28 or 29). This matches how banks and most software add months.' },
        { q: 'How many weeks are between two dates?', a: 'Count the days and the tool shows them as weeks plus days, e.g. "12 weeks 3 days".' },
      ],
    },

    // 9. BMI
    {
      name: 'BMI Calculator',
      slug: 'bmi-calculator',
      shortDesc: 'Calculate your body mass index and healthy weight range',
      longDesc: 'Calculate BMI from height and weight in metric or imperial units, with the adult BMI category (WHO or the lower Asian/Indian cut-offs), healthy weight range in kg and lb, how far you are from it, BMI Prime and the Ponderal Index.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Calculate BMI',
        options: [
          select('units', 'Units', [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft, in)']]),
          when(field('weightKg', 'Weight (kg)', 'number', { min: 1, default: 70 }), 'units', 'metric'),
          when(field('heightCm', 'Height (cm)', 'number', { min: 30, default: 175 }), 'units', 'metric'),
          when(field('weightLb', 'Weight (lb)', 'number', { min: 1, default: 154 }), 'units', 'imperial'),
          when(field('heightFt', 'Height (ft)', 'number', { min: 1, default: 5 }), 'units', 'imperial'),
          when(field('heightIn', 'Height (in)', 'number', { min: 0, max: 11, default: 9 }), 'units', 'imperial'),
          select('standard', 'BMI cut-offs', [['who', 'WHO (international)'], ['asian', 'Asian / Indian (lower)']]),
        ],
      },
      guide: {
        howItWorks: [
          'BMI = weight in kilograms ÷ (height in metres)². Imperial values are converted first.',
          'The result is placed in the WHO adult categories: underweight (below 18.5), healthy (18.5-24.9), overweight (25-29.9) and obesity (30+).',
          'The healthy weight range for your height, and how much you would need to gain or lose to reach it, are shown.',
          'BMI Prime is your BMI divided by the top of the healthy range (25, or 23 with Asian cut-offs) - below 1.0 means within or under the healthy upper limit.',
          'The Ponderal Index (weight ÷ height³) is shown too - it is less affected by being very tall or very short.',
          'Choose the Asian / Indian cut-offs for South Asian adults: healthy up to 22.9, overweight from 23, obese from 25.',
        ],
        requirements: ['Your height and weight. For adults aged 18 and over.'],
        tips: [
          'BMI is a quick screening number, not a diagnosis - waist size, fitness and body composition matter too.',
          'Athletes with lots of muscle often show a "overweight" BMI while being healthy.',
          'Some health bodies use lower thresholds for people of Asian heritage (overweight from 23).',
        ],
        limitations: [
          'Not suitable for children and teenagers (who need age- and sex-specific percentiles), pregnant women, or very muscular people.',
          'This tool gives general information, not medical advice. Talk to a doctor about your health.',
        ],
        privacy: browserOnly,
        examples: [
          { label: '70 kg, 175 cm', input: { units: 'metric', weightKg: 70, heightCm: 175 } },
          { label: '200 lb, 5 ft 10 in', input: { units: 'imperial', weightLb: 200, heightFt: 5, heightIn: 10 } },
          { label: '52 kg, 172 cm', input: { units: 'metric', weightKg: 52, heightCm: 172 } },
          { label: '68 kg, 168 cm (Asian cut-offs)', input: { units: 'metric', weightKg: 68, heightCm: 168, standard: 'asian' } },
        ],
      },
      faqs: [
        { q: 'What is a healthy BMI?', a: 'For adults, 18.5 to 24.9 is considered a healthy weight range by the WHO. Below 18.5 is underweight, 25-29.9 overweight and 30 or more obesity.' },
        { q: 'Is BMI accurate?', a: 'It is a useful rough guide for populations, but it does not know how much of your weight is muscle or fat, or where fat is stored. Waist measurement adds useful information.' },
        { q: 'Can children use this BMI calculator?', a: 'No - children and teens need BMI-for-age percentile charts, because healthy BMI changes as they grow.' },
        { q: 'What is BMI Prime?', a: 'Your BMI divided by 25, the upper limit of the healthy range. A BMI Prime of 1.1 means you are 10% above that limit.' },
        { q: 'Why is there a separate Asian BMI range?', a: 'At the same BMI, South Asians tend to carry more body fat and have a higher risk of diabetes and heart disease. Indian guidelines therefore treat a BMI of 23 as overweight and 25 as obese.' },
        { q: 'What is the Ponderal Index?', a: 'Weight divided by height cubed (kg/m³). Because it uses height³, it gives fairer results than BMI for very tall or very short people; 11-15 is typical for adults.' },
      ],
    },

    // 10. Profit
    {
      name: 'Profit Calculator',
      slug: 'profit-calculator',
      shortDesc: 'Calculate profit, margin, markup and break-even point',
      longDesc: 'Work out profit, profit margin and markup from your cost and selling price; add fixed costs to find your break-even point, or enter a target margin to get the price you need to charge.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Calculate',
        options: [
          field('cost', 'Cost per unit', 'number', { min: 0 }),
          field('price', 'Selling price per unit', 'number', { min: 0 }),
          field('quantity', 'Units sold', 'number', { min: 1, default: 1 }),
          field('fixedCosts', 'Fixed costs (rent, tools...)', 'number', { min: 0, default: 0 }),
          field('targetMargin', 'Target margin % (optional)', 'number', { min: 0, max: 99.99 }),
        ],
      },
      guide: {
        howItWorks: [
          'Revenue = price × units; total cost = cost per unit × units + fixed costs; profit = revenue - total cost.',
          'Margin is profit as a share of the selling price; markup is profit as a share of the cost.',
          'With fixed costs, the break-even point is the number of units at which profit reaches zero.',
          'With a target margin, the tool calculates the price you need: cost ÷ (1 - margin).',
        ],
        requirements: ['Your cost per unit and selling price. Fixed costs and a target margin are optional.'],
        tips: [
          'A 50% markup is only a 33% margin - mixing them up is a common pricing mistake.',
          'Include shipping, platform fees and payment fees in your cost per unit.',
          'Use the target margin to set prices: for a 40% margin on a $30 cost, charge $50.',
        ],
        limitations: ['Taxes (VAT/sales tax) are not included - enter prices without tax.'],
        privacy: browserOnly,
        examples: [
          { label: 'Cost 60, price 100', input: { cost: 60, price: 100, quantity: 10 } },
          { label: 'Break-even', input: { cost: 8, price: 20, quantity: 100, fixedCosts: 1500 } },
          { label: 'Price for 40% margin', input: { cost: 30, price: 45, targetMargin: 40 } },
        ],
      },
      faqs: [
        { q: 'What is the difference between margin and markup?', a: 'Both use the same profit, divided by different numbers. Margin = profit ÷ price; markup = profit ÷ cost. Buying at 60 and selling at 100 is a 40% margin but a 66.7% markup.' },
        { q: 'How do I calculate the selling price from a margin?', a: 'Price = cost ÷ (1 - margin). For a 25% margin on an 80 cost: 80 ÷ 0.75 = 106.67.' },
        { q: 'What is the break-even point?', a: 'The number of sales needed to cover your fixed costs: fixed costs ÷ profit per unit. Every sale after that is profit.' },
        { q: 'What is a good profit margin?', a: 'It varies widely by industry - grocery retail runs at a few percent, while software can exceed 70%. Compare with businesses like yours.' },
      ],
    },

    // 11. Interest
    {
      name: 'Interest Calculator',
      slug: 'interest-calculator',
      shortDesc: 'Calculate simple and compound interest on savings',
      longDesc: 'Calculate simple or compound interest on savings or investments, with optional monthly contributions, the effective annual rate (APY), how long until your money doubles, inflation-adjusted value and a year-by-year table.',
      type: 'FUN',
      processorConfig: {
        module: m,
        noTextInput: true,
        runLabel: 'Calculate',
        options: [
          field('principal', 'Starting amount', 'number', { min: 0, default: 1000 }),
          field('rate', 'Annual interest rate (%)', 'number', { default: 5 }),
          field('years', 'Years', 'number', { min: 0.1, max: 100, default: 10 }),
          field('monthlyContribution', 'Monthly contribution', 'number', { min: 0, default: 0 }),
          select('compounding', 'Compounding', [['12', 'Monthly'], ['1', 'Yearly'], ['4', 'Quarterly'], ['365', 'Daily'], ['simple', 'Simple interest (none)']]),
          field('inflation', 'Inflation % (optional)', 'number', { default: 0 }),
        ],
      },
      guide: {
        howItWorks: [
          'Compound interest earns interest on previous interest: balance = amount × (1 + rate ÷ n)^(n × years), where n is how often interest is added.',
          'Monthly contributions are added at the end of each month and grow at the same rate.',
          'Simple interest pays interest on the starting amount only.',
          'The APY shows the real yearly growth after compounding, and inflation turns the final balance into today\'s money.',
        ],
        requirements: ['A starting amount, an annual rate and a number of years.'],
        tips: [
          'Rule of 72: divide 72 by the rate to estimate how many years it takes to double (72 ÷ 6% ≈ 12 years).',
          'Starting early matters more than contributing more - compare 10 and 30 years.',
          'Compare savings accounts by APY, not the headline rate.',
        ],
        limitations: ['Rates are assumed constant; real investments go up and down.', 'Taxes and fees are not included.'],
        privacy: browserOnly,
        examples: [
          { label: '1,000 at 5% for 10 years', input: { principal: 1000, rate: 5, years: 10 } },
          { label: 'Saving 200 a month', input: { principal: 0, rate: 7, years: 30, monthlyContribution: 200 } },
          { label: 'After 3% inflation', input: { principal: 10000, rate: 4, years: 20, inflation: 3 } },
          { label: 'Simple interest', input: { principal: 5000, rate: 6, years: 3, compounding: 'simple' } },
        ],
      },
      faqs: [
        { q: 'What is the difference between simple and compound interest?', a: 'Simple interest is paid only on your original amount. Compound interest is also paid on the interest already earned, so growth speeds up over time.' },
        { q: 'What is APY?', a: 'Annual Percentage Yield - the true yearly return once compounding is included. 5% compounded monthly is an APY of about 5.12%.' },
        { q: 'How long does it take to double my money?', a: 'Roughly 72 ÷ interest rate years (the rule of 72). The calculator shows the exact figure for your rate and compounding.' },
        { q: 'Why adjust for inflation?', a: 'Prices rise over time, so a future sum buys less. The inflation-adjusted value shows what your final balance is worth in today\'s money.' },
      ],
    },

    // 12. GPA
    {
      name: 'GPA Calculator',
      slug: 'gpa-calculator',
      shortDesc: 'Calculate your grade point average (weighted or unweighted)',
      longDesc: 'Calculate your GPA on a 4.0 or 4.3 scale from letter grades, grade points or percentages. Enter one course per line as "Course, Grade, Credits"; turn on weighting for Honors (+0.5) and AP/IB (+1.0) courses.',
      type: 'FUN',
      processorConfig: {
        module: m,
        runLabel: 'Calculate GPA',
        inputLabel: 'Courses (Course, Grade, Credits)',
        compactInput: true,
        placeholder: 'Math, A-, 4\nHistory, B+, 3\nChemistry, A, 4',
        options: [select('scale', 'Scale', [['4.0', '4.0 (A+ = 4.0)'], ['4.3', '4.3 (A+ = 4.3)']]), checkbox('weighted', 'Weighted (Honors +0.5, AP/IB +1.0)', false)],
      },
      guide: {
        howItWorks: [
          'Each grade becomes grade points (A = 4.0, A- = 3.7, B+ = 3.3 ... F = 0). Percentages are converted to letters first (93+ = A, 90-92 = A-...).',
          'GPA = Σ(grade points × credits) ÷ Σ credits, so courses with more credits count more.',
          'With weighting on, courses whose names contain "Honors" get +0.5 and "AP" or "IB" get +1.0; the unweighted GPA is shown too.',
        ],
        requirements: ['One course per line: name, grade and credits, separated by commas, tabs or spaces.'],
        tips: [
          'Copy your courses from a spreadsheet - tab-separated rows work.',
          'Universities often recalculate GPA their own way, ignoring weighting or some courses.',
          'Grade points like 3.7 can be entered directly instead of letters.',
        ],
        limitations: ['Grading scales differ between schools and countries; check your school\'s scale.', 'Pass/fail courses should be left out.'],
        privacy: browserOnly,
        examples: [
          { label: 'Letter grades', input: { text: 'Math, A-, 4\nHistory, B+, 3\nChemistry, A, 4\nArt, B, 2' } },
          { label: 'Weighted with AP', input: { text: 'AP Biology, A, 4\nHonors English, B+, 4\nSpanish, A-, 3', weighted: true } },
          { label: 'Percentages', input: { text: 'Physics, 91, 4\nLiterature, 86, 3\nStatistics, 95, 3' } },
        ],
      },
      faqs: [
        { q: 'How is GPA calculated?', a: 'Multiply each course\'s grade points by its credits, add them up, and divide by the total credits.' },
        { q: 'What is the difference between weighted and unweighted GPA?', a: 'Unweighted GPA uses the plain 0-4.0 scale. Weighted GPA adds extra points for harder classes (Honors, AP, IB), so it can go above 4.0.' },
        { q: 'Is an A+ worth 4.0 or 4.3?', a: 'It depends on the school. Most US high schools cap at 4.0; some colleges give 4.3. Choose the scale your school uses.' },
        { q: 'How do percentages convert to letters?', a: 'This tool uses the common US scale: 97+ A+, 93-96 A, 90-92 A-, 87-89 B+ ... below 60 F. Your school may use different cut-offs.' },
      ],
    },

    // 13-16. Time widgets
    widget('Count Down Timer', 'count-down-timer', 'Online countdown timer with alarm and notification', 'Count down from any time or to a specific date, with presets, a label, an alarm sound, a desktop notification and the time remaining in the browser tab.', 'countdown', {
      guide: {
        howItWorks: [
          'Set hours, minutes and seconds (or pick a preset), or choose a date and time to count down to.',
          'The timer uses the clock\'s end time, so it stays accurate even if the tab is in the background.',
          'When time is up an alarm beeps and, if you allow it, a desktop notification appears. The time left also shows in the tab title.',
        ],
        requirements: ['A browser with sound enabled. Allow notifications if you want an alert while using other apps.'],
        tips: ['25 minutes is the classic Pomodoro work session.', 'Use +1 min to extend a running timer.', 'Press Space to start or pause.'],
        limitations: ['The timer stops if you close the tab or the computer sleeps.', 'Some browsers mute sound until you interact with the page.'],
        privacy: 'The timer runs in your browser; nothing is stored or sent.',
      },
      faqs: [
        { q: 'Will the timer keep running in another tab?', a: 'Yes - it is based on the end time, so it stays accurate in the background. Turn on notifications to be alerted while you work elsewhere.' },
        { q: 'Why did I not hear the alarm?', a: 'Check that the tab is not muted and your volume is up. Browsers may block sound on pages you have not clicked yet.' },
        { q: 'Can I count down to a date?', a: 'Yes - choose "Count down to a date" and pick the date and time, for example a holiday or a launch.' },
        { q: 'What is the Pomodoro technique?', a: 'Work for 25 minutes, then take a 5-minute break; after four rounds take a longer break. Use the 25 min and 5 min presets.' },
      ],
    }),
    widget('Stop Watch', 'stop-watch', 'Online stopwatch with laps and keyboard shortcuts', 'A precise online stopwatch with lap times, fastest and slowest laps highlighted, the average lap, keyboard shortcuts and laps you can copy into a spreadsheet.', 'stopwatch', {
      guide: {
        howItWorks: [
          'The stopwatch measures time with your browser\'s high-resolution clock and shows hundredths of a second.',
          'Laps record the time since the previous lap and the total; the fastest lap is green and the slowest red.',
          'Copy laps puts a tab-separated table on your clipboard, ready to paste into Excel or Google Sheets.',
        ],
        requirements: ['Nothing. Keyboard: Space start/pause, L lap, R reset.'],
        tips: ['Use laps for intervals, swimming lengths or presentation sections.', 'Pausing keeps the time; Reset clears it and the laps.'],
        limitations: ['The display updates with the screen refresh rate; recorded times are precise to a few milliseconds.', 'Closing the tab loses the time.'],
        privacy: 'Everything runs in your browser.',
      },
      faqs: [
        { q: 'How accurate is this stopwatch?', a: 'It uses performance.now(), accurate to well under a millisecond. Your reaction time when pressing start and stop (about 0.2 s) matters far more.' },
        { q: 'Can I use the keyboard?', a: 'Yes: Space starts and pauses, L records a lap, R resets.' },
        { q: 'How do I save my lap times?', a: 'Click "Copy laps" and paste into a spreadsheet, notes app or email.' },
        { q: 'Does it keep running in the background?', a: 'Yes - time is calculated from the start time, so switching tabs does not affect it.' },
      ],
    }),
    widget('Scientific Calculator', 'scientific-calculator', 'Online scientific calculator with history', 'A scientific calculator with trigonometry, logarithms, powers, roots, factorials, degree/radian modes, Ans, history and full keyboard support.', 'scientific-calculator', {
      featured: true,
      guide: {
        howItWorks: [
          'Type or click an expression; it is evaluated with the standard order of operations (brackets, powers, ×÷, +-).',
          'Trigonometric functions use degrees or radians - switch with DEG/RAD.',
          'Ans holds the last result; history lets you reuse earlier calculations with one click.',
        ],
        requirements: ['Nothing. Use the buttons or your keyboard (digits, + - * / ^ ( ) ! and Enter).'],
        tips: [
          'Implicit multiplication works: 2π or 3(4+5).',
          'n! is the factorial: 5! = 120.',
          'log is base 10 and ln is the natural logarithm.',
        ],
        limitations: ['Numbers use standard double precision (about 15-16 significant digits).', 'Complex numbers and symbolic algebra are not supported.'],
        privacy: 'Calculations run in your browser.',
      },
      faqs: [
        { q: 'Degrees or radians?', a: 'Use DEG for everyday angles (sin 30 = 0.5) and RAD for maths and physics formulas where angles are in radians (sin(π/6) = 0.5).' },
        { q: 'What does Ans do?', a: 'It inserts the previous result, so you can continue a calculation: e.g. Ans × 2.' },
        { q: 'Why does 0.1 + 0.2 sometimes look odd in other calculators?', a: 'Computers store decimals in binary, which causes tiny rounding errors. This calculator rounds the display to hide them.' },
        { q: 'Can I use my keyboard?', a: 'Yes - type numbers and operators, press Enter for =, Backspace to delete and Escape to clear.' },
      ],
    }),
    widget('World Clock', 'world-clock', 'Current time around the world and a time zone converter', 'See the current time in cities around the world, add any time zone, see how far ahead or behind each is, and convert a time to find a good slot for a call.', 'world-clock', {
      guide: {
        howItWorks: [
          'Times come from your device clock and the IANA time zone database built into your browser, including daylight saving time.',
          'Each city shows how many hours it is ahead of or behind you.',
          'Pick a date and time in "Convert a time" to see that moment in every city, with a note on whether it falls in working hours (9:00-18:00).',
          'Your list of cities is saved in your browser.',
        ],
        requirements: ['Nothing. Add cities by their time zone name, e.g. Europe/Paris or America/Los_Angeles.'],
        tips: [
          'Planning a meeting across zones? Convert a time and look for the slot that is inside working hours everywhere.',
          'Some zones are offset by 30 or 45 minutes (India +5:30, Nepal +5:45).',
          'Daylight saving changes on different dates in different countries, so offsets can shift for a few weeks a year.',
        ],
        limitations: ['Accuracy depends on your device\'s clock and its time zone data.'],
        privacy: 'Your city list is stored only in this browser.',
      },
      faqs: [
        { q: 'How do I convert a time between time zones?', a: 'Choose the date and time in your own zone under "Convert a time" - every city card then shows the same moment in its local time.' },
        { q: 'Does it handle daylight saving time?', a: 'Yes. Offsets are calculated for the exact date you view, using your browser\'s up-to-date time zone data.' },
        { q: 'Why are some time zones not a whole number of hours?', a: 'Some countries chose half- or quarter-hour offsets, such as India (UTC+5:30) and Nepal (UTC+5:45).' },
        { q: 'How do I add a city?', a: 'Start typing a time zone name (e.g. Asia/Dubai) and pick it from the list. Time zones are named after a major city in each region.' },
      ],
    }),

    // 17. What is my browser
    {
      name: 'What is My Browser',
      slug: 'what-is-my-browser',
      shortDesc: 'See your browser, OS, screen, CPU, GPU and connection details',
      longDesc: 'Find out which browser and version you use, your operating system, screen size, CPU cores, memory, graphics card, connection type, language, time zone, privacy settings and user agent.',
      type: 'FUN',
      processorConfig: { module: m, noTextInput: true, hideText: true, runLabel: 'Detect my browser' },
      guide: {
        howItWorks: [
          'The tool reads what your browser itself reports through standard web APIs (user agent, screen, navigator, WebGL).',
          'Browser, engine and operating system come from the user agent string; hardware details come from the device APIs that your browser exposes.',
          'Nothing is guessed on our server - it all happens on this page.',
        ],
        requirements: ['Nothing - click "Detect my browser".'],
        tips: [
          'Share the results with tech support so they know exactly what you use (Copy the table).',
          'Chrome and Edge freeze part of the user agent (e.g. macOS 10.15.7) for privacy - that is normal.',
          'Safari and Firefox hide memory and connection details for privacy.',
        ],
        limitations: ['Browsers can be configured to report different values, so details may not be exact.'],
        privacy: 'All details are read in your browser and never sent to our server.',
        examples: [{ label: 'Detect', input: {} }],
      },
      faqs: [
        { q: 'What is a user agent?', a: 'A text string your browser sends to websites to describe itself, its version and your operating system. Sites use it to adapt pages and for statistics.' },
        { q: 'Why does it say macOS 10.15 when I have a newer version?', a: 'Chrome, Edge and Safari freeze the version in the user agent for privacy, so all recent Macs report 10.15.7.' },
        { q: 'Why is memory shown as "8 GB or more"?', a: 'Browsers round the reported memory and cap it (at 8 GB in Chrome) to make devices harder to fingerprint.' },
        { q: 'Is this information sent anywhere?', a: 'No. Everything is read and shown in your browser only.' },
      ],
    },

    // 18. Credit card validator
    {
      name: 'Credit Card Validator',
      slug: 'credit-card-validator',
      shortDesc: 'Check if a card number is valid (Luhn check) and its network',
      longDesc: 'Check card numbers with the Luhn checksum, identify the card network (Visa, Mastercard, Amex...), check the length and see how many digits the security code has. Runs in your browser - numbers are never sent anywhere. Checks the format only, not whether a card is active.',
      type: 'FUN',
      processorConfig: { module: m, compactInput: true, hideText: true, runLabel: 'Validate', inputLabel: 'Card numbers (one per line)', placeholder: '4111 1111 1111 1111' },
      guide: {
        howItWorks: [
          'Spaces and dashes are removed, then the number is checked with the Luhn algorithm - a checksum that catches almost all typing mistakes.',
          'The first digits (the issuer identification number) reveal the network, and the length is checked against that network\'s rules.',
          'Results show only the last four digits, so the full number never appears on screen again.',
        ],
        requirements: ['One or more card numbers, one per line.'],
        tips: [
          'Developers: use the official test numbers from your payment provider (e.g. 4242 4242 4242 4242 for Stripe) - never real cards.',
          'A valid checksum does not mean the card exists, has money, or belongs to the person using it.',
        ],
        limitations: ['The tool cannot check whether a card is real, active or has funds - only the bank can.', 'New card ranges may be identified as "Unknown" until added.'],
        privacy: 'Card numbers are checked in your browser and never sent or stored. Still, avoid pasting real card numbers into websites you do not trust.',
        examples: [
          { label: 'Test cards', input: { text: '4111 1111 1111 1111\n5555 5555 5555 4444\n3782 822463 10005' } },
          { label: 'Typo detected', input: { text: '4111 1111 1111 1112' } },
        ],
      },
      faqs: [
        { q: 'What is the Luhn check?', a: 'A simple checksum built into card numbers. Doubling every second digit and adding everything up must give a multiple of 10. It catches single-digit typos and most swapped digits.' },
        { q: 'Does a valid result mean the card works?', a: 'No - only that the number is correctly formed. Whether the account exists or has funds is known only to the issuing bank.' },
        { q: 'How can I tell the card network from the number?', a: 'By the first digits: 4 = Visa, 51-55 and 2221-2720 = Mastercard, 34/37 = American Express, 6011/65 = Discover, 35 = JCB.' },
        { q: 'Is it safe to enter my card number here?', a: 'The check runs only in your browser and nothing is sent. As a habit, though, only share real card numbers with payment pages you trust.' },
      ],
    },

    // 19. Calendar
    widget('Date Picker Calendar', 'date-picker-calendar', 'Calendar with week numbers, date formats and day counts', 'Browse a monthly calendar with ISO week numbers, jump to any date, and see the day of the year, quarter, leap year, Unix timestamp and the date in several formats.', 'calendar', {
      guide: {
        howItWorks: [
          'The calendar starts on Monday and shows ISO 8601 week numbers (week 1 is the week with the year\'s first Thursday).',
          'Click a day, or use "Jump to a date", to see its details: weekday, week, day of year, quarter, days from today and the Unix timestamp.',
          'Copy the date in ISO, US, European or long format with one click.',
        ],
        requirements: ['Nothing.'],
        tips: [
          'ISO dates (2026-10-21) sort correctly as text - ideal for file names.',
          'US format is month/day; European is day/month - a common source of mix-ups.',
        ],
        limitations: ['Holidays are not shown.'],
        privacy: 'Everything runs in your browser.',
      },
      faqs: [
        { q: 'What is an ISO week number?', a: 'The ISO 8601 standard numbers weeks from Monday to Sunday; week 1 contains the first Thursday of the year. A year has 52 or 53 weeks.' },
        { q: 'Why is 1 January sometimes in week 52 or 53?', a: 'If the year starts on a Friday, Saturday or Sunday, those days belong to the last week of the previous year under the ISO rules.' },
        { q: 'What is a Unix timestamp?', a: 'The number of seconds since 1 January 1970 (UTC). The calendar shows it for midnight UTC of the selected day.' },
        { q: 'Which years are leap years?', a: 'Years divisible by 4, except century years not divisible by 400. So 2024 and 2000 are leap years, but 1900 was not.' },
      ],
    }),

    // 20. YouTube thumbnails
    {
      name: 'YouTube Thumbnail Downloader',
      slug: 'youtube-thumbnail-downloader',
      shortDesc: 'Get thumbnails from any YouTube video or Short',
      longDesc: 'Paste a YouTube link (video, Short, live or youtu.be) to get the video thumbnail in every available size, from 1280×720 down to 320×180, plus the clean watch and short links.',
      type: 'FUN',
      processorConfig: { module: m, compactInput: true, hideText: true, runLabel: 'Get thumbnails', inputLabel: 'YouTube video URL', placeholder: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      guide: {
        howItWorks: [
          'The 11-character video ID is read from your link - watch pages, youtu.be, Shorts, live and embed links all work.',
          'Thumbnails are loaded directly from YouTube\'s image server (img.youtube.com) in four sizes.',
          'Sizes a video does not have (often the 1280×720 version for older videos) are hidden automatically.',
        ],
        requirements: ['A link to a public YouTube video, or just its video ID.'],
        tips: [
          'Right-click an image and choose "Save image as" to download it, or open it in a new tab.',
          'The maximum resolution (maxresdefault) exists only if the uploader provided an HD thumbnail.',
        ],
        limitations: [
          'Thumbnails belong to their creators - ask permission before reusing them, beyond personal reference.',
          'Private and deleted videos have no thumbnails.',
        ],
        privacy: 'The link is read in your browser; your browser then loads the images straight from YouTube.',
        examples: [
          { label: 'Watch link', input: { text: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } },
          { label: 'Short link', input: { text: 'https://youtu.be/jNQXAC9IVRw' } },
        ],
      },
      faqs: [
        { q: 'How do I download a YouTube thumbnail?', a: 'Paste the video link, then right-click the size you want and choose "Save image as". On a phone, long-press the image.' },
        { q: 'Why is the HD thumbnail missing?', a: 'Some (mostly older) videos never had a 1280×720 thumbnail. YouTube returns a small placeholder instead, which the tool hides.' },
        { q: 'Can I use someone else\'s thumbnail?', a: 'Thumbnails are copyrighted by the video creator. Using them for reference is usually fine; publishing them needs permission.' },
        { q: 'Does it work with YouTube Shorts?', a: 'Yes - paste the youtube.com/shorts/... link.' },
      ],
    },
  ],
};
