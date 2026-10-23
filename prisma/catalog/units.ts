import { CatalogCategory, select } from './types';

const units = (group: string, pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label, group }));
const browserOnly = 'Conversions run instantly in your browser.';

/**
 * Unit Converters: 5 tools, each with a full guide (how it works,
 * requirements, tips, limitations, privacy), examples and FAQs.
 * processorConfig.defaults picks the starting From and To units.
 */
export const unitsCatalog: CatalogCategory = {
  category: 'unit-converters',
  tools: [
    // 1. Length
    {
      name: 'Length Converter',
      slug: 'length-converter',
      shortDesc: 'Convert between metres, feet, inches, miles and more',
      longDesc:
        'Convert lengths between millimetres, centimetres, metres, kilometres, inches, feet, yards, miles and nautical miles - with heights shown in feet and inches, every unit at once and a quick-reference chart.',
      type: 'UNIT_CONVERTER',
      featured: true,
      processorConfig: {
        module: 'units',
        defaults: { fromUnit: 'm', toUnit: 'ft' },
        units: [
          ...units('Metric', [['nm', 'Nanometre (nm)'], ['µm', 'Micrometre (µm)'], ['mm', 'Millimetre (mm)'], ['cm', 'Centimetre (cm)'], ['m', 'Metre (m)'], ['km', 'Kilometre (km)']]),
          ...units('Imperial / US', [['thou', 'Thou / mil (0.001 in)'], ['in', 'Inch (in)'], ['ft', 'Foot (ft)'], ['yd', 'Yard (yd)'], ['mi', 'Mile (mi)']]),
          ...units('Nautical', [['nmi', 'Nautical mile (nmi)']]),
        ],
      },
      guide: {
        howItWorks: [
          'Every length is converted to metres first, then to every other unit, using exact international definitions (1 inch = 2.54 cm exactly).',
          'Results update as you type; the highlighted row is your target unit - click any row to make it the target, or copy it.',
          'Heights are also shown in feet and inches (e.g. 1.80 m = 5 ft 10.87 in).',
          'The formula and a quick-reference chart (1, 2, 5, 10... units) help you convert in your head next time.',
        ],
        requirements: ['A number. Decimals and negative values are allowed.'],
        tips: [
          'Quick estimates: 1 inch ≈ 2.5 cm, 1 foot ≈ 30 cm, 1 mile ≈ 1.6 km, 1 km ≈ 0.62 miles.',
          'Use the swap button to reverse the conversion in one click.',
          'A nautical mile (1,852 m) is used at sea and in aviation; a land mile is 1,609.344 m.',
        ],
        limitations: ['Results are rounded to 12 significant digits, more than enough for everyday and engineering use.'],
        privacy: browserOnly,
        examples: [
          { label: 'Height 180 cm', input: { value: 180, fromUnit: 'cm', toUnit: 'ft' } },
          { label: 'Marathon in miles', input: { value: 42.195, fromUnit: 'km', toUnit: 'mi' } },
          { label: '55-inch TV in cm', input: { value: 55, fromUnit: 'in', toUnit: 'cm' } },
          { label: '10,000 steps (8 km)', input: { value: 8, fromUnit: 'km', toUnit: 'mi' } },
        ],
      },
      faqs: [
        { q: 'How many centimetres are in an inch?', a: 'Exactly 2.54 cm. This has been the international definition since 1959, so inch-metric conversions are exact.' },
        { q: 'How do I convert my height to feet and inches?', a: 'Enter your height in centimetres (or metres) and convert to feet - the "In feet and inches" line shows it the usual way, like 5 ft 11 in.' },
        { q: 'What is the difference between a mile and a nautical mile?', a: 'A (statute) mile is 1,609.344 m and is used on roads. A nautical mile is 1,852 m - one minute of latitude - and is used at sea and in the air.' },
        { q: 'What is a thou or mil?', a: 'One thousandth of an inch (0.0254 mm), used in engineering and for material thickness in the US. It is not the same as a millimetre.' },
      ],
    },

    // 2. Weight
    {
      name: 'Weight Converter',
      slug: 'weight-converter',
      shortDesc: 'Convert between kg, lb, oz, stone, carats and more',
      longDesc:
        'Convert weights between kilograms, grams, milligrams, tonnes, pounds, ounces, stone, US and UK tons, carats, grains and troy ounces - with body weights shown in stone and pounds.',
      type: 'UNIT_CONVERTER',
      processorConfig: {
        module: 'units',
        defaults: { fromUnit: 'kg', toUnit: 'lb' },
        units: [
          ...units('Metric', [['mg', 'Milligram (mg)'], ['g', 'Gram (g)'], ['kg', 'Kilogram (kg)'], ['t', 'Tonne (t)']]),
          ...units('Imperial / US', [['oz', 'Ounce (oz)'], ['lb', 'Pound (lb)'], ['st', 'Stone (st)'], ['us-ton', 'US ton (short, 2,000 lb)'], ['uk-ton', 'UK ton (long, 2,240 lb)']]),
          ...units('Precious metals & gems', [['ct', 'Carat (ct)'], ['ozt', 'Troy ounce (ozt)'], ['gr', 'Grain (gr)']]),
        ],
      },
      guide: {
        howItWorks: [
          'Weights are converted through grams using exact definitions (1 lb = 453.59237 g exactly).',
          'Every unit is shown at once; body weights also appear in stone and pounds (UK) and pounds and ounces.',
          'Gold and silver use troy ounces (31.1 g), which are heavier than everyday ounces (28.35 g); gems use carats (0.2 g).',
        ],
        requirements: ['A number. Decimals are allowed.'],
        tips: [
          'Quick estimates: 1 kg ≈ 2.2 lb, 1 lb ≈ 450 g, 1 oz ≈ 28 g, 1 stone = 14 lb ≈ 6.35 kg.',
          'Recipes from the US often use cups (volume) - those need a volume converter, not weight.',
          'Precious metal prices are per troy ounce: use ozt, not oz.',
        ],
        limitations: ['Strictly these are units of mass; on Earth weight and mass are used interchangeably.'],
        privacy: browserOnly,
        examples: [
          { label: 'Body weight 75 kg', input: { value: 75, fromUnit: 'kg', toUnit: 'st' } },
          { label: '8 oz in grams', input: { value: 8, fromUnit: 'oz', toUnit: 'g' } },
          { label: '1 troy oz of gold', input: { value: 1, fromUnit: 'ozt', toUnit: 'g' } },
          { label: 'Suitcase limit 23 kg', input: { value: 23, fromUnit: 'kg', toUnit: 'lb' } },
        ],
      },
      faqs: [
        { q: 'How many pounds are in a kilogram?', a: 'About 2.20462 lb. Going the other way, one pound is exactly 0.45359237 kg.' },
        { q: 'What is a stone?', a: 'A British unit equal to 14 pounds (about 6.35 kg), still common for body weight in the UK and Ireland. The tool shows weights as "11 st 11 lb" style too.' },
        { q: 'Why is a troy ounce different from an ounce?', a: 'Troy ounces (31.103 g) are a separate system used only for precious metals. Everyday (avoirdupois) ounces are 28.350 g.' },
        { q: 'US ton vs UK ton vs tonne?', a: 'A US (short) ton is 2,000 lb (907 kg), a UK (long) ton is 2,240 lb (1,016 kg), and a metric tonne is 1,000 kg.' },
      ],
    },

    // 3. Temperature
    {
      name: 'Temperature Converter',
      slug: 'temperature-converter',
      shortDesc: 'Convert between Celsius, Fahrenheit and Kelvin',
      longDesc:
        'Convert temperatures between Celsius, Fahrenheit, Kelvin, Rankine and Réaumur - with the formula, a "feels like" description, everyday reference points, and a mode for temperature differences.',
      type: 'UNIT_CONVERTER',
      featured: true,
      processorConfig: {
        module: 'units',
        units: units('Scales', [
          ['C', 'Celsius (°C)'],
          ['F', 'Fahrenheit (°F)'],
          ['K', 'Kelvin (K)'],
          ['R', 'Rankine (°R)'],
          ['Re', 'Réaumur (°Ré)'],
        ]),
        options: [select('mode', 'Convert', [['value', 'A temperature'], ['difference', 'A temperature difference (change)']])],
      },
      guide: {
        howItWorks: [
          'Temperature scales have different zero points, so they are not simple multiplications: the tool converts through kelvin, which starts at absolute zero.',
          'The formula for your pair of scales is shown, for example °F = °C × 9/5 + 32.',
          '"Temperature difference" mode converts changes instead: a rise of 10 °C is a rise of 18 °F (the +32 offset does not apply).',
          'Reference points (freezing, body temperature, boiling...) are listed in both scales.',
        ],
        requirements: ['A number. Negative values are allowed, but nothing can be below absolute zero (−273.15 °C).'],
        tips: [
          'Quick estimate from °C to °F: double it and add 30 (20 °C ≈ 70 °F).',
          '−40 is the same in Celsius and Fahrenheit.',
          'Normal body temperature is about 37 °C / 98.6 °F; a fever starts around 38 °C / 100.4 °F.',
        ],
        limitations: ['Boiling points in the reference table are at sea level; water boils at lower temperatures at altitude.'],
        privacy: browserOnly,
        examples: [
          { label: 'Room 21 °C', input: { value: 21, fromUnit: 'C', toUnit: 'F' } },
          { label: 'Oven 350 °F', input: { value: 350, fromUnit: 'F', toUnit: 'C' } },
          { label: 'Fever 101.5 °F', input: { value: 101.5, fromUnit: 'F', toUnit: 'C' } },
          { label: 'A 5 °C warming in °F', input: { value: 5, fromUnit: 'C', toUnit: 'F', mode: 'difference' } },
        ],
      },
      faqs: [
        { q: 'How do I convert Celsius to Fahrenheit?', a: 'Multiply by 9/5 (or 1.8) and add 32. For example 25 °C × 1.8 + 32 = 77 °F. From Fahrenheit to Celsius: subtract 32 and multiply by 5/9.' },
        { q: 'Why is a temperature change converted differently?', a: 'A change has no zero point - only the size of a degree matters. One Celsius degree is 1.8 Fahrenheit degrees, so a 10 °C rise is an 18 °F rise, not 50 °F.' },
        { q: 'What is Kelvin?', a: 'The scientific scale that starts at absolute zero, the coldest possible temperature. 0 K = −273.15 °C. Kelvin has no degree sign.' },
        { q: 'When are Celsius and Fahrenheit equal?', a: 'At −40 degrees: −40 °C is exactly −40 °F.' },
      ],
    },

    // 4. Speed
    {
      name: 'Speed Converter',
      slug: 'speed-converter',
      shortDesc: 'Convert between km/h, mph, m/s, knots and running pace',
      longDesc:
        'Convert speeds between kilometres per hour, miles per hour, metres per second, knots, feet per second, km/s and Mach - and see the running pace (minutes per km and per mile) for any speed.',
      type: 'UNIT_CONVERTER',
      processorConfig: {
        module: 'units',
        units: [
          ...units('Road', [['km/h', 'Kilometres per hour (km/h)'], ['mph', 'Miles per hour (mph)']]),
          ...units('Science', [['m/s', 'Metres per second (m/s)'], ['ft/s', 'Feet per second (ft/s)'], ['km/s', 'Kilometres per second (km/s)']]),
          ...units('Sea, air & sound', [['kn', 'Knots (kn)'], ['mach', 'Mach (speed of sound at 20 °C)']]),
        ],
      },
      guide: {
        howItWorks: [
          'Speeds are converted through metres per second using exact definitions (1 mph = 1.609344 km/h).',
          'For everyday speeds, the running pace is shown too - the time to cover one kilometre or one mile.',
          'The quick-reference chart lists common speeds such as speed limits.',
        ],
        requirements: ['A number. Decimals are allowed.'],
        tips: [
          'Quick estimates: 100 km/h ≈ 62 mph; 1 m/s = 3.6 km/h; 1 knot ≈ 1.15 mph.',
          'Runners: 12 km/h is a 5:00 min/km pace; 10 km/h is 6:00 min/km.',
          'Mach depends on air temperature; here it uses 343 m/s, the speed of sound at 20 °C at sea level.',
        ],
        limitations: ['Mach is approximate: at cruising altitude (about −50 °C) the speed of sound is only about 295 m/s.'],
        privacy: browserOnly,
        examples: [
          { label: '100 km/h in mph', input: { value: 100, fromUnit: 'km/h', toUnit: 'mph' } },
          { label: 'Running 12 km/h', input: { value: 12, fromUnit: 'km/h', toUnit: 'mph' } },
          { label: 'Ship at 20 knots', input: { value: 20, fromUnit: 'kn', toUnit: 'km/h' } },
          { label: 'Wind 15 m/s', input: { value: 15, fromUnit: 'm/s', toUnit: 'km/h' } },
        ],
      },
      faqs: [
        { q: 'How do I convert km/h to mph?', a: 'Divide by 1.609344 (or multiply by about 0.621). For example 100 km/h ≈ 62.1 mph.' },
        { q: 'What is a knot?', a: 'One nautical mile per hour - 1.852 km/h or about 1.15 mph. Ships, aircraft and weather forecasts for sailors use knots.' },
        { q: 'How do I turn speed into running pace?', a: 'Enter your speed and the tool shows minutes per km and per mile. Pace = 60 ÷ speed in km/h, so 10 km/h = 6:00 min/km.' },
        { q: 'How fast is Mach 1?', a: 'The speed of sound: about 343 m/s (1,235 km/h, 767 mph) at 20 °C at sea level. It is slower in cold air, so Mach 1 at high altitude is around 1,060 km/h.' },
      ],
    },

    // 5. Memory / Storage
    {
      name: 'Memory / Storage Converter',
      slug: 'memory-storage-converter',
      shortDesc: 'Convert bytes, KB, MB, GB, TB, KiB, GiB and bits - with download times',
      longDesc:
        'Convert data sizes between bits and bytes, decimal units (KB, MB, GB, TB, PB), binary units (KiB, MiB, GiB, TiB, PiB) and network units (Kbit, Mbit, Gbit) - and see how long a file that size takes to download.',
      type: 'UNIT_CONVERTER',
      processorConfig: {
        module: 'units',
        defaults: { fromUnit: 'GB', toUnit: 'MB' },
        units: [
          ...units('Decimal (drives, files)', [['B', 'Byte (B)'], ['KB', 'Kilobyte (KB)'], ['MB', 'Megabyte (MB)'], ['GB', 'Gigabyte (GB)'], ['TB', 'Terabyte (TB)'], ['PB', 'Petabyte (PB)']]),
          ...units('Binary (RAM, Windows)', [['KiB', 'Kibibyte (KiB)'], ['MiB', 'Mebibyte (MiB)'], ['GiB', 'Gibibyte (GiB)'], ['TiB', 'Tebibyte (TiB)'], ['PiB', 'Pebibyte (PiB)']]),
          ...units('Bits (network speeds)', [['bit', 'Bit'], ['Kbit', 'Kilobit (Kbit)'], ['Mbit', 'Megabit (Mbit)'], ['Gbit', 'Gigabit (Gbit)']]),
        ],
      },
      guide: {
        howItWorks: [
          'Sizes are converted through bytes. Decimal units use powers of 1,000 (1 GB = 1,000,000,000 bytes); binary units use powers of 1,024 (1 GiB = 1,073,741,824 bytes).',
          'Bits are one-eighth of a byte - internet speeds are quoted in bits (Mbit/s), file sizes in bytes.',
          'Download times are estimated at 10 Mbit/s, 100 Mbit/s and 1 Gbit/s.',
        ],
        requirements: ['A number. Decimals are allowed.'],
        tips: [
          'A "1 TB" drive shows as about 931 GB in Windows: the drive maker counts in decimal TB, Windows counts in binary (GiB) but labels it GB.',
          'To turn an internet speed into download speed, divide Mbit/s by 8: 100 Mbit/s ≈ 12.5 MB/s.',
          'RAM is always sold in binary sizes: "16 GB" of RAM is really 16 GiB.',
        ],
        limitations: ['Download times are ideal - real downloads are slower because of protocol overhead, Wi-Fi and server limits.'],
        privacy: browserOnly,
        examples: [
          { label: '1 TB drive in GiB', input: { value: 1, fromUnit: 'TB', toUnit: 'GiB' } },
          { label: '4.7 GB DVD in MB', input: { value: 4.7, fromUnit: 'GB', toUnit: 'MB' } },
          { label: '100 Mbit in MB', input: { value: 100, fromUnit: 'Mbit', toUnit: 'MB' } },
          { label: '16 GiB RAM in GB', input: { value: 16, fromUnit: 'GiB', toUnit: 'GB' } },
        ],
      },
      faqs: [
        { q: 'Why does my 1 TB drive only show 931 GB?', a: 'Manufacturers use decimal units (1 TB = 10^12 bytes). Windows divides by 1,024 instead and calls the result "GB", so 10^12 bytes appear as 931 "GB" (really 931 GiB). No space is missing.' },
        { q: 'What is the difference between MB and MiB?', a: 'A megabyte (MB) is 1,000,000 bytes; a mebibyte (MiB) is 1,048,576 bytes (1,024²). The "i" units were introduced to remove the confusion.' },
        { q: 'Is a megabit the same as a megabyte?', a: 'No - a byte is 8 bits. A 100 Mbit/s connection downloads about 12.5 megabytes per second.' },
        { q: 'How many bytes are in a gigabyte?', a: '1,000,000,000 bytes in decimal (GB), or 1,073,741,824 bytes in binary (GiB).' },
      ],
    },
  ],
};
