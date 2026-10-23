import { CatalogTool, checkbox, field, select, when } from './types';

/**
 * More unit converters (added after the first five in units.ts), plus the pace, Roman numeral and
 * number-to-words tools. Each has a full guide, examples and FAQs.
 */

const units = (group: string, pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label, group }));
const browserOnly = 'Conversions run instantly in your browser.';

/** A standard linear converter entry */
function converter(t: Omit<CatalogTool, 'type' | 'processorConfig'> & { units: ReturnType<typeof units>; defaults: { fromUnit: string; toUnit: string } }): CatalogTool {
  const { units: list, defaults, ...rest } = t;
  return { ...rest, type: 'UNIT_CONVERTER', processorConfig: { module: 'units', defaults, units: list } };
}

export const moreUnitTools: CatalogTool[] = [
  converter({
    name: 'Area Converter',
    slug: 'area-converter',
    shortDesc: 'Convert m², ft², acres, hectares, km², cents and more',
    longDesc: 'Convert areas between square metres, square feet, square yards, acres, hectares, square kilometres and miles, square inches and centimetres - plus Indian land units cents and guntha - with the side length of an equal square.',
    defaults: { fromUnit: 'ft²', toUnit: 'm²' },
    units: [
      ...units('Metric', [['mm²', 'Square millimetre (mm²)'], ['cm²', 'Square centimetre (cm²)'], ['m²', 'Square metre (m²)'], ['ha', 'Hectare (ha)'], ['km²', 'Square kilometre (km²)']]),
      ...units('Imperial / US', [['in²', 'Square inch (in²)'], ['ft²', 'Square foot (ft²)'], ['yd²', 'Square yard (yd²)'], ['ac', 'Acre (ac)'], ['mi²', 'Square mile (mi²)']]),
      ...units('India (land)', [['cent', 'Cent (1/100 acre)'], ['guntha', 'Guntha (1/40 acre)']]),
    ],
    guide: {
      howItWorks: [
        'Every area is converted to square metres first, using exact definitions (1 ft = 0.3048 m, so 1 ft² = 0.09290304 m²), then to every other unit.',
        'Area units scale with the square of length units: 1 m = 100 cm, but 1 m² = 10,000 cm².',
        'The "as a square" line shows how long each side of a square with that area would be - handy for picturing a plot or room.',
      ],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['1 hectare = 10,000 m² ≈ 2.47 acres; 1 acre ≈ 4,047 m² ≈ 43,560 ft².', 'Flat and house sizes: 1,000 ft² ≈ 92.9 m².', 'In India, 1 acre = 100 cents = 40 guntha. Local units such as bigha vary by state, so they are not included.'],
      limitations: ['Regional land units (bigha, kanal, marla...) have different sizes in different places and are not included.'],
      privacy: browserOnly,
      examples: [
        { label: '1,200 ft² flat in m²', input: { value: 1200, fromUnit: 'ft²', toUnit: 'm²' } },
        { label: '5 acres in hectares', input: { value: 5, fromUnit: 'ac', toUnit: 'ha' } },
        { label: '50 cents in ft²', input: { value: 50, fromUnit: 'cent', toUnit: 'ft²' } },
        { label: 'Football pitch 7,140 m² in acres', input: { value: 7140, fromUnit: 'm²', toUnit: 'ac' } },
      ],
    },
    faqs: [
      { q: 'How many square feet are in a square metre?', a: 'About 10.764. One square metre is 3.28084 ft × 3.28084 ft = 10.7639 ft².' },
      { q: 'How big is an acre?', a: '43,560 square feet or about 4,047 m² - roughly 76% of a football (soccer) pitch, or a square about 63.6 m on each side.' },
      { q: 'What is the difference between a hectare and an acre?', a: 'A hectare is 10,000 m² (a 100 m × 100 m square). It is about 2.47 acres.' },
    ],
  }),

  converter({
    name: 'Volume Converter',
    slug: 'volume-converter',
    shortDesc: 'Convert litres, millilitres, gallons, cups, fl oz, m³ and more',
    longDesc: 'Convert volumes between litres, millilitres, cubic metres, US and UK gallons, quarts, pints, cups, fluid ounces, tablespoons and teaspoons, cubic inches and feet, and oil barrels - for cooking, fuel and engineering.',
    defaults: { fromUnit: 'US cup', toUnit: 'mL' },
    units: [
      ...units('Metric', [['mL', 'Millilitre (mL)'], ['cL', 'Centilitre (cL)'], ['dL', 'Decilitre (dL)'], ['L', 'Litre (L)'], ['m³', 'Cubic metre (m³)']]),
      ...units('Cooking (metric)', [['tsp', 'Teaspoon (5 mL)'], ['tbsp', 'Tablespoon (15 mL)'], ['metric cup', 'Metric cup (250 mL)']]),
      ...units('US', [['US tsp', 'US teaspoon'], ['US tbsp', 'US tablespoon'], ['US fl oz', 'US fluid ounce'], ['US cup', 'US cup'], ['US pt', 'US pint'], ['US qt', 'US quart'], ['US gal', 'US gallon']]),
      ...units('UK (imperial)', [['UK fl oz', 'UK fluid ounce'], ['UK pt', 'UK pint'], ['UK qt', 'UK quart'], ['UK gal', 'UK gallon']]),
      ...units('Engineering', [['in³', 'Cubic inch (in³)'], ['ft³', 'Cubic foot (ft³)'], ['bbl', 'Oil barrel (bbl)']]),
    ],
    guide: {
      howItWorks: ['Volumes are converted through litres using exact definitions (1 US gallon = 3.785411784 L; 1 UK gallon = 4.54609 L).', 'US and UK (imperial) units share names but not sizes, so they are listed separately.', 'The chart shows common amounts for quick reference.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['A US pint is 473 mL; a UK pint is 568 mL - about 20% more.', 'Recipes: 1 US cup ≈ 237 mL, a metric cup is 250 mL, 1 tablespoon = 3 teaspoons.', '1 m³ = 1,000 litres.'],
      limitations: ['These are volumes, not weights: a cup of flour weighs much less than a cup of water.'],
      privacy: browserOnly,
      examples: [
        { label: '1 US cup in mL', input: { value: 1, fromUnit: 'US cup', toUnit: 'mL' } },
        { label: '10 US gallons in litres', input: { value: 10, fromUnit: 'US gal', toUnit: 'L' } },
        { label: 'UK pint in US fl oz', input: { value: 1, fromUnit: 'UK pt', toUnit: 'US fl oz' } },
        { label: '2.5 m³ in litres', input: { value: 2.5, fromUnit: 'm³', toUnit: 'L' } },
      ],
    },
    faqs: [
      { q: 'How many millilitres are in a cup?', a: 'A US cup is about 236.6 mL, a metric cup (Australia, Canada, UK recipes) is 250 mL.' },
      { q: 'Is a UK gallon bigger than a US gallon?', a: 'Yes. A UK (imperial) gallon is 4.546 L, a US gallon 3.785 L - the UK gallon is about 20% larger.' },
      { q: 'How many litres are in a cubic metre?', a: 'Exactly 1,000 litres.' },
    ],
  }),

  converter({
    name: 'Time Converter',
    slug: 'time-converter',
    shortDesc: 'Convert seconds, minutes, hours, days, weeks, months and years',
    longDesc: 'Convert durations between nanoseconds, milliseconds, seconds, minutes, hours, days, weeks, months, years, decades and centuries - and see any duration in everyday units like "11 days 13 h".',
    defaults: { fromUnit: 'h', toUnit: 'min' },
    units: [
      ...units('Short', [['ns', 'Nanosecond (ns)'], ['µs', 'Microsecond (µs)'], ['ms', 'Millisecond (ms)'], ['s', 'Second (s)'], ['min', 'Minute (min)'], ['h', 'Hour (h)']]),
      ...units('Calendar', [['day', 'Day'], ['week', 'Week'], ['month', 'Month (average)'], ['year', 'Year (average)'], ['decade', 'Decade'], ['century', 'Century']]),
    ],
    guide: {
      howItWorks: ['Everything is converted through seconds: 1 minute = 60 s, 1 hour = 3,600 s, 1 day = 86,400 s.', 'Months and years use the average Gregorian calendar: a year is 365.2425 days and a month is one twelfth of that (30.44 days).', 'The "in everyday units" line breaks any duration into its two largest parts.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['1,000,000 seconds is about 11.6 days; 1,000,000,000 seconds is about 31.7 years.', 'For the time between two dates, use the Between Dates Calculator.', 'Programmers: timestamps in JavaScript are in milliseconds; Unix timestamps are in seconds.'],
      limitations: ['Months and years are averages - a specific month has 28 to 31 days, and leap years have 366 days.'],
      privacy: browserOnly,
      examples: [
        { label: '1 million seconds', input: { value: 1000000, fromUnit: 's', toUnit: 'day' } },
        { label: '90 minutes in hours', input: { value: 90, fromUnit: 'min', toUnit: 'h' } },
        { label: '40-hour week in minutes', input: { value: 40, fromUnit: 'h', toUnit: 'min' } },
        { label: '250 ms in seconds', input: { value: 250, fromUnit: 'ms', toUnit: 's' } },
      ],
    },
    faqs: [
      { q: 'How many seconds are in a day?', a: '86,400 (24 × 60 × 60).' },
      { q: 'How many days are in a month?', a: 'Between 28 and 31. On average, 30.44 days (365.2425 ÷ 12), which this converter uses.' },
      { q: 'How many hours are in a year?', a: '8,760 in a 365-day year, 8,784 in a leap year, and about 8,766 on average.' },
    ],
  }),

  converter({
    name: 'Pressure Converter',
    slug: 'pressure-converter',
    shortDesc: 'Convert psi, bar, kPa, atm, mmHg, inHg and more',
    longDesc: 'Convert pressure between pascals, kilopascals, megapascals, bar, millibar, psi, atmospheres, mmHg, inches of mercury, torr and kgf/cm² - for tyres, weather, blood pressure and engineering.',
    defaults: { fromUnit: 'psi', toUnit: 'bar' },
    units: [
      ...units('Metric (SI)', [['Pa', 'Pascal (Pa)'], ['hPa', 'Hectopascal (hPa)'], ['kPa', 'Kilopascal (kPa)'], ['MPa', 'Megapascal (MPa)'], ['bar', 'Bar'], ['mbar', 'Millibar (mbar)'], ['kgf/cm²', 'kgf/cm² (technical atmosphere)']]),
      ...units('Imperial / US', [['psi', 'Pound per square inch (psi)'], ['ksi', 'Kilopound per square inch (ksi)'], ['inHg', 'Inch of mercury (inHg)'], ['inH2O', 'Inch of water (inH2O)']]),
      ...units('Other', [['atm', 'Standard atmosphere (atm)'], ['mmHg', 'Millimetre of mercury (mmHg)'], ['torr', 'Torr']]),
    ],
    guide: {
      howItWorks: ['Pressure is force per area; every unit is converted through pascals (1 Pa = 1 N/m²).', '1 atm is defined as exactly 101,325 Pa; 1 bar is 100,000 Pa; 1 psi is about 6,895 Pa.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Car tyres: 32 psi ≈ 2.2 bar ≈ 220 kPa.', 'Weather maps use hectopascals (hPa), which equal millibars.', 'Blood pressure is in mmHg; 120 mmHg ≈ 16 kPa.'],
      limitations: ['Gauge pressure (as on a tyre gauge) is measured above atmospheric pressure; the units convert the same way.'],
      privacy: browserOnly,
      examples: [
        { label: '32 psi tyre in bar', input: { value: 32, fromUnit: 'psi', toUnit: 'bar' } },
        { label: '1 atm in kPa', input: { value: 1, fromUnit: 'atm', toUnit: 'kPa' } },
        { label: '1013 hPa in inHg', input: { value: 1013, fromUnit: 'hPa', toUnit: 'inHg' } },
        { label: '200 bar in psi', input: { value: 200, fromUnit: 'bar', toUnit: 'psi' } },
      ],
    },
    faqs: [
      { q: 'How do I convert psi to bar?', a: 'Divide by about 14.504 (or multiply by 0.0689476). 30 psi ≈ 2.07 bar.' },
      { q: 'What is standard atmospheric pressure?', a: '101,325 Pa = 1013.25 hPa = 1 atm ≈ 14.7 psi ≈ 760 mmHg at sea level.' },
      { q: 'Is a millibar the same as a hectopascal?', a: 'Yes, 1 mbar = 1 hPa = 100 Pa.' },
    ],
  }),

  converter({
    name: 'Energy Converter',
    slug: 'energy-converter',
    shortDesc: 'Convert joules, calories, kWh, BTU, eV and more',
    longDesc: 'Convert energy between joules, kilojoules, calories and kilocalories, watt-hours and kilowatt-hours, BTU, therms, foot-pounds, electronvolts and ergs - with food-energy and light-bulb equivalents.',
    defaults: { fromUnit: 'kWh', toUnit: 'kJ' },
    units: [
      ...units('SI', [['J', 'Joule (J)'], ['kJ', 'Kilojoule (kJ)'], ['MJ', 'Megajoule (MJ)'], ['GJ', 'Gigajoule (GJ)']]),
      ...units('Electricity', [['Wh', 'Watt-hour (Wh)'], ['kWh', 'Kilowatt-hour (kWh)'], ['MWh', 'Megawatt-hour (MWh)']]),
      ...units('Food & heat', [['cal', 'Calorie (cal)'], ['kcal', 'Kilocalorie (kcal, food Calorie)'], ['BTU', 'British thermal unit (BTU)'], ['therm', 'Therm']]),
      ...units('Other', [['ft·lbf', 'Foot-pound (ft·lbf)'], ['eV', 'Electronvolt (eV)'], ['erg', 'Erg']]),
    ],
    guide: {
      howItWorks: ['All units are converted through joules: 1 kWh = 3,600,000 J, 1 kcal = 4,184 J, 1 BTU ≈ 1,055 J.', 'The extras show the same energy as food Calories and as how long it would power a 10 W LED bulb.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['A food "Calorie" (capital C) is a kilocalorie: 1 kcal = 4.184 kJ.', 'Electricity bills use kWh: a 2 kW heater running 3 hours uses 6 kWh.', 'Gas bills may use therms (100,000 BTU) or kWh.'],
      privacy: browserOnly,
      examples: [
        { label: '1 kWh in kcal', input: { value: 1, fromUnit: 'kWh', toUnit: 'kcal' } },
        { label: '2,000 kcal in kJ', input: { value: 2000, fromUnit: 'kcal', toUnit: 'kJ' } },
        { label: '1 therm in kWh', input: { value: 1, fromUnit: 'therm', toUnit: 'kWh' } },
        { label: '10,000 BTU in kWh', input: { value: 10000, fromUnit: 'BTU', toUnit: 'kWh' } },
      ],
    },
    faqs: [
      { q: 'How many joules are in a calorie?', a: '4.184 J in a (small) calorie, and 4,184 J in a kilocalorie - the "Calorie" on food labels.' },
      { q: 'How do I convert kWh to BTU?', a: 'Multiply by about 3,412.14. 1 kWh ≈ 3,412 BTU.' },
      { q: 'What is the difference between kW and kWh?', a: 'kW is power (how fast energy is used); kWh is energy (power × time). Use the Power Converter for kW, hp and BTU/h.' },
    ],
  }),

  converter({
    name: 'Power Converter',
    slug: 'power-converter',
    shortDesc: 'Convert watts, kW, horsepower, BTU/h, tons of refrigeration and more',
    longDesc: 'Convert power between watts, kilowatts, megawatts, mechanical and metric horsepower, BTU per hour, kcal per hour, foot-pounds per second and tons of refrigeration - with the energy used per hour and per day.',
    defaults: { fromUnit: 'hp', toUnit: 'kW' },
    units: [
      ...units('SI', [['mW', 'Milliwatt (mW)'], ['W', 'Watt (W)'], ['kW', 'Kilowatt (kW)'], ['MW', 'Megawatt (MW)'], ['GW', 'Gigawatt (GW)']]),
      ...units('Engines', [['hp', 'Horsepower (hp, mechanical)'], ['PS', 'Metric horsepower (PS / CV)'], ['ft·lbf/s', 'Foot-pound per second']]),
      ...units('Heating & cooling', [['BTU/h', 'BTU per hour'], ['kcal/h', 'Kilocalorie per hour'], ['TR', 'Ton of refrigeration (TR)']]),
    ],
    guide: {
      howItWorks: ['Power is energy per second. Every unit is converted through watts (1 W = 1 J/s).', 'Mechanical horsepower is about 745.7 W; metric horsepower (PS) is 735.5 W.', 'The extras show how much energy (kWh) that power uses in an hour and in a day.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Car engines: 100 kW ≈ 134 hp ≈ 136 PS.', 'Air conditioners: 1 ton of refrigeration ≈ 12,000 BTU/h ≈ 3.5 kW of cooling.', 'A 1,500 W heater uses 1.5 kWh every hour it runs.'],
      privacy: browserOnly,
      examples: [
        { label: '150 hp in kW', input: { value: 150, fromUnit: 'hp', toUnit: 'kW' } },
        { label: '12,000 BTU/h AC in kW', input: { value: 12000, fromUnit: 'BTU/h', toUnit: 'kW' } },
        { label: '1.5 ton AC in watts', input: { value: 1.5, fromUnit: 'TR', toUnit: 'W' } },
        { label: '2 kW heater', input: { value: 2, fromUnit: 'kW', toUnit: 'BTU/h' } },
      ],
    },
    faqs: [
      { q: 'How many watts is one horsepower?', a: 'About 745.7 W (mechanical/imperial hp). European metric horsepower (PS, CV) is 735.5 W.' },
      { q: 'How do I convert BTU/h to watts?', a: 'Multiply by about 0.293. A 9,000 BTU/h air conditioner is about 2.64 kW.' },
      { q: 'What is a ton of refrigeration?', a: 'The cooling power to melt one short ton of ice in 24 hours: 12,000 BTU/h or about 3.517 kW. It is used to rate air conditioners.' },
    ],
  }),

  converter({
    name: 'Frequency Converter',
    slug: 'frequency-converter',
    shortDesc: 'Convert Hz, kHz, MHz, GHz, rpm and rad/s - with period and wavelength',
    longDesc: 'Convert frequency between hertz, kilohertz, megahertz, gigahertz and terahertz, revolutions per minute, radians per second and degrees per second - and see the period of one cycle and the radio and sound wavelengths.',
    defaults: { fromUnit: 'MHz', toUnit: 'kHz' },
    units: [
      ...units('Hertz', [['Hz', 'Hertz (Hz)'], ['kHz', 'Kilohertz (kHz)'], ['MHz', 'Megahertz (MHz)'], ['GHz', 'Gigahertz (GHz)'], ['THz', 'Terahertz (THz)']]),
      ...units('Rotation', [['rpm', 'Revolutions per minute (rpm)'], ['rad/s', 'Radians per second'], ['deg/s', 'Degrees per second']]),
    ],
    guide: {
      howItWorks: ['Everything is converted through hertz (cycles per second). 1 rpm = 1/60 Hz; 1 rad/s = 1/(2π) Hz.', 'The period is 1 ÷ frequency. Wavelength = wave speed ÷ frequency: the speed of light for radio, about 343 m/s for sound in air.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['FM radio at 100 MHz has a wavelength of about 3 m; Wi-Fi at 2.4 GHz about 12.5 cm.', 'Concert pitch A4 is 440 Hz, a period of about 2.27 ms.', 'A 7,200 rpm hard drive spins at 120 Hz.'],
      privacy: browserOnly,
      examples: [
        { label: '2.4 GHz Wi-Fi', input: { value: 2.4, fromUnit: 'GHz', toUnit: 'MHz' } },
        { label: '7,200 rpm in Hz', input: { value: 7200, fromUnit: 'rpm', toUnit: 'Hz' } },
        { label: '440 Hz (note A)', input: { value: 440, fromUnit: 'Hz', toUnit: 'kHz' } },
        { label: '100 MHz FM radio', input: { value: 100, fromUnit: 'MHz', toUnit: 'GHz' } },
      ],
    },
    faqs: [
      { q: 'How do I convert rpm to Hz?', a: 'Divide by 60. 3,000 rpm = 50 Hz.' },
      { q: 'What is the relationship between frequency and wavelength?', a: 'Wavelength = speed ÷ frequency. Radio waves travel at the speed of light (≈ 300,000 km/s), so 1 MHz has a wavelength of about 300 m.' },
      { q: 'What does hertz mean?', a: 'One cycle (or event) per second. It is named after physicist Heinrich Hertz.' },
    ],
  }),

  converter({
    name: 'Angle Converter',
    slug: 'angle-converter',
    shortDesc: 'Convert degrees, radians, gradians, arcminutes, turns and mils',
    longDesc: 'Convert angles between degrees, radians, gradians, arcminutes, arcseconds, turns and NATO mils - with the angle normalised to 0-360° and shown as a slope percentage.',
    defaults: { fromUnit: 'deg', toUnit: 'rad' },
    units: [
      ...units('Common', [['deg', 'Degree (°)'], ['rad', 'Radian (rad)'], ['turn', 'Turn (revolution)']]),
      ...units('Fine', [['arcmin', 'Arcminute (′)'], ['arcsec', 'Arcsecond (″)']]),
      ...units('Surveying & military', [['grad', 'Gradian (gon)'], ['mil', 'Mil (NATO, 6400 per turn)']]),
    ],
    guide: {
      howItWorks: ['Angles are converted through degrees: a full turn is 360°, 2π radians, 400 gradians or 6,400 NATO mils.', 'Slope % is the tangent of the angle × 100 - the rise per 100 units of run, used for roads and ramps.'],
      requirements: ['A number. Decimals and negative angles are allowed.'],
      tips: ['1 radian ≈ 57.2958°; π radians = 180°.', 'Calculators and programming languages use radians for sin, cos and tan.', 'A 45° slope is a 100% grade; a 10% road grade is only about 5.7°.'],
      privacy: browserOnly,
      examples: [
        { label: '90° in radians', input: { value: 90, fromUnit: 'deg', toUnit: 'rad' } },
        { label: '1 radian in degrees', input: { value: 1, fromUnit: 'rad', toUnit: 'deg' } },
        { label: '10° slope', input: { value: 10, fromUnit: 'deg', toUnit: 'grad' } },
        { label: '0.5 arcmin in arcsec', input: { value: 0.5, fromUnit: 'arcmin', toUnit: 'arcsec' } },
      ],
    },
    faqs: [
      { q: 'How do I convert degrees to radians?', a: 'Multiply by π/180 (about 0.017453). 180° = π rad ≈ 3.1416.' },
      { q: 'What is a gradian?', a: 'A unit where a right angle is 100 gradians (a full turn is 400). It is used in some surveying.' },
      { q: 'How do I turn an angle into a slope percentage?', a: 'Take the tangent and multiply by 100: tan(30°) × 100 ≈ 57.7%.' },
    ],
  }),

  converter({
    name: 'Torque Converter',
    slug: 'torque-converter',
    shortDesc: 'Convert N·m, lbf·ft, lbf·in, kgf·m and more',
    longDesc: 'Convert torque between newton metres, kilonewton metres, newton centimetres, pound-force feet and inches, kilogram-force metres and centimetres and ounce-force inches - for bolts, engines and motors.',
    defaults: { fromUnit: 'N·m', toUnit: 'lbf·ft' },
    units: [
      ...units('Metric', [['N·m', 'Newton metre (N·m)'], ['kN·m', 'Kilonewton metre (kN·m)'], ['N·cm', 'Newton centimetre (N·cm)'], ['kgf·m', 'Kilogram-force metre (kgf·m)'], ['kgf·cm', 'Kilogram-force centimetre (kgf·cm)']]),
      ...units('Imperial / US', [['lbf·ft', 'Pound-force foot (lbf·ft)'], ['lbf·in', 'Pound-force inch (lbf·in)'], ['ozf·in', 'Ounce-force inch (ozf·in)']]),
    ],
    guide: {
      howItWorks: ['Torque is force × lever length. All units are converted through newton metres (1 lbf·ft ≈ 1.3558 N·m).'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Wheel nuts on cars are typically tightened to 80-140 N·m (60-100 lbf·ft) - check your manual.', 'Small servo motors are often rated in kgf·cm.', 'lbf·ft and ft·lb are the same unit when talking about torque.'],
      privacy: browserOnly,
      examples: [
        { label: '100 N·m in lbf·ft', input: { value: 100, fromUnit: 'N·m', toUnit: 'lbf·ft' } },
        { label: '25 lbf·in in N·m', input: { value: 25, fromUnit: 'lbf·in', toUnit: 'N·m' } },
        { label: 'Servo 20 kgf·cm', input: { value: 20, fromUnit: 'kgf·cm', toUnit: 'N·m' } },
      ],
    },
    faqs: [
      { q: 'How do I convert N·m to ft-lb?', a: 'Multiply by about 0.7376. 100 N·m ≈ 73.8 lbf·ft.' },
      { q: 'What is the difference between torque and energy?', a: 'Both can be written as N·m, but torque is a turning force while energy (joules) is work done. They are different quantities.' },
    ],
  }),

  converter({
    name: 'Flow Rate Converter',
    slug: 'flow-rate-converter',
    shortDesc: 'Convert L/min, m³/h, gallons per minute, CFM and more',
    longDesc: 'Convert volumetric flow between litres per second, minute and hour, cubic metres per second, minute and hour, US and UK gallons per minute, US gallons per hour, cubic feet per minute (CFM) and per second.',
    defaults: { fromUnit: 'L/min', toUnit: 'US gpm' },
    units: [
      ...units('Metric', [['mL/min', 'Millilitres per minute'], ['L/s', 'Litres per second'], ['L/min', 'Litres per minute'], ['L/h', 'Litres per hour'], ['m³/s', 'Cubic metres per second'], ['m³/min', 'Cubic metres per minute'], ['m³/h', 'Cubic metres per hour']]),
      ...units('US / UK', [['US gpm', 'US gallons per minute (GPM)'], ['US gph', 'US gallons per hour'], ['UK gpm', 'UK gallons per minute'], ['CFM', 'Cubic feet per minute (CFM)'], ['ft³/s', 'Cubic feet per second']]),
    ],
    guide: {
      howItWorks: ['Flow rate is volume per time. Every unit is converted through cubic metres per second.', 'The extras show how long it takes to fill 1,000 litres and how much flows in a day.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['A household tap runs at about 6-12 L/min; a shower at 8-15 L/min.', 'Fans and ventilation are rated in CFM or m³/h: 100 CFM ≈ 170 m³/h.', 'Pumps are usually rated in m³/h or GPM.'],
      privacy: browserOnly,
      examples: [
        { label: '10 L/min shower in GPM', input: { value: 10, fromUnit: 'L/min', toUnit: 'US gpm' } },
        { label: '100 CFM fan in m³/h', input: { value: 100, fromUnit: 'CFM', toUnit: 'm³/h' } },
        { label: 'Pump 5 m³/h in L/s', input: { value: 5, fromUnit: 'm³/h', toUnit: 'L/s' } },
      ],
    },
    faqs: [
      { q: 'How do I convert L/min to GPM?', a: 'Divide by about 3.785 for US gallons (4.546 for UK gallons). 20 L/min ≈ 5.3 US GPM.' },
      { q: 'What is CFM?', a: 'Cubic feet per minute: the airflow rating of fans, vacuums and HVAC systems. 1 CFM ≈ 1.699 m³/h ≈ 28.3 L/min.' },
    ],
  }),

  converter({
    name: 'Illuminance Converter',
    slug: 'illuminance-converter',
    shortDesc: 'Convert lux, foot-candles, phot and more',
    longDesc: 'Convert light levels (illuminance) between lux, kilolux, foot-candles, phot and nox - for photography, plant lighting and workplace lighting standards.',
    defaults: { fromUnit: 'fc', toUnit: 'lx' },
    units: [...units('Units', [['lx', 'Lux (lx)'], ['klx', 'Kilolux (klx)'], ['fc', 'Foot-candle (fc)'], ['ph', 'Phot (ph)'], ['nox', 'Nox']])],
    guide: {
      howItWorks: ['Illuminance is the amount of light falling on a surface. 1 lux is 1 lumen per square metre; 1 foot-candle is 1 lumen per square foot ≈ 10.764 lux.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Typical levels: full moon 0.1-0.3 lx, living room 50-150 lx, office 300-500 lx, overcast day 1,000-10,000 lx, direct sun up to 100,000 lx.', 'Lux measures light arriving at a surface; lumens measure the light a lamp gives out.'],
      limitations: ['Converting to lumens or watts needs the area or the lamp efficiency, so those are not included.'],
      privacy: browserOnly,
      examples: [
        { label: '50 fc in lux', input: { value: 50, fromUnit: 'fc', toUnit: 'lx' } },
        { label: 'Office 500 lx in fc', input: { value: 500, fromUnit: 'lx', toUnit: 'fc' } },
        { label: 'Sunlight 100 klx', input: { value: 100, fromUnit: 'klx', toUnit: 'fc' } },
      ],
    },
    faqs: [
      { q: 'How many lux is a foot-candle?', a: 'About 10.764 lux.' },
      { q: 'What is the difference between lux and lumens?', a: 'Lumens measure the total light a source emits; lux measures how much of it lands on each square metre of a surface.' },
    ],
  }),

  converter({
    name: 'Electric Current Converter',
    slug: 'current-converter',
    shortDesc: 'Convert amperes, milliamps, microamps, kiloamps and more',
    longDesc: 'Convert electric current between amperes, kiloamperes, milliamperes, microamperes and nanoamperes, plus the CGS units abampere and statampere.',
    defaults: { fromUnit: 'mA', toUnit: 'A' },
    units: [
      ...units('SI', [['nA', 'Nanoampere (nA)'], ['µA', 'Microampere (µA)'], ['mA', 'Milliampere (mA)'], ['A', 'Ampere (A)'], ['kA', 'Kiloampere (kA)']]),
      ...units('CGS', [['abA', 'Abampere (biot)'], ['statA', 'Statampere']]),
    ],
    guide: {
      howItWorks: ['Current is the flow of electric charge: 1 ampere is 1 coulomb per second. Units are converted through amperes.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['A phone charger supplies around 1-3 A; an LED draws about 20 mA.', 'Battery life (hours) ≈ capacity in mAh ÷ current in mA.'],
      privacy: browserOnly,
      examples: [
        { label: '20 mA LED in A', input: { value: 20, fromUnit: 'mA', toUnit: 'A' } },
        { label: '2.5 A in mA', input: { value: 2.5, fromUnit: 'A', toUnit: 'mA' } },
        { label: '150 µA in mA', input: { value: 150, fromUnit: 'µA', toUnit: 'mA' } },
      ],
    },
    faqs: [
      { q: 'How many milliamps are in an amp?', a: '1,000 mA = 1 A.' },
      { q: 'What is the difference between amps and volts?', a: 'Volts are the electrical "pressure" pushing charge; amps are how much charge flows per second. Power (watts) = volts × amps.' },
    ],
  }),

  converter({
    name: 'Voltage Converter',
    slug: 'voltage-converter',
    shortDesc: 'Convert volts, millivolts, kilovolts, microvolts and more',
    longDesc: 'Convert electric potential between volts, millivolts, microvolts, nanovolts, kilovolts and megavolts, plus the CGS units abvolt and statvolt. (This converts units - it is not a mains voltage adapter.)',
    defaults: { fromUnit: 'kV', toUnit: 'V' },
    units: [
      ...units('SI', [['nV', 'Nanovolt (nV)'], ['µV', 'Microvolt (µV)'], ['mV', 'Millivolt (mV)'], ['V', 'Volt (V)'], ['kV', 'Kilovolt (kV)'], ['MV', 'Megavolt (MV)']]),
      ...units('CGS', [['abV', 'Abvolt'], ['statV', 'Statvolt']]),
    ],
    guide: {
      howItWorks: ['Voltage (electric potential difference) is converted through volts. 1 kV = 1,000 V; 1 mV = 0.001 V.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Mains electricity is 230 V in most of the world and 120 V in North America.', 'Power lines carry 11 kV to 765 kV.', 'Nerve signals are around 70 mV.'],
      limitations: ['To change the voltage of an actual appliance you need a transformer - this tool only converts the units of measurement.'],
      privacy: browserOnly,
      examples: [
        { label: '11 kV in volts', input: { value: 11, fromUnit: 'kV', toUnit: 'V' } },
        { label: '3.3 V in mV', input: { value: 3.3, fromUnit: 'V', toUnit: 'mV' } },
        { label: '500 µV in mV', input: { value: 500, fromUnit: 'µV', toUnit: 'mV' } },
      ],
    },
    faqs: [
      { q: 'How many volts are in a kilovolt?', a: '1,000 volts.' },
      { q: 'Can this convert 230 V to 110 V for my device?', a: 'No - that needs a physical voltage converter or transformer. This tool converts between units like V, mV and kV.' },
    ],
  }),

  converter({
    name: 'Electric Charge Converter',
    slug: 'charge-converter',
    shortDesc: 'Convert coulombs, mAh, Ah, elementary charges and faradays',
    longDesc: 'Convert electric charge between coulombs, millicoulombs, microcoulombs and nanocoulombs, battery units milliamp-hours and amp-hours, elementary charges and faradays.',
    defaults: { fromUnit: 'mAh', toUnit: 'C' },
    units: [
      ...units('SI', [['nC', 'Nanocoulomb (nC)'], ['µC', 'Microcoulomb (µC)'], ['mC', 'Millicoulomb (mC)'], ['C', 'Coulomb (C)']]),
      ...units('Batteries', [['mAh', 'Milliamp-hour (mAh)'], ['Ah', 'Amp-hour (Ah)']]),
      ...units('Physics & chemistry', [['e', 'Elementary charge (e)'], ['F', 'Faraday (F)']]),
    ],
    guide: {
      howItWorks: ['Charge is converted through coulombs. 1 Ah = 1 A for 1 hour = 3,600 C; 1 mAh = 3.6 C.', 'One electron carries 1.602176634 × 10⁻¹⁹ C (exact since 2019).'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['A 5,000 mAh phone battery holds 18,000 C of charge.', 'Battery energy (Wh) = Ah × voltage - use the Energy Converter for that.'],
      privacy: browserOnly,
      examples: [
        { label: '5,000 mAh in coulombs', input: { value: 5000, fromUnit: 'mAh', toUnit: 'C' } },
        { label: '1 C in electrons', input: { value: 1, fromUnit: 'C', toUnit: 'e' } },
        { label: '60 Ah in mAh', input: { value: 60, fromUnit: 'Ah', toUnit: 'mAh' } },
      ],
    },
    faqs: [
      { q: 'How many coulombs are in 1 mAh?', a: '3.6 coulombs (1 mA for 3,600 seconds).' },
      { q: 'What is a faraday?', a: 'The charge of one mole of electrons, about 96,485 C. It is used in electrochemistry.' },
    ],
  }),

  converter({
    name: 'Parts Per Million Converter',
    slug: 'parts-per-converter',
    shortDesc: 'Convert ppm, ppb, ppt, percent, per mille and basis points',
    longDesc: 'Convert concentrations and ratios between parts per million (ppm), billion (ppb) and trillion (ppt), percent, per mille (‰), basis points (‱) and plain fractions.',
    defaults: { fromUnit: '%', toUnit: 'ppm' },
    units: [...units('Ratios', [['fraction', 'Fraction (0-1)'], ['%', 'Percent (%)'], ['‰', 'Per mille (‰)'], ['‱', 'Basis point (‱)'], ['ppm', 'Parts per million (ppm)'], ['ppb', 'Parts per billion (ppb)'], ['ppt', 'Parts per trillion (ppt)']])],
    guide: {
      howItWorks: ['Each unit is a fraction: 1% = 1/100, 1‰ = 1/1,000, 1 basis point = 1/10,000, 1 ppm = 1/1,000,000.', 'For dilute solutions in water, 1 ppm ≈ 1 mg per litre, which is shown as an extra.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['1% = 10,000 ppm; 1 ppm = 1,000 ppb.', 'Interest rate changes are quoted in basis points: 25 bp = 0.25%.', 'Air quality uses ppm for CO₂ (outdoor air is about 420 ppm).'],
      limitations: ['mg/L equals ppm only for dilute solutions in water; for gases and other liquids the relationship depends on density and molar mass.'],
      privacy: browserOnly,
      examples: [
        { label: '0.5% in ppm', input: { value: 0.5, fromUnit: '%', toUnit: 'ppm' } },
        { label: 'CO₂ 420 ppm in %', input: { value: 420, fromUnit: 'ppm', toUnit: '%' } },
        { label: '25 basis points in %', input: { value: 25, fromUnit: '‱', toUnit: '%' } },
      ],
    },
    faqs: [
      { q: 'How do I convert ppm to percent?', a: 'Divide by 10,000. 5,000 ppm = 0.5%.' },
      { q: 'Is ppm the same as mg/L?', a: 'For dilute solutions in water, approximately yes, because a litre of water weighs about a kilogram (1,000,000 mg).' },
      { q: 'What is a basis point?', a: 'One hundredth of a percent (0.01%). Finance uses it for small changes in rates.' },
    ],
  }),

  converter({
    name: 'Data Transfer Rate Converter',
    slug: 'data-transfer-rate-converter',
    shortDesc: 'Convert Mbps, MB/s, Gbps, kbps and more - with download times',
    longDesc: 'Convert internet and network speeds between bits per second (kbps, Mbps, Gbps) and bytes per second (KB/s, MB/s, GB/s, MiB/s), and see how long a 1 GB file or a 4 GB movie takes to download.',
    defaults: { fromUnit: 'Mbit/s', toUnit: 'MB/s' },
    units: [
      ...units('Bits (internet speeds)', [['bit/s', 'bit/s'], ['kbit/s', 'kbit/s (kbps)'], ['Mbit/s', 'Mbit/s (Mbps)'], ['Gbit/s', 'Gbit/s (Gbps)'], ['Tbit/s', 'Tbit/s']]),
      ...units('Bytes (download speeds)', [['B/s', 'B/s'], ['kB/s', 'kB/s'], ['MB/s', 'MB/s'], ['GB/s', 'GB/s']]),
      ...units('Binary bytes', [['KiB/s', 'KiB/s'], ['MiB/s', 'MiB/s'], ['GiB/s', 'GiB/s']]),
    ],
    guide: {
      howItWorks: ['Speeds are converted through bits per second. A byte is 8 bits, so 100 Mbit/s = 12.5 MB/s.', 'Decimal prefixes use 1,000 (1 Mbps = 1,000,000 bit/s); binary prefixes (MiB/s) use 1,024².', 'Download times assume the full speed is achieved.'],
      requirements: ['A number. Decimals are allowed.'],
      tips: ['Internet plans are sold in Mbps (bits); browsers and download managers show MB/s (bytes) - divide by 8.', 'Real downloads are typically 5-15% slower because of network overhead.'],
      limitations: ['Actual speed depends on Wi-Fi, server limits and network congestion.'],
      privacy: browserOnly,
      examples: [
        { label: '100 Mbps in MB/s', input: { value: 100, fromUnit: 'Mbit/s', toUnit: 'MB/s' } },
        { label: '1 Gbps fibre', input: { value: 1, fromUnit: 'Gbit/s', toUnit: 'MB/s' } },
        { label: '25 MB/s in Mbps', input: { value: 25, fromUnit: 'MB/s', toUnit: 'Mbit/s' } },
      ],
    },
    faqs: [
      { q: 'How do I convert Mbps to MB/s?', a: 'Divide by 8. A 200 Mbps connection downloads up to 25 MB/s.' },
      { q: 'Why is my download slower than my plan?', a: 'Plans are in megabits, downloads show megabytes (8 times smaller), and Wi-Fi, server speed and protocol overhead reduce the rest.' },
    ],
  }),

  {
    name: 'Fuel Economy Converter',
    slug: 'fuel-economy-converter',
    shortDesc: 'Convert L/100 km, mpg (US and UK), km/L and mi/L',
    longDesc: 'Convert fuel consumption between litres per 100 km, US and UK miles per gallon, kilometres per litre and miles per litre - and see how much fuel you need for 100 km and 100 miles.',
    type: 'UNIT_CONVERTER',
    processorConfig: {
      module: 'units',
      defaults: { fromUnit: 'L/100km', toUnit: 'mpg (US)' },
      units: [
        ...units('Consumption (lower is better)', [['L/100km', 'Litres per 100 km (L/100km)']]),
        ...units('Economy (higher is better)', [['km/L', 'Kilometres per litre (km/L)'], ['mpg (US)', 'Miles per US gallon (mpg)'], ['mpg (UK)', 'Miles per UK gallon (mpg)'], ['mi/L', 'Miles per litre']]),
      ],
    },
    guide: {
      howItWorks: [
        'L/100 km measures fuel used for a fixed distance, so it is the inverse of distance-per-fuel units like mpg and km/L: km/L = 100 ÷ (L/100 km).',
        'mpg is converted through km/L using exact definitions (1 mile = 1.609344 km; US gallon 3.785 L; UK gallon 4.546 L).',
        'Because UK gallons are bigger, the same car shows about 20% more "mpg" in the UK than in the US.',
      ],
      requirements: ['A fuel economy figure above 0.'],
      tips: ['Quick estimate: 235 ÷ US mpg ≈ L/100 km (282 ÷ UK mpg).', 'Small cars use about 5-6 L/100 km (40-47 US mpg); SUVs 8-12 L/100 km.', 'Compare cars in L/100 km: savings add up more clearly when consumption, not economy, is compared.'],
      privacy: browserOnly,
      examples: [
        { label: '6 L/100 km in mpg', input: { value: 6, fromUnit: 'L/100km', toUnit: 'mpg (US)' } },
        { label: '30 US mpg in L/100 km', input: { value: 30, fromUnit: 'mpg (US)', toUnit: 'L/100km' } },
        { label: '18 km/L in mpg', input: { value: 18, fromUnit: 'km/L', toUnit: 'mpg (UK)' } },
      ],
    },
    faqs: [
      { q: 'How do I convert mpg to L/100 km?', a: 'Divide 235.21 by US mpg (or 282.48 by UK mpg). 30 US mpg ≈ 7.8 L/100 km.' },
      { q: 'Why is lower better for L/100 km but higher better for mpg?', a: 'L/100 km measures how much fuel you burn per distance; mpg measures how far you go per unit of fuel. They are inverses.' },
      { q: 'Why are UK mpg numbers higher than US?', a: 'A UK (imperial) gallon is 4.546 L, about 20% more than a US gallon (3.785 L), so you travel further per UK gallon.' },
    ],
  },

  {
    name: 'Pace Converter',
    slug: 'pace-converter',
    shortDesc: 'Convert running pace (min/km, min/mile) and speed, with race finish times',
    longDesc: 'Convert running or walking pace between minutes per kilometre and minutes per mile, and to speed in km/h and mph. Or enter a race distance and finish time to get your pace - with predicted times for 5K, 10K, half marathon and marathon at the same pace.',
    type: 'FUN',
    processorConfig: {
      module: 'calc',
      noTextInput: true,
      hideText: true,
      runLabel: 'Convert',
      options: [
        select('mode', 'I have', [['convert', 'A pace or speed'], ['race', 'A race distance and finish time']]),
        when(field('value', 'Pace (5:30) or speed (11.5)', 'text', { default: '5:30' }), 'mode', 'convert'),
        when(select('unit', 'Unit', [['min/km', 'Minutes per km'], ['min/mile', 'Minutes per mile'], ['km/h', 'km/h'], ['mph', 'mph']]), 'mode', 'convert'),
        when(select('distance', 'Distance', [['5000', '5K'], ['10000', '10K'], ['21097.5', 'Half marathon (21.1 km)'], ['42195', 'Marathon (42.2 km)'], ['custom', 'Other distance...']], '10000'), 'mode', 'race'),
        when(field('customKm', 'Distance (km)', 'number', { min: 0.1 }), 'distance', 'custom'),
        when(field('time', 'Finish time (52:30 or 1:58:00)', 'text'), 'mode', 'race'),
      ],
    },
    guide: {
      howItWorks: [
        'Pace is time per distance; speed is distance per time - one is the inverse of the other. Pace in min/km = 60 ÷ speed in km/h.',
        'Times can be typed as minutes and seconds (5:30), hours, minutes and seconds (1:45:00), or decimal minutes (5.5).',
        'The table shows how long each common race distance takes at this pace.',
      ],
      requirements: ['A pace or speed, or a race distance and your finish time.'],
      tips: ['A 5:00 min/km pace is 12 km/h, or 8:03 per mile.', 'Race predictions assume an even pace - in longer races most people slow down, so add a little time.', 'Use your recent race result in "race" mode to plan training paces.'],
      limitations: ['Predictions at the same pace ignore fatigue, hills and weather.'],
      privacy: 'Everything is calculated in your browser.',
      examples: [
        { label: '5:30 min/km', input: { mode: 'convert', value: '5:30', unit: 'min/km' } },
        { label: '9:00 min/mile', input: { mode: 'convert', value: '9:00', unit: 'min/mile' } },
        { label: '10K in 52:30', input: { mode: 'race', distance: '10000', time: '52:30' } },
        { label: 'Marathon in 3:59:59', input: { mode: 'race', distance: '42195', time: '3:59:59' } },
      ],
    },
    faqs: [
      { q: 'How do I convert min/km to min/mile?', a: 'Multiply by 1.609344. A 5:00 min/km pace is 8:03 min/mile.' },
      { q: 'What pace do I need for a 4-hour marathon?', a: 'About 5:41 per km or 9:09 per mile, if you keep it even all the way.' },
      { q: 'How do I convert km/h to pace?', a: 'Divide 60 by the speed: 10 km/h = 6:00 min/km, 12 km/h = 5:00 min/km.' },
    ],
  },

  {
    name: 'Roman Numeral Converter',
    slug: 'roman-numeral-converter',
    shortDesc: 'Convert numbers to Roman numerals and back',
    longDesc: 'Convert numbers to Roman numerals (2025 → MMXXV) and Roman numerals to numbers, one per line - with a breakdown of how each numeral adds up and a check for non-standard forms. Numbers up to 3,999,999 use the overline for thousands.',
    type: 'FUN',
    processorConfig: {
      module: 'calc',
      compactInput: true,
      runLabel: 'Convert',
      inputLabel: 'Numbers or Roman numerals (one per line)',
      placeholder: '2025\nMCMXCIV\n42',
    },
    guide: {
      howItWorks: [
        'Each line is detected automatically: digits are converted to Roman numerals, letters to a number.',
        'Roman numerals add up symbol values (I 1, V 5, X 10, L 50, C 100, D 500, M 1000), except that a smaller symbol before a larger one is subtracted: IV = 4, IX = 9, XL = 40, CM = 900.',
        'Numbers are written with the fewest symbols, largest first. From 4,000 up, a line over a numeral (vinculum) multiplies it by 1,000.',
        'Forms such as IIII or VX are read, but flagged as non-standard with the usual spelling.',
      ],
      requirements: ['Whole numbers from 1 to 3,999,999, or Roman numerals using I, V, X, L, C, D and M.'],
      tips: ['Years: 2025 = MMXXV, 1999 = MCMXCIX.', 'There is no Roman numeral for zero, and no negative numbers.', 'Clocks often show 4 as IIII - historical, but non-standard.'],
      limitations: ['Overlined numerals (4,000 and above) are produced but cannot be typed back in.'],
      privacy: 'Everything is converted in your browser.',
      examples: [
        { label: 'This year', input: { text: '2025' } },
        { label: 'Read MCMXCIV', input: { text: 'MCMXCIV' } },
        { label: 'Several at once', input: { text: '4\n9\n14\n40\n90\n400\n3999' } },
        { label: 'Non-standard IIII', input: { text: 'IIII' } },
      ],
    },
    faqs: [
      { q: 'How do you write 2025 in Roman numerals?', a: 'MMXXV: M (1000) + M (1000) + X (10) + X (10) + V (5).' },
      { q: 'Why is 4 written IV?', a: 'A smaller numeral before a larger one is subtracted: IV = 5 − 1. Only I, X and C are used this way, and only before the next two larger symbols.' },
      { q: 'What is the largest Roman numeral?', a: 'With standard symbols, 3,999 (MMMCMXCIX). Larger numbers were written with a bar over a numeral to multiply it by 1,000.' },
    ],
  },

  {
    name: 'Number to Words Converter',
    slug: 'number-to-words',
    shortDesc: 'Write numbers in words (cheques, invoices) - or words back to numbers',
    longDesc: 'Spell out any number in English words - for cheques, invoices and legal documents - in the international (million, billion) or Indian (lakh, crore) system, with currency (dollars and cents, rupees and paise), ordinals and UPPERCASE. Or convert number words back into digits.',
    type: 'FUN',
    processorConfig: {
      module: 'calc',
      compactInput: true,
      runLabel: 'Convert',
      inputLabel: 'Number (or words)',
      placeholder: '1250.75',
      options: [
        select('direction', 'Convert', [['toWords', 'Number → words'], ['toNumber', 'Words → number']]),
        when(select('system', 'Number system', [['international', 'International (thousand, million, billion)'], ['indian', 'Indian (thousand, lakh, crore)']]), 'direction', 'toWords'),
        when(select('currency', 'Currency', [['none', 'None - just the number'], ['USD', 'US dollars and cents'], ['INR', 'Indian rupees and paise'], ['EUR', 'Euros and cents'], ['GBP', 'Pounds and pence'], ['AUD', 'Australian dollars'], ['CAD', 'Canadian dollars']]), 'direction', 'toWords'),
        when(select('style', 'Style', [['us', 'US (one hundred five)'], ['uk', 'British (one hundred and five)']]), 'direction', 'toWords'),
        when(select('letterCase', 'Letter case', [['sentence', 'Sentence case'], ['lower', 'lower case'], ['title', 'Title Case'], ['upper', 'UPPER CASE (cheques)']]), 'direction', 'toWords'),
        when(checkbox('ordinal', 'Ordinal (first, twenty-second...)'), 'direction', 'toWords'),
      ],
    },
    guide: {
      howItWorks: [
        'The number is split into groups - thousands, millions and billions in the international system, or thousands, lakhs and crores in the Indian system - and each group is written out.',
        'Decimals are read digit by digit ("point seven five"); with a currency they become cents or paise, rounded to two places, followed by "only" as on cheques.',
        'In words → number mode, number words (including lakh and crore, "and", hyphens, "minus" and "point") are added up back into digits.',
        'Very large numbers are handled exactly, up to decillions (10^36).',
      ],
      requirements: ['A number (commas are fine), or number words in English.'],
      tips: ['For cheques, choose your currency and UPPER CASE, and draw a line after "ONLY".', 'In India, 1,00,000 is one lakh and 1,00,00,000 one crore; choosing INR uses the Indian system automatically.', 'British English adds "and" after hundred: one hundred and five.'],
      limitations: ['English only.', 'Ordinals apply to whole numbers without a currency.'],
      privacy: 'Everything is converted in your browser.',
      examples: [
        { label: 'Cheque $1,250.75', input: { text: '1250.75', currency: 'USD', letterCase: 'upper' } },
        { label: '₹2,50,000 in words', input: { text: '250000', currency: 'INR' } },
        { label: 'One crore (Indian)', input: { text: '12345678', system: 'indian' } },
        { label: 'Words to number', input: { text: 'two million five hundred thousand and twelve', direction: 'toNumber' } },
      ],
    },
    faqs: [
      { q: 'How do I write an amount in words on a cheque?', a: 'Write the whole currency amount in words, then the cents or paise, and end with "only" - for example "One thousand two hundred fifty dollars and seventy-five cents only". This tool does it for you.' },
      { q: 'What is a lakh and a crore?', a: 'Indian numbering units: one lakh is 1,00,000 (one hundred thousand) and one crore is 1,00,00,000 (ten million).' },
      { q: 'Should I write "one hundred and five" or "one hundred five"?', a: 'Both are correct. British English usually includes "and"; American English usually leaves it out, especially on cheques.' },
    ],
  },
];
