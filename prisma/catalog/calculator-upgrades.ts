import type { CatalogTool } from './types';

/**
 * Batch C1: turns the existing calculators into the live "calculator" layout - their group on the
 * Calculators hub, currency support, sliders and units on fields, starting values so a result shows at
 * once, and the formula, worked examples and definitions for the guide. Applied in index.ts.
 */

type OptionPatch = Record<string, unknown>;

interface Upgrade {
  group: string;
  currency?: boolean;
  tableTitle?: string;
  /** Extra fields put first (e.g. the list of numbers, which used to be the text box) */
  addOptions?: Record<string, unknown>[];
  options?: Record<string, OptionPatch>;
  formula: { expression: string; where?: [string, string][]; note?: string }[];
  workedExamples: { title: string; text: string }[];
  definitions: [string, string][];
}

const money = { prefix: 'currency' };
const percent = { suffix: '%' };

export const CALCULATOR_UPGRADES: Record<string, Upgrade> = {
  'loan-emi-calculator': {
    group: 'finance',
    currency: true,
    tableTitle: 'Repayment schedule',
    options: {
      principal: { ...money, slider: [10000, 10000000, 10000] },
      rate: { ...percent, slider: [1, 30, 0.05] },
      tenure: { slider: [1, 30, 1] },
    },
    formula: [
      {
        expression: 'EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1)',
        where: [
          ['P', 'loan amount (principal)'],
          ['r', 'monthly interest rate = annual rate ÷ 12 ÷ 100'],
          ['n', 'number of monthly payments'],
        ],
        note: 'Each month, interest is charged on the balance still owed; the rest of the EMI repays the loan, so the interest part shrinks over time.',
      },
    ],
    workedExamples: [
      { title: 'Car loan', text: 'Borrow 5,00,000 at 9% for 5 years: r = 0.0075, n = 60, so EMI ≈ 10,379. You repay about 6,22,750 in total - 1,22,750 of it interest.' },
      { title: 'Home loan', text: '25,00,000 at 8.5% for 20 years gives an EMI of about 21,696. Over 20 years you pay roughly 27 lakh in interest - more than the loan itself.' },
      { title: 'Shorter term, less interest', text: 'The same 25 lakh over 15 instead of 20 years raises the EMI to about 24,618 but cuts total interest by around 7.8 lakh.' },
      { title: 'Prepaying every month', text: 'On 50 lakh at 8.5% for 20 years (EMI 43,391), paying 5,000 extra every month clears the loan 4 years 5 months early and saves about 13.9 lakh of interest.' },
    ],
    definitions: [
      ['EMI', 'Equated Monthly Instalment - the fixed amount paid every month until the loan is repaid.'],
      ['Principal', 'The amount borrowed, on which interest is charged.'],
      ['Tenure', 'How long you take to repay the loan.'],
      ['Amortization', 'Paying a loan off in instalments; the schedule shows how each payment splits into interest and principal.'],
    ],
  },
  'interest-calculator': {
    group: 'finance',
    currency: true,
    tableTitle: 'Year-by-year growth',
    options: {
      principal: { ...money, default: 100000, slider: [0, 10000000, 1000] },
      rate: { ...percent, slider: [0, 20, 0.1] },
      years: { suffix: 'years', slider: [1, 50, 1] },
      monthlyContribution: { ...money },
      inflation: { ...percent },
    },
    formula: [
      {
        expression: 'A = P × (1 + r ÷ n)^(n × t)',
        where: [
          ['A', 'final amount'],
          ['P', 'starting amount'],
          ['r', 'annual rate as a decimal (5% = 0.05)'],
          ['n', 'times interest is added per year'],
          ['t', 'years'],
        ],
        note: 'Simple interest uses A = P × (1 + r × t): interest is earned only on the starting amount, never on earlier interest.',
      },
    ],
    workedExamples: [
      { title: 'Compound vs simple', text: '1,00,000 at 8% for 10 years grows to about 2,21,964 with monthly compounding, but only 1,80,000 with simple interest.' },
      { title: 'Regular saving', text: 'Starting from zero and adding 5,000 a month at 7% for 20 years builds about 26 lakh, of which 12 lakh is your deposits.' },
      { title: 'Rule of 72', text: 'Divide 72 by the rate to estimate how long money takes to double: at 8% that is about 9 years.' },
    ],
    definitions: [
      ['Compound interest', 'Interest earned on both your money and the interest already added.'],
      ['APY / effective annual rate', 'The yearly return once compounding is included - higher than the stated rate when interest is added more than once a year.'],
      ['Real value', 'What the final amount would buy in today\'s money after inflation.'],
    ],
  },
  'discount-calculator': {
    group: 'shopping-business',
    currency: true,
    options: { price: { ...money }, salePrice: { ...money, default: 90 }, discount: { ...percent, slider: [0, 90, 1] }, extraDiscount: { ...percent }, tax: { ...percent } },
    formula: [
      { expression: 'Final price = Price × (1 − Discount ÷ 100)', where: [['Price', 'original price'], ['Discount', 'discount percentage']] },
      { expression: 'Original price = Sale price ÷ (1 − Discount ÷ 100)' },
    ],
    workedExamples: [
      { title: '25% off', text: 'An item at 120 with 25% off costs 120 × 0.75 = 90 - you save 30.' },
      { title: 'Stacked discounts', text: '20% off then an extra 10% off is 0.8 × 0.9 = 0.72 of the price - a 28% discount in total, not 30%.' },
      { title: 'Find the original price', text: 'A sale price of 75 after 25% off means the original was 75 ÷ 0.75 = 100.' },
    ],
    definitions: [
      ['Discount', 'The percentage taken off the original price.'],
      ['Stacked discount', 'A second discount applied to the already-reduced price.'],
    ],
  },
  'sales-tax-calculator': {
    group: 'shopping-business',
    currency: true,
    options: { amount: { ...money }, gross: { ...money, default: 108.25 }, rate: { ...percent } },
    formula: [
      { expression: 'Total = Price × (1 + Rate ÷ 100)' },
      { expression: 'Price before tax = Total ÷ (1 + Rate ÷ 100)', note: 'To remove tax from a total, divide - subtracting the percentage gives the wrong answer.' },
    ],
    workedExamples: [
      { title: 'Add 8.25% tax', text: '100 + 8.25% = 100 × 1.0825 = 108.25.' },
      { title: 'Remove 20% VAT', text: 'A total of 120 including 20% VAT is 120 ÷ 1.20 = 100 before VAT, so the VAT is 20 (not 24).' },
    ],
    definitions: [
      ['Sales tax', 'A tax added to the price at the till, common in the US.'],
      ['VAT', 'Value added tax, usually already included in shelf prices (UK, EU and many other countries).'],
    ],
  },
  'gst-calculator': {
    group: 'shopping-business',
    options: { amount: { prefix: '₹', slider: [0, 1000000, 100] }, customRate: { ...percent } },
    formula: [
      { expression: 'GST = Amount × Rate ÷ 100', note: 'Within a state, GST is split equally into CGST and SGST; between states it is charged as IGST.' },
      { expression: 'Taxable value = Total ÷ (1 + Rate ÷ 100)' },
    ],
    workedExamples: [
      { title: 'Add 18% GST', text: '₹1,000 + 18% = ₹1,180: ₹90 CGST + ₹90 SGST within a state, or ₹180 IGST to another state.' },
      { title: 'Remove 5% GST', text: 'An invoice of ₹2,100 including 5% GST is ₹2,000 + ₹100 GST.' },
    ],
    definitions: [
      ['CGST / SGST', 'Central and State GST, each half of the rate, on sales within one state.'],
      ['IGST', 'Integrated GST, the full rate, on sales between states and imports.'],
      ['Taxable value', 'The price before GST, on which the tax is calculated.'],
    ],
  },
  'profit-calculator': {
    group: 'shopping-business',
    currency: true,
    options: { cost: { ...money, default: 60 }, price: { ...money, default: 100 }, quantity: { default: 10 }, fixedCosts: { ...money }, targetMargin: { ...percent } },
    formula: [
      { expression: 'Profit = Revenue − Total cost' },
      { expression: 'Margin = Profit ÷ Revenue × 100', note: 'Markup is profit as a share of cost instead: (Price − Cost) ÷ Cost × 100.' },
      { expression: 'Break-even units = Fixed costs ÷ (Price − Cost per unit)' },
    ],
    workedExamples: [
      { title: 'Margin vs markup', text: 'Buy at 60, sell at 100: profit 40, margin 40%, markup 66.7%.' },
      { title: 'Break-even', text: 'With 1,500 fixed costs and 12 profit per unit (cost 8, price 20), you need 125 sales to break even.' },
    ],
    definitions: [
      ['Margin', 'Profit as a percentage of the selling price.'],
      ['Markup', 'Profit as a percentage of the cost price.'],
      ['Break-even point', 'The number of sales where revenue exactly covers all costs.'],
    ],
  },
  'paypal-stripe-fee-calculator': {
    group: 'shopping-business',
    formula: [{ expression: 'Fee = Amount × Percent ÷ 100 + Fixed fee' }, { expression: 'Amount to charge = (Target + Fixed fee) ÷ (1 − Percent ÷ 100)' }],
    workedExamples: [{ title: 'Receive exactly 100', text: 'At 3.49% + 0.49, charge (100 + 0.49) ÷ 0.9651 ≈ 104.12 to receive 100 after fees.' }],
    definitions: [['Fixed fee', 'A flat amount charged on every payment on top of the percentage.']],
  },
  'cpm-calculator': {
    group: 'shopping-business',
    currency: true,
    options: { cost: { ...money }, cpm: { ...money, default: 5 } },
    formula: [{ expression: 'CPM = Cost ÷ Impressions × 1,000' }],
    workedExamples: [{ title: 'Campaign CPM', text: 'Spending 500 for 100,000 impressions is a CPM of 5 - each thousand views cost 5.' }],
    definitions: [
      ['CPM', 'Cost per mille: the price of 1,000 ad impressions.'],
      ['CTR', 'Click-through rate: clicks ÷ impressions × 100.'],
      ['CPC', 'Cost per click: total cost ÷ clicks.'],
    ],
  },
  'bmi-calculator': {
    group: 'health',
    options: {
      weightKg: { suffix: 'kg', slider: [30, 200, 0.5] },
      heightCm: { suffix: 'cm', slider: [120, 220, 1] },
      weightLb: { suffix: 'lb', slider: [66, 440, 1] },
      heightFt: { suffix: 'ft' },
      heightIn: { suffix: 'in' },
    },
    formula: [
      { expression: 'BMI = weight (kg) ÷ height (m)²', note: 'In pounds and inches: BMI = 703 × weight (lb) ÷ height (in)².' },
      { expression: 'Ponderal Index = weight (kg) ÷ height (m)³' },
    ],
    workedExamples: [
      { title: 'Healthy range', text: '70 kg and 1.75 m: 70 ÷ 3.0625 = 22.9 - healthy weight.' },
      { title: 'Imperial units', text: '200 lb at 5 ft 10 in (70 in): 703 × 200 ÷ 4,900 = 28.7 - overweight.' },
      { title: 'Asian cut-offs', text: '68 kg at 1.68 m: BMI 24.1. By WHO cut-offs that is healthy; by the Asian/Indian cut-offs it is overweight (23-24.9), with a healthy range of 52.2-64.6 kg.' },
    ],
    definitions: [
      ['BMI', 'Body mass index: a quick screen of weight for height, not a measure of body fat.'],
      ['BMI Prime', 'Your BMI divided by the top of the healthy range (25, or 23 for Asian cut-offs); above 1.0 is overweight.'],
      ['Ponderal Index', 'Weight ÷ height³ (kg/m³) - like BMI but fairer for very tall or short people.'],
    ],
  },
  'calorie-calculator': {
    group: 'health',
    tableTitle: 'Daily calories for your goal',
    options: { age: { suffix: 'years', slider: [15, 80, 1] }, heightCm: { suffix: 'cm' }, weightKg: { suffix: 'kg' }, heightFt: { suffix: 'ft' }, heightIn: { suffix: 'in' }, weightLb: { suffix: 'lb' } },
    formula: [
      { expression: 'BMR = 10W + 6.25H − 5A + 5 (men) or − 161 (women)', where: [['W', 'weight in kg'], ['H', 'height in cm'], ['A', 'age in years']], note: 'The Mifflin-St Jeor equation. TDEE = BMR × activity factor (1.2 sedentary to 1.9 very active).' },
    ],
    workedExamples: [
      { title: 'Maintenance', text: 'A 30-year-old woman, 165 cm, 62 kg, moderately active: BMR ≈ 1,340 kcal, TDEE ≈ 2,077 kcal a day.' },
      { title: 'Losing weight', text: 'Eating about 500 kcal below TDEE every day leads to roughly 0.5 kg of weight loss a week.' },
    ],
    definitions: [
      ['BMR', 'Basal metabolic rate - calories your body uses at complete rest.'],
      ['TDEE', 'Total daily energy expenditure - BMR plus everything you do in a day.'],
    ],
  },
  'percentage-calculator': {
    group: 'math',
    options: { percent: { ...percent, slider: [0, 100, 1] }, part: { default: 30 }, total: { default: 120 }, from: { default: 80 }, to: { default: 100 }, a: { default: 40 }, b: { default: 60 } },
    formula: [
      { expression: 'X% of Y = X ÷ 100 × Y' },
      { expression: 'Percentage change = (New − Old) ÷ |Old| × 100' },
      { expression: 'Percentage difference = |A − B| ÷ ((A + B) ÷ 2) × 100' },
    ],
    workedExamples: [
      { title: 'Percent of a number', text: '15% of 80 = 0.15 × 80 = 12.' },
      { title: 'Change', text: 'From 80 to 100 is (100 − 80) ÷ 80 × 100 = 25% increase.' },
      { title: 'Reverse a percentage', text: 'A price of 120 after a 20% rise was 120 ÷ 1.2 = 100.' },
    ],
    definitions: [
      ['Percentage point', 'The plain difference between two percentages: 4% to 5% is one percentage point, but a 25% increase.'],
    ],
  },
  'average-calculator': {
    group: 'math',
    addOptions: [{ key: 'text', type: 'textarea', label: 'Numbers (separate with commas, spaces or new lines)', default: '72, 85, 90, 66, 85, 94, 78', wide: true }],
    formula: [
      { expression: 'Mean = Sum of values ÷ Number of values' },
      { expression: 'Weighted mean = Σ(value × weight) ÷ Σ weight' },
      { expression: 'Sample standard deviation = √(Σ(x − mean)² ÷ (n − 1))' },
    ],
    workedExamples: [
      { title: 'Mean and median', text: 'For 1, 2, 2, 3, 12 the mean is 4 but the median is 2 - one large value pulls the mean up.' },
      { title: 'Weighted grades', text: 'Exam 90 (60%) and coursework 70 (40%): (90 × 60 + 70 × 40) ÷ 100 = 82.' },
    ],
    definitions: [
      ['Mean', 'The arithmetic average.'],
      ['Median', 'The middle value once the numbers are sorted.'],
      ['Mode', 'The value that appears most often.'],
      ['Standard deviation', 'How spread out the numbers are around the mean.'],
    ],
  },
  'age-calculator': {
    group: 'date-time',
    options: { birthDate: { default: '1995-06-15' } },
    formula: [{ expression: 'Age = whole years, then months, then days from birth date to today', note: 'People born on 29 February have their birthday on 28 February in non-leap years.' }],
    workedExamples: [{ title: 'Exact age', text: 'Born 15 May 1990, on 22 October 2026 you are 36 years, 5 months and 7 days old.' }],
    definitions: [['Generation', 'Birth-year groups such as Millennials (1981-1996) and Gen Z (1997-2012).']],
  },
  'between-dates-calculator': {
    group: 'date-time',
    options: { startDate: { default: 'today' }, endDate: { default: 'today+100' } },
    formula: [{ expression: 'Days = End date − Start date (+ 1 if the end date counts)' }],
    workedExamples: [
      { title: 'A whole year', text: '1 January to 31 December 2026 is 364 days, or 365 when you count the end date.' },
      { title: 'Business days', text: 'Adding 10 business days to a Friday skips two weekends and lands on the Friday two weeks later.' },
    ],
    definitions: [['Business days', 'Monday to Friday. Public holidays differ by country and are not removed.']],
  },
  'hours-calculator': {
    group: 'date-time',
    currency: true,
    options: { rate: { ...money, default: 20 }, breakMinutes: { suffix: 'min' } },
    formula: [{ expression: 'Hours worked = End − Start − Break', note: 'An end time earlier than the start is treated as the next day (night shifts).' }],
    workedExamples: [{ title: 'Day shift', text: '09:00 to 17:30 with a 30-minute break is 8 hours (8.00 decimal hours).' }],
    definitions: [['Decimal hours', 'Hours as a decimal number for payroll: 7 h 45 min = 7.75 hours.']],
  },
  'gpa-calculator': {
    group: 'education',
    addOptions: [{ key: 'text', type: 'textarea', label: 'Courses - one per line: Course, Grade, Credits', default: 'Math, A-, 4\nHistory, B+, 3\nChemistry, A, 4\nArt, B, 2', wide: true }],
    formula: [{ expression: 'GPA = Σ(grade points × credits) ÷ Σ credits' }],
    workedExamples: [{ title: 'Four courses', text: 'A- (3.7) × 4 + B+ (3.3) × 3 + A (4.0) × 4 + B (3.0) × 2 = 46.7 points over 13 credits = GPA 3.59.' }],
    definitions: [
      ['Credits', 'How much a course counts - usually its hours per week.'],
      ['Weighted GPA', 'Adds a bonus for harder courses (Honors +0.5, AP/IB +1.0).'],
    ],
  },
};

/** Interactive calculators that keep their own layout but still belong to a hub group */
const GROUP_ONLY: Record<string, string> = { 'scientific-calculator': 'math' };

/** Applies the upgrade to a calculator: live layout, group, field extras and guide sections */
export function upgradeCalculator(tool: CatalogTool): CatalogTool {
  if (GROUP_ONLY[tool.slug]) return { ...tool, processorConfig: { ...tool.processorConfig, group: GROUP_ONLY[tool.slug] } };
  const u = CALCULATOR_UPGRADES[tool.slug];
  if (!u || !('module' in tool.processorConfig)) return tool;
  const options = [...(u.addOptions ?? []), ...((tool.processorConfig.options as Record<string, unknown>[] | undefined) ?? []).map((o) => ({ ...o, ...(u.options?.[o.key as string] ?? {}) }))];
  return {
    ...tool,
    processorConfig: {
      ...tool.processorConfig,
      layout: 'calculator',
      noTextInput: true,
      group: u.group,
      ...(u.currency ? { currency: true } : {}),
      ...(u.tableTitle ? { tableTitle: u.tableTitle } : {}),
      options,
    },
    guide: tool.guide ? { ...tool.guide, formula: u.formula, workedExamples: u.workedExamples, definitions: u.definitions } : tool.guide,
  };
}
