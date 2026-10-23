import { CatalogTool, field, select, when } from './types';

/**
 * Batch C2: investment and Indian savings-scheme calculators (module "invest"), in the live calculator
 * layout. Scheme rates are the government's rates at the time of writing and are editable on the page.
 */

const browserOnly = 'Calculations run in your browser - nothing you enter is sent anywhere.';
const RATE_NOTE = 'The default rate is the government rate at the time of writing. Small savings rates are reviewed every quarter - check the current rate at India Post or your bank and change it here.';
export const SCHEME_RATES = { ppf: 7.1, ssy: 8.2, nsc: 7.7, kvp: 7.5, scss: 8.2, pomis: 7.4, rd: 6.7, epf: 8.25 };

const money = (key: string, label: string, def: number, slider?: [number, number, number], extra: Record<string, unknown> = {}) =>
  field(key, label, 'number', { default: def, prefix: 'currency', ...(slider ? { slider } : {}), ...extra });
const rupees = (key: string, label: string, def: number, slider?: [number, number, number], extra: Record<string, unknown> = {}) =>
  field(key, label, 'number', { default: def, prefix: '₹', ...(slider ? { slider } : {}), ...extra });
const percent = (key: string, label: string, def: number, slider?: [number, number, number]) => field(key, label, 'number', { default: def, suffix: '%', ...(slider ? { slider } : {}) });
const years = (key: string, label: string, def: number, slider?: [number, number, number]) => field(key, label, 'number', { default: def, suffix: 'years', ...(slider ? { slider } : {}) });

const calc = (group: string, extra: Record<string, unknown>) => ({ module: 'invest', layout: 'calculator', noTextInput: true, group, ...extra });

export const c2Calculators: CatalogTool[] = [
  // ---------- Investment ----------
  {
    name: 'SIP Calculator',
    slug: 'sip-calculator',
    shortDesc: 'Mutual fund SIP maturity value, invested amount and returns',
    longDesc: 'Find out what a monthly SIP (systematic investment plan) in a mutual fund could grow to: maturity value, total invested and estimated returns, with a year-by-year table and chart. Uses the same formula as AMC and platform calculators.',
    type: 'FUN',
    featured: true,
    processorConfig: calc('investment', {
      currency: true,
      tableTitle: 'Year-by-year growth',
      options: [
        money('monthly', 'Monthly investment', 5000, [500, 200000, 500]),
        percent('rate', 'Expected return (per year)', 12, [1, 30, 0.5]),
        years('years', 'Investment period', 10, [1, 40, 1]),
        select('mode', 'Monthly rate', [['nominal', 'Annual rate ÷ 12 (used by most AMC calculators)'], ['effective', 'Compounded equivalent (more conservative)']]),
      ],
    }),
    guide: {
      howItWorks: [
        'Each monthly instalment is invested at the start of the month and grows until the end of the period - the first one for the full term, the last one for just a month.',
        'The yearly return is turned into a monthly rate - either the annual rate ÷ 12, as Groww, ET Money and AMC calculators do, or the exact compounded equivalent.',
        'Adding up every instalment\'s growth gives the maturity value; subtracting what you put in gives the returns.',
        'The table and chart show how the investment builds up year by year.',
      ],
      requirements: ['Your monthly amount, the return you expect and how many years you will invest.'],
      tips: [
        'Equity mutual funds are often modelled at 10-12% a year over the long term, debt funds at 6-8% - but returns are not guaranteed.',
        'Time matters more than amount: 5,000 a month for 30 years at 12% grows to about 1.76 crore, more than three times what 20 years gives.',
        'Increase your SIP every year as your salary grows - see the Step-up SIP Calculator.',
      ],
      limitations: ['Real fund returns go up and down; this assumes the same return every month.', 'Expense ratios, exit loads and taxes are not deducted.'],
      privacy: browserOnly,
      examples: [
        { label: '5,000 a month for 10 years', input: { monthly: 5000, rate: 12, years: 10 } },
        { label: '10,000 a month for 20 years', input: { monthly: 10000, rate: 12, years: 20 } },
        { label: 'Debt fund, 8%', input: { monthly: 5000, rate: 8, years: 5 } },
      ],
      formula: [
        {
          expression: 'M = P × ((1 + i)ⁿ − 1) ÷ i × (1 + i)',
          where: [
            ['M', 'maturity value'],
            ['P', 'monthly investment'],
            ['i', 'monthly rate (annual rate ÷ 12)'],
            ['n', 'number of instalments (years × 12)'],
          ],
          note: 'The final × (1 + i) is there because each instalment is paid at the start of the month (an annuity due).',
        },
      ],
      workedExamples: [
        { title: '5,000 a month for 10 years at 12%', text: 'i = 1%, n = 120: M = 5,000 × 230.04 × 1.01 ≈ 11,61,695. You invest 6,00,000 and earn about 5,61,695.' },
        { title: '10,000 a month for 20 years', text: 'At 12% this grows to about 99.9 lakh on 24 lakh invested - returns are three times your contributions.' },
        { title: 'Start early', text: '5,000 a month at 12% grows to 49.96 lakh in 20 years but 1.76 crore in 30 years.' },
      ],
      definitions: [
        ['SIP', 'Systematic Investment Plan: investing a fixed amount in a mutual fund at regular intervals, usually monthly.'],
        ['Rupee-cost averaging', 'Buying more units when prices are low and fewer when high, which smooths out your average cost.'],
        ['Maturity value', 'What the investment is estimated to be worth at the end of the period.'],
      ],
    },
    faqs: [
      { q: 'How is SIP maturity calculated?', a: 'With the future value of an annuity due: M = P × ((1 + i)^n − 1) ÷ i × (1 + i), where i is the monthly rate and n the number of months. This calculator does it instantly and shows each year.' },
      { q: 'Are SIP returns guaranteed?', a: 'No. Mutual fund returns depend on the market. The calculator shows what a steady return would produce; real results will be higher or lower.' },
      { q: 'Why is my result different from another calculator?', a: 'Calculators differ in how they turn the yearly return into a monthly one. Most divide by 12 (the default here); some use the compounded equivalent, which gives a slightly lower figure. Switch "Monthly rate" to compare.' },
      { q: 'Can I stop or change my SIP?', a: 'Yes. SIPs can be paused, stopped or increased at any time without penalty, though exit loads may apply to recent units if you redeem early.' },
    ],
  },
  {
    name: 'Step-up SIP Calculator',
    slug: 'step-up-sip-calculator',
    shortDesc: 'SIP returns when you increase your instalment every year',
    longDesc: 'See how much more a SIP grows when you raise the monthly amount every year (a step-up or top-up SIP), compared with keeping it flat. Shows the maturity value, total invested and your final monthly instalment.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      tableTitle: 'Year-by-year growth',
      options: [
        money('monthly', 'Starting monthly investment', 10000, [500, 200000, 500]),
        percent('stepUp', 'Increase every year', 10, [0, 50, 1]),
        percent('rate', 'Expected return (per year)', 12, [1, 30, 0.5]),
        years('years', 'Investment period', 10, [1, 40, 1]),
      ],
    }),
    guide: {
      howItWorks: [
        'You invest the starting amount every month for the first year.',
        'At the start of each new year the instalment rises by your chosen percentage (10,000 → 11,000 → 12,100...).',
        'Every instalment grows at the monthly rate until the end; adding them up gives the maturity value.',
        'It also shows what a flat SIP of the starting amount would reach, so you can see the benefit of stepping up.',
      ],
      requirements: ['A starting monthly amount, the yearly increase, an expected return and the number of years.'],
      tips: ['Match the step-up to your expected pay rise - 5-10% is common.', 'Most fund houses let you set an automatic yearly top-up when you start the SIP.'],
      limitations: ['Assumes a steady return and that the increase happens every year without fail.'],
      privacy: browserOnly,
      examples: [
        { label: '10,000 + 10% a year', input: { monthly: 10000, stepUp: 10, rate: 12, years: 10 } },
        { label: '5,000 + 5% for 20 years', input: { monthly: 5000, stepUp: 5, rate: 12, years: 20 } },
      ],
      formula: [{ expression: 'Pₖ = P₁ × (1 + s)^(k − 1)', where: [['Pₖ', 'monthly instalment in year k'], ['s', 'yearly step-up rate']], note: 'Each month: value = (value + instalment) × (1 + i), with i = annual return ÷ 12.' }],
      workedExamples: [
        { title: '10,000 a month, +10% a year, 12%, 10 years', text: 'You invest about 19.1 lakh and it grows to roughly 33.7 lakh - versus 23.2 lakh for a flat 10,000 SIP.' },
      ],
      definitions: [['Step-up / top-up SIP', 'A SIP whose instalment increases by a fixed percentage or amount every year.']],
    },
    faqs: [
      { q: 'What is a step-up SIP?', a: 'A SIP where the monthly amount goes up every year, usually by a fixed percentage, so your investing keeps pace with your income.' },
      { q: 'How much should I step up?', a: 'Many people use 5-10% a year, roughly in line with salary increases. Even a small step-up makes a large difference over 15-20 years.' },
    ],
  },
  {
    name: 'Lumpsum Calculator',
    slug: 'lumpsum-calculator',
    shortDesc: 'Future value of a one-time investment',
    longDesc: 'Work out what a one-time (lumpsum) investment in a mutual fund, stock or deposit could grow to over the years at an expected return - with the gain, a growth multiple and an optional inflation-adjusted value.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      tableTitle: 'Year-by-year growth',
      options: [
        money('amount', 'Investment', 100000, [1000, 10000000, 1000]),
        percent('rate', 'Expected return (per year)', 12, [1, 30, 0.5]),
        years('years', 'Time period', 10, [1, 40, 1]),
        percent('inflation', 'Inflation (optional)', 0),
      ],
    }),
    guide: {
      howItWorks: ['The investment compounds once a year at the expected return: each year\'s growth is added and earns returns itself.', 'The future value is FV = P × (1 + r)^t.', 'If you add inflation, the result is also shown in today\'s money.'],
      requirements: ['The amount, an expected yearly return and the number of years.'],
      tips: ['Lumpsum works well when markets have fallen or for money you won\'t need for years; otherwise spreading it out (SIP or STP) reduces timing risk.'],
      limitations: ['Assumes a steady yearly return; taxes and fees are not deducted.'],
      privacy: browserOnly,
      examples: [
        { label: '1 lakh for 10 years', input: { amount: 100000, rate: 12, years: 10 } },
        { label: '5 lakh at 10% for 20 years', input: { amount: 500000, rate: 10, years: 20 } },
        { label: 'With 6% inflation', input: { amount: 100000, rate: 12, years: 10, inflation: 6 } },
      ],
      formula: [{ expression: 'FV = P × (1 + r)ᵗ', where: [['FV', 'future value'], ['P', 'amount invested'], ['r', 'yearly return'], ['t', 'years']] }],
      workedExamples: [
        { title: '1 lakh at 12% for 10 years', text: '1,00,000 × 1.12¹⁰ = 3,10,585 - your money grows 3.1 times.' },
        { title: '5 lakh at 10% for 20 years', text: '5,00,000 × 1.10²⁰ = 33,63,750.' },
      ],
      definitions: [['Lumpsum', 'Investing the whole amount at once instead of in instalments.']],
    },
    faqs: [
      { q: 'Lumpsum or SIP - which is better?', a: 'Over long periods a lumpsum invested early usually ends higher because more money is invested for longer, but it carries the risk of investing just before a fall. A SIP spreads that risk.' },
      { q: 'What return should I assume?', a: 'Use a conservative figure: 10-12% for diversified equity funds over 10+ years, 6-7.5% for debt funds and fixed deposits.' },
    ],
  },
  {
    name: 'SWP Calculator',
    slug: 'swp-calculator',
    shortDesc: 'Monthly withdrawals from an investment, and how long the money lasts',
    longDesc: 'Plan a systematic withdrawal plan (SWP): withdraw a fixed amount every month from a mutual fund or corpus while the rest keeps earning, and see the balance left - or when the money runs out.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      tableTitle: 'Year-by-year balance',
      options: [
        money('corpus', 'Total investment', 5000000, [100000, 50000000, 100000]),
        money('withdrawal', 'Monthly withdrawal', 30000, [1000, 500000, 1000]),
        percent('rate', 'Expected return (per year)', 8, [1, 20, 0.5]),
        years('years', 'Time period', 20, [1, 40, 1]),
        percent('increase', 'Raise withdrawals every year (optional)', 0),
      ],
    }),
    guide: {
      howItWorks: ['Each month the withdrawal is taken out first, then the remaining balance earns a month of returns (yearly rate ÷ 12).', 'Withdrawals can rise every year to keep up with inflation.', 'If the balance reaches zero, the calculator tells you exactly when.'],
      requirements: ['Your starting amount, the monthly withdrawal, an expected return and the period.'],
      tips: ['A withdrawal of about 4-5% of the corpus a year is generally considered sustainable for long retirements.', 'Use a debt or hybrid fund for SWP money you need in the next few years.'],
      limitations: ['Market returns vary; a bad run early on can drain the corpus faster than this shows.', 'Capital gains tax on each withdrawal is not included.'],
      privacy: browserOnly,
      examples: [
        { label: '50 lakh, 30,000 a month', input: { corpus: 5000000, withdrawal: 30000, rate: 8, years: 20 } },
        { label: '50 lakh, 50,000 a month', input: { corpus: 5000000, withdrawal: 50000, rate: 8, years: 30 } },
      ],
      formula: [{ expression: 'Balanceₘ = (Balanceₘ₋₁ − W) × (1 + i)', where: [['W', 'monthly withdrawal'], ['i', 'monthly return = yearly rate ÷ 12']] }],
      workedExamples: [
        { title: 'Sustainable', text: '50 lakh at 8% with 30,000 a month: after 20 years you have withdrawn 72 lakh and still hold about 68.5 lakh.' },
        { title: 'Too much', text: 'Withdrawing 50,000 a month from the same 50 lakh runs out after 164 months - about 13 years and 8 months.' },
      ],
      definitions: [['SWP', 'Systematic Withdrawal Plan: redeeming a fixed amount from a mutual fund at regular intervals.']],
    },
    faqs: [
      { q: 'How does an SWP work?', a: 'You choose an amount and the fund house redeems enough units every month to pay it. The units left stay invested and keep earning.' },
      { q: 'Is SWP better than a monthly-income FD?', a: 'For investors in higher tax brackets an SWP from a debt or hybrid fund can be more tax-efficient, because only the gain part of each withdrawal is taxed. FD interest is taxed in full every year.' },
    ],
  },
  {
    name: 'CAGR Calculator',
    slug: 'cagr-calculator',
    shortDesc: 'Compound annual growth rate between two values',
    longDesc: 'Calculate the compound annual growth rate (CAGR) of an investment, business revenue or anything that grows - or find a future value from a growth rate.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      options: [
        select('solve', 'Calculate', [['cagr', 'CAGR from start and end values'], ['future', 'Future value from a CAGR']]),
        money('start', 'Starting value', 100000),
        when(money('end', 'Ending value', 250000), 'solve', 'cagr'),
        when(percent('rate', 'CAGR (per year)', 12), 'solve', 'future'),
        years('years', 'Number of years', 7, [1, 40, 1]),
      ],
    }),
    guide: {
      howItWorks: ['CAGR is the steady yearly rate that would take the starting value to the ending value.', 'It is calculated as (End ÷ Start)^(1 ÷ years) − 1.', 'In "future value" mode the same formula runs the other way.'],
      requirements: ['A starting value, an ending value (or rate) and the number of years. Decimals like 2.5 years are fine.'],
      tips: ['Use CAGR to compare investments held for different lengths of time.', 'For SIPs or irregular deposits use XIRR instead - CAGR assumes one investment at the start.'],
      limitations: ['CAGR hides the ups and downs along the way.'],
      privacy: browserOnly,
      examples: [
        { label: '1 lakh → 2.5 lakh in 7 years', input: { solve: 'cagr', start: 100000, end: 250000, years: 7 } },
        { label: 'Double in 5 years', input: { solve: 'cagr', start: 100, end: 200, years: 5 } },
        { label: '1 lakh at 15% for 10 years', input: { solve: 'future', start: 100000, rate: 15, years: 10 } },
      ],
      formula: [{ expression: 'CAGR = (End ÷ Start)^(1 ÷ n) − 1', where: [['n', 'number of years']] }],
      workedExamples: [
        { title: 'Investment', text: '1,00,000 growing to 2,50,000 in 7 years: (2.5)^(1/7) − 1 = 13.99% a year.' },
        { title: 'Doubling', text: 'Money that doubles in 5 years has a CAGR of 14.87%.' },
      ],
      definitions: [['CAGR', 'Compound Annual Growth Rate - the smoothed yearly growth rate over a period.'], ['Absolute return', 'Total growth as a percentage, ignoring how long it took.']],
    },
    faqs: [
      { q: 'What is a good CAGR?', a: 'It depends on the asset: Indian equity indices have delivered roughly 11-13% over long periods, fixed deposits 6-7%. Compare CAGR with inflation and with alternatives.' },
      { q: 'CAGR vs XIRR?', a: 'CAGR suits a single investment held from start to end. XIRR handles many investments and withdrawals at different dates, such as SIPs.' },
    ],
  },
  {
    name: 'XIRR Calculator',
    slug: 'xirr-calculator',
    shortDesc: 'Annualised return of SIPs and irregular investments',
    longDesc: 'Find the true yearly return (XIRR) of investments made on different dates - SIPs, top-ups, partial withdrawals - from a simple list of dates and amounts, like Excel\'s XIRR function.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      tableTitle: 'Cash flows',
      options: [
        {
          key: 'flows',
          type: 'textarea',
          label: 'Cash flows - one per line: date, amount (money invested is negative, value or redemption positive)',
          default: '2022-01-10, -50000\n2023-03-15, -30000\n2025-01-10, 100000',
          wide: true,
        },
      ],
    }),
    guide: {
      howItWorks: [
        'Each line is a date and an amount: money you put in is negative, money you got back (or today\'s value) is positive.',
        'XIRR is the yearly rate at which all those amounts, discounted to the first date, add up to zero.',
        'It is found numerically (Newton\'s method, with a fallback), the same way Excel and Google Sheets calculate XIRR.',
      ],
      requirements: ['At least one negative and one positive amount, with dates as YYYY-MM-DD or DD/MM/YYYY.'],
      tips: ['To check a SIP, list every instalment as a negative amount and today\'s value as a positive one on today\'s date.', 'Copy columns straight from a spreadsheet - tabs and commas both work.'],
      limitations: ['Very unusual cash flows (several sign changes) can have more than one answer.'],
      privacy: browserOnly,
      examples: [
        { label: 'Two investments', input: { flows: '2022-01-10, -50000\n2023-03-15, -30000\n2025-01-10, 100000' } },
        {
          label: '24-month SIP',
          input: {
            flows: Array.from({ length: 24 }, (_, k) => `${2023 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-05, -5000`).join('\n') + '\n2025-01-05, 135000',
          },
        },
      ],
      formula: [{ expression: 'Σ Cₖ ÷ (1 + r)^((dₖ − d₀) ÷ 365) = 0', where: [['Cₖ', 'cash flow k (negative = invested)'], ['dₖ', 'its date'], ['r', 'XIRR']] }],
      workedExamples: [
        { title: 'Two investments', text: '50,000 in January 2022 and 30,000 in March 2023, worth 1,00,000 in January 2025: XIRR ≈ 9.05% a year.' },
        { title: 'SIP', text: '24 monthly instalments of 5,000 (1.2 lakh) worth 1,35,000 a month after the last: XIRR ≈ 11.7%.' },
      ],
      definitions: [['XIRR', 'Extended Internal Rate of Return - an annualised return for cash flows at irregular dates.']],
    },
    faqs: [
      { q: 'Why do mutual funds show XIRR for SIPs?', a: 'Each SIP instalment is invested for a different length of time, so a simple return or CAGR would be misleading. XIRR accounts for each date.' },
      { q: 'Is XIRR the same as Excel?', a: 'Yes - it uses the same 365-day convention, so results match Excel\'s XIRR function.' },
    ],
  },
  {
    name: 'Mutual Fund Returns Calculator',
    slug: 'mutual-fund-returns-calculator',
    shortDesc: 'Absolute and annualised return of a mutual fund investment',
    longDesc: 'Check how your mutual fund has really done: enter what you invested, what it is worth now and how long you have held it to get the absolute return, the annualised return (CAGR) and the gain or loss.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      options: [money('invested', 'Amount invested', 200000), money('current', 'Current value', 310000), years('years', 'Holding period', 4, [0.5, 30, 0.5])],
    }),
    guide: {
      howItWorks: ['Absolute return compares the gain with what you invested.', 'The annualised return (CAGR) spreads that growth evenly over the years held, so different holdings can be compared.'],
      requirements: ['The amount invested, the current value (from your statement or app) and the holding period.'],
      tips: ['For SIPs or several purchases, use the XIRR Calculator for an accurate annual return.', 'Compare your fund\'s CAGR with its benchmark index over the same period.'],
      limitations: ['Assumes a single investment at the start of the period.'],
      privacy: browserOnly,
      examples: [{ label: '2 lakh → 3.1 lakh in 4 years', input: { invested: 200000, current: 310000, years: 4 } }],
      formula: [{ expression: 'Absolute return = (Current − Invested) ÷ Invested × 100' }, { expression: 'Annualised return = (Current ÷ Invested)^(1 ÷ years) − 1' }],
      workedExamples: [{ title: '4-year holding', text: '2,00,000 grown to 3,10,000: absolute return 55%, annualised 11.58% a year.' }],
      definitions: [['Absolute return', 'Total percentage gain regardless of time.'], ['Annualised return', 'The equivalent steady yearly return (CAGR).']],
    },
    faqs: [
      { q: 'Which return should I look at?', a: 'For holdings over a year, the annualised return - it lets you compare with FDs, other funds and benchmarks. For under a year, the absolute return.' },
    ],
  },
  {
    name: 'Expense Ratio Calculator',
    slug: 'expense-ratio-calculator',
    shortDesc: 'How much a fund\'s fees cost you over time - direct vs regular plans',
    longDesc: 'See the real cost of a mutual fund\'s expense ratio: compare two expense ratios (for example a direct plan at 0.5% and a regular plan at 1.5%) on a lump sum or SIP over the years.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      options: [
        money('amount', 'Lump sum invested', 1000000),
        money('monthly', 'Monthly SIP (optional)', 0),
        percent('gross', 'Return before costs (per year)', 12, [4, 20, 0.5]),
        years('years', 'Years', 20, [1, 40, 1]),
        percent('ratioA', 'Expense ratio A (e.g. direct plan)', 0.5),
        percent('ratioB', 'Expense ratio B (e.g. regular plan)', 1.5),
      ],
    }),
    guide: {
      howItWorks: ['A fund\'s expense ratio is taken out of its returns every day, so the net return is roughly the gross return minus the ratio.', 'The same money is grown at both net returns for the same period, and the difference is the long-term cost of the higher fee.'],
      requirements: ['An amount (lump sum and/or SIP), a gross return, the period and two expense ratios.'],
      tips: ['Direct plans skip distributor commission, so their expense ratio is typically 0.5-1% lower than regular plans of the same fund.', 'Index funds often charge 0.1-0.3%.'],
      limitations: ['Uses a constant return; the real gap varies with market returns.'],
      privacy: browserOnly,
      examples: [
        { label: '10 lakh, 0.5% vs 1.5%', input: { amount: 1000000, gross: 12, years: 20, ratioA: 0.5, ratioB: 1.5 } },
        { label: '10,000 SIP for 20 years', input: { amount: 0, monthly: 10000, gross: 12, years: 20, ratioA: 0.5, ratioB: 1.5 } },
      ],
      formula: [{ expression: 'Net return = Gross return − Expense ratio', note: 'Final value = P × (1 + net return)^years, for each expense ratio.' }],
      workedExamples: [
        { title: 'Lump sum', text: '10 lakh at 12% gross for 20 years: 88.2 lakh at a 0.5% ratio vs 73.7 lakh at 1.5% - the extra 1% costs about 14.5 lakh.' },
        { title: 'SIP', text: '10,000 a month for 20 years: about 93.4 lakh vs 81.8 lakh - a gap of 11.6 lakh.' },
      ],
      definitions: [['Expense ratio', 'The yearly fee a fund charges, as a percentage of your investment.'], ['Direct plan', 'A fund bought directly from the AMC, without distributor commission.']],
    },
    faqs: [{ q: 'Is a 1% difference really that important?', a: 'Over 20 years at 12%, 1% a year less in fees leaves you with roughly 15-20% more money. Fees compound just like returns.' }],
  },
  {
    name: 'Inflation Calculator',
    slug: 'inflation-calculator',
    shortDesc: 'Future cost of today\'s expenses and the falling value of money',
    longDesc: 'See how inflation raises prices and shrinks your money\'s buying power: what something that costs a given amount today will cost in future, and what today\'s money will be worth then.',
    type: 'FUN',
    processorConfig: calc('investment', {
      currency: true,
      options: [money('amount', 'Amount today', 100000), percent('rate', 'Inflation rate (per year)', 6, [1, 15, 0.5]), years('years', 'Years from now', 10, [1, 50, 1])],
    }),
    guide: {
      howItWorks: ['Prices rise by the inflation rate every year, compounding: Future cost = Amount × (1 + inflation)^years.', 'Today\'s money loses buying power at the same rate: Value then = Amount ÷ (1 + inflation)^years.'],
      requirements: ['An amount, an expected inflation rate and the number of years.'],
      tips: ['India\'s consumer inflation has averaged roughly 5-6% over the long term; education and healthcare costs often rise faster (8-10%).', 'Your investments need to beat inflation after tax to really grow.'],
      limitations: ['Inflation varies year to year and by what you buy.'],
      privacy: browserOnly,
      examples: [
        { label: '1 lakh, 6%, 10 years', input: { amount: 100000, rate: 6, years: 10 } },
        { label: '50 lakh goal in 20 years', input: { amount: 5000000, rate: 6, years: 20 } },
      ],
      formula: [{ expression: 'Future cost = A × (1 + i)ⁿ' }, { expression: 'Purchasing power = A ÷ (1 + i)ⁿ' }],
      workedExamples: [
        { title: 'Ten years at 6%', text: 'Something costing 1,00,000 today will cost about 1,79,085; today\'s 1,00,000 will buy only what 55,839 buys now.' },
        { title: 'A future goal', text: 'A 50 lakh expense in today\'s money needs about 1.6 crore in 20 years at 6% inflation.' },
      ],
      definitions: [['Inflation', 'The rate at which prices rise over time.'], ['Purchasing power', 'How much a sum of money can buy.']],
    },
    faqs: [{ q: 'What inflation rate should I use?', a: 'For general planning in India, 6% is a common assumption. Use 8-10% for education and medical costs.' }],
  },
  {
    name: 'Stock Average Calculator',
    slug: 'stock-average-calculator',
    shortDesc: 'Average buy price of shares bought in several lots',
    longDesc: 'Work out your average purchase price after buying the same share several times, your profit or loss at the current price, and how many more shares to buy to bring your average down to a target.',
    type: 'FUN',
    processorConfig: calc('stock-market', {
      currency: true,
      tableTitle: 'Your purchases',
      options: [
        { key: 'lots', type: 'textarea', label: 'Purchases - one per line: quantity, price', default: '10, 250\n20, 200\n15, 180', wide: true },
        money('price', 'Current market price (optional)', 190),
        money('target', 'Target average price (optional)', 0, undefined, { default: '' }),
      ],
    }),
    guide: {
      howItWorks: ['Average price = total amount paid ÷ total shares.', 'With the current price it shows the value and profit or loss.', 'With a target average it works out how many shares to buy at the current price to reach it.'],
      requirements: ['Each purchase as "quantity, price" on its own line.'],
      tips: ['Averaging down only helps if the business is still sound - it also increases how much you have riding on one stock.'],
      limitations: ['Brokerage, taxes and charges are not included.'],
      privacy: browserOnly,
      examples: [
        { label: 'Three purchases', input: { lots: '10, 250\n20, 200\n15, 180', price: 190 } },
        { label: 'Average down to 200', input: { lots: '50, 240', price: 180, target: 200 } },
      ],
      formula: [{ expression: 'Average price = Σ(quantity × price) ÷ Σ quantity' }, { expression: 'Shares to buy = Q × (A − T) ÷ (T − P)', where: [['Q', 'shares held'], ['A', 'current average'], ['T', 'target average'], ['P', 'current price']] }],
      workedExamples: [
        { title: 'Two lots', text: '10 shares at 250 and 20 at 200 cost 6,500 for 30 shares: average 216.67.' },
        { title: 'Averaging down', text: 'Holding 50 at 240 with the price at 180: buying 25 more brings the average to 220; 100 more brings it to 200.' },
      ],
      definitions: [['Averaging down', 'Buying more of a share after its price falls, lowering your average cost.']],
    },
    faqs: [{ q: 'Does averaging down reduce my loss?', a: 'It lowers the price the share needs to reach for you to break even, but the money already lost does not come back - and you now have more invested.' }],
  },

  // ---------- Savings & Government Schemes ----------
  {
    name: 'FD Calculator',
    slug: 'fd-calculator',
    shortDesc: 'Fixed deposit maturity amount and interest',
    longDesc: 'Calculate the maturity amount and interest on a bank or post office fixed deposit with quarterly (or other) compounding - or the monthly/quarterly interest payout - plus the effective yearly yield.',
    type: 'FUN',
    featured: true,
    processorConfig: calc('savings-schemes', {
      currency: true,
      tableTitle: 'Year-by-year growth',
      options: [
        money('amount', 'Deposit amount', 100000, [1000, 10000000, 1000]),
        percent('rate', 'Interest rate (per year)', 7, [3, 10, 0.05]),
        years('years', 'Years', 5, [0, 10, 1]),
        field('months', 'Extra months', 'number', { default: 0, suffix: 'months' }),
        select('payout', 'Interest', [['cumulative', 'Added to the deposit (cumulative)'], ['monthly', 'Paid out every month'], ['quarterly', 'Paid out every quarter']]),
        when(select('compounding', 'Compounding', [['4', 'Quarterly (most Indian banks)'], ['12', 'Monthly'], ['2', 'Half-yearly'], ['1', 'Yearly']]), 'payout', 'cumulative'),
      ],
    }),
    guide: {
      howItWorks: ['In a cumulative FD the interest is added to the deposit every quarter and earns interest itself: A = P × (1 + r/n)^(n × t).', 'In a payout FD the interest is paid to you instead, so it does not compound.', 'The effective yield is the yearly return once quarterly compounding is included.'],
      requirements: ['The deposit amount, the bank\'s rate and the period.'],
      tips: ['Senior citizens usually get 0.25-0.5% extra - enter that rate.', 'Splitting a large deposit across several FDs (a ladder) gives more flexibility for early withdrawal.'],
      limitations: ['Tax on interest and TDS are not deducted. Banks may round slightly differently.'],
      privacy: browserOnly,
      examples: [
        { label: '1 lakh, 7%, 5 years', input: { amount: 100000, rate: 7, years: 5 } },
        { label: '5 lakh, 7.5%, 3 years', input: { amount: 500000, rate: 7.5, years: 3 } },
        { label: 'Monthly interest', input: { amount: 1000000, rate: 7, years: 5, payout: 'monthly' } },
      ],
      formula: [{ expression: 'A = P × (1 + r ÷ n)^(n × t)', where: [['n', 'compounding periods per year (4 = quarterly)'], ['t', 'years']] }],
      workedExamples: [
        { title: '1 lakh, 7%, 5 years', text: 'Quarterly compounding: 1,00,000 × (1.0175)²⁰ = 1,41,478 - interest of 41,478, an effective yield of 7.19%.' },
        { title: '5 lakh, 7.5%, 3 years', text: 'Matures at about 6,24,858.' },
      ],
      definitions: [['Cumulative FD', 'Interest is reinvested and paid with the deposit at maturity.'], ['TDS', 'Tax deducted at source on FD interest above the yearly threshold.'], ['Effective yield', 'The yearly return including compounding.']],
    },
    faqs: [
      { q: 'How is FD interest calculated in India?', a: 'Most banks compound quarterly for deposits of 6 months or more: A = P × (1 + r/4)^(4t). Short deposits often get simple interest.' },
      { q: 'Is FD interest taxable?', a: 'Yes, at your income-tax slab rate. Banks deduct TDS above the yearly threshold unless you submit Form 15G/15H.' },
    ],
  },
  {
    name: 'RD Calculator',
    slug: 'rd-calculator',
    shortDesc: 'Recurring deposit maturity value for banks and post office',
    longDesc: 'Find the maturity value of a recurring deposit (RD) - a fixed amount deposited every month - with interest compounded quarterly, as Indian banks and India Post calculate it.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      currency: true,
      tableTitle: 'Value by year',
      options: [
        money('monthly', 'Monthly deposit', 5000, [100, 100000, 100]),
        percent('rate', 'Interest rate (per year)', SCHEME_RATES.rd, [3, 10, 0.05]),
        years('years', 'Years', 5, [0, 10, 1]),
        field('months', 'Extra months', 'number', { default: 0, suffix: 'months' }),
      ],
    }),
    guide: {
      howItWorks: ['Every instalment earns interest compounded quarterly from the month it is paid until maturity.', 'The first instalment earns interest for the whole term, the last for one month.', 'Adding up every instalment\'s value gives the maturity amount.'],
      requirements: ['The monthly amount, the interest rate and the term. The post office RD runs for 5 years.'],
      tips: ['Pay each instalment on time - banks and India Post charge a small penalty for late payments.', RATE_NOTE],
      limitations: ['India Post and banks may round interest each quarter, so their figure can differ by a few rupees.'],
      privacy: browserOnly,
      examples: [
        { label: 'Post office, 1,000 a month', input: { monthly: 1000, rate: 6.7, years: 5 } },
        { label: '5,000 a month, 7%, 3 years', input: { monthly: 5000, rate: 7, years: 3 } },
      ],
      formula: [{ expression: 'M = Σ P × (1 + r ÷ 4)^(4 × tₖ)', where: [['P', 'monthly deposit'], ['tₖ', 'time instalment k stays invested, in years']] }],
      workedExamples: [
        { title: 'Post office RD', text: '1,000 a month for 5 years at 6.7%: you deposit 60,000 and receive about 71,366.' },
        { title: 'Bank RD', text: '5,000 a month for 3 years at 7%: 1,80,000 deposited grows to about 2,00,686.' },
      ],
      definitions: [['Recurring deposit', 'A deposit where you save a fixed amount every month for a fixed term.']],
    },
    faqs: [{ q: 'RD or SIP?', a: 'An RD gives a guaranteed, fixed return - good for short-term goals. A SIP in an equity fund can earn more over 5+ years but is not guaranteed.' }],
  },
  {
    name: 'PPF Calculator',
    slug: 'ppf-calculator',
    shortDesc: 'Public Provident Fund maturity value, interest and yearly balance',
    longDesc: 'Calculate the maturity value of your Public Provident Fund (PPF) account from your yearly deposit and the current rate, over 15 years or with 5-year extensions - all tax-free under the EEE status.',
    type: 'FUN',
    featured: true,
    processorConfig: calc('savings-schemes', {
      tableTitle: 'Year-by-year balance',
      options: [
        rupees('yearly', 'Yearly deposit (₹500 to ₹1,50,000)', 150000, [500, 150000, 500]),
        percent('rate', 'Interest rate', SCHEME_RATES.ppf, [5, 10, 0.05]),
        select('years', 'Term', [['15', '15 years'], ['20', '20 years (one extension)'], ['25', '25 years (two extensions)'], ['30', '30 years'], ['35', '35 years'], ['40', '40 years']]),
      ],
    }),
    guide: {
      howItWorks: ['PPF interest is worked out monthly on the lowest balance between the 5th and the end of the month, and added once a year.', 'Depositing before 5 April means your deposit earns interest for the whole year - this calculator assumes you do.', 'After 15 years you can extend in blocks of 5 years, with or without new deposits.'],
      requirements: ['Your yearly deposit (₹500 to ₹1,50,000) and the current rate.'],
      tips: ['Deposit by 5 April each year to earn the most interest.', 'Deposits qualify for Section 80C, and both interest and maturity are tax-free.', RATE_NOTE],
      limitations: ['Assumes the same rate for the whole period, though the government revises it each quarter.'],
      privacy: browserOnly,
      examples: [
        { label: '₹1.5 lakh a year', input: { yearly: 150000, rate: SCHEME_RATES.ppf, years: '15' } },
        { label: '₹5,000 a month (₹60,000 a year)', input: { yearly: 60000, rate: SCHEME_RATES.ppf, years: '15' } },
        { label: 'Extended to 25 years', input: { yearly: 150000, rate: SCHEME_RATES.ppf, years: '25' } },
      ],
      formula: [{ expression: 'Bₜ = (Bₜ₋₁ + D) × (1 + r)', where: [['B', 'balance at the end of year t'], ['D', 'yearly deposit made by 5 April'], ['r', 'interest rate']] }],
      workedExamples: [
        { title: 'Maximum deposit', text: '₹1,50,000 every year for 15 years at 7.1%: ₹22.5 lakh deposited grows to ₹40,68,209 - ₹18.18 lakh of tax-free interest.' },
        { title: 'Extend to 25 years', text: 'Keeping the same deposits for 25 years builds about ₹1.03 crore.' },
      ],
      definitions: [['PPF', 'Public Provident Fund - a 15-year government savings scheme with tax-free returns.'], ['EEE', 'Exempt-Exempt-Exempt: deposits, interest and maturity are all tax-free.']],
    },
    faqs: [
      { q: 'What is the PPF interest rate?', a: `The government sets it every quarter; at the time of writing it is ${SCHEME_RATES.ppf}% a year, compounded yearly.` },
      { q: 'Can I withdraw from PPF early?', a: 'Partial withdrawals are allowed from the 7th financial year, and loans from the 3rd to the 6th year. Full closure before 15 years is allowed only in specific cases.' },
      { q: 'What happens after 15 years?', a: 'You can close the account, keep it without new deposits (it keeps earning interest), or extend it in 5-year blocks with deposits.' },
    ],
  },
  {
    name: 'Sukanya Samriddhi Yojana Calculator',
    slug: 'ssy-calculator',
    shortDesc: 'SSY maturity value for your daughter\'s savings account',
    longDesc: 'Plan your daughter\'s Sukanya Samriddhi Yojana (SSY) account: deposits for 15 years, interest for 21 years. See the maturity value, total deposited, tax-free interest and the year it matures.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      tableTitle: 'Year-by-year balance',
      options: [
        rupees('yearly', 'Yearly deposit (₹250 to ₹1,50,000)', 150000, [250, 150000, 250]),
        percent('rate', 'Interest rate', SCHEME_RATES.ssy, [6, 10, 0.05]),
        field('age', "Daughter's age when opening", 'number', { default: 2, suffix: 'years', slider: [0, 10, 1] }),
        field('startYear', 'Year the account opens', 'number', { default: 2026 }),
      ],
    }),
    guide: {
      howItWorks: ['You deposit for the first 15 years of the account.', 'Interest compounds every year for the full 21 years - including the last 6 years without deposits.', 'The account matures 21 years after opening (or earlier on the daughter\'s marriage after 18).'],
      requirements: ['A daughter under 10, a yearly deposit of ₹250 to ₹1,50,000, and the current rate.'],
      tips: ['Up to two daughters (three for twins/triplets) can have accounts.', 'Deposits qualify for Section 80C and the interest and maturity are tax-free.', 'Up to 50% can be withdrawn for higher education after she turns 18.', RATE_NOTE],
      limitations: ['Assumes deposits are made at the start of each year and the rate stays the same.'],
      privacy: browserOnly,
      examples: [
        { label: 'Maximum ₹1.5 lakh a year', input: { yearly: 150000, rate: SCHEME_RATES.ssy, age: 2, startYear: 2026 } },
        { label: '₹50,000 a year', input: { yearly: 50000, rate: SCHEME_RATES.ssy, age: 0, startYear: 2026 } },
      ],
      formula: [{ expression: 'Bₜ = (Bₜ₋₁ + Dₜ) × (1 + r)', where: [['Dₜ', 'deposit in year t (zero after year 15)'], ['r', 'interest rate']], note: 'Run for 21 years from the date of opening.' }],
      workedExamples: [
        { title: 'Maximum deposit', text: '₹1,50,000 a year for 15 years (₹22.5 lakh) at 8.2% grows to about ₹71.8 lakh at maturity.' },
        { title: 'Smaller deposits', text: '₹50,000 a year grows to about ₹23.9 lakh.' },
      ],
      definitions: [['SSY', 'Sukanya Samriddhi Yojana - a government savings scheme for girls under the Beti Bachao Beti Padhao campaign.']],
    },
    faqs: [
      { q: 'Who can open an SSY account?', a: 'A parent or legal guardian of a girl under 10, at a post office or authorised bank.' },
      { q: 'What is the minimum deposit?', a: '₹250 a year. If you miss a year the account becomes irregular and can be revived with a small penalty.' },
    ],
  },
  {
    name: 'EPF Calculator',
    slug: 'epf-calculator',
    shortDesc: 'Employees\' Provident Fund balance at retirement',
    longDesc: 'Estimate your EPF balance at retirement from your basic pay, age, salary growth and the EPF interest rate - with your share, your employer\'s share (after the EPS pension portion) and the interest, year by year.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      tableTitle: 'Year-by-year EPF',
      options: [
        rupees('basic', 'Monthly basic pay + DA', 30000, [5000, 300000, 1000]),
        field('age', 'Your age', 'number', { default: 30, suffix: 'years', slider: [18, 57, 1] }),
        field('retireAge', 'Retirement age', 'number', { default: 58, suffix: 'years' }),
        percent('growth', 'Salary increase per year', 5, [0, 20, 1]),
        percent('rate', 'EPF interest rate', SCHEME_RATES.epf),
        rupees('balance', 'Current EPF balance (optional)', 0),
        percent('employeePct', 'Your contribution (12% or more)', 12),
      ],
    }),
    guide: {
      howItWorks: [
        'You contribute 12% of basic pay + DA every month (more if you opt for Voluntary PF).',
        'Your employer also pays 12%: 8.33% of wages up to ₹15,000 (at most ₹1,250 a month) goes to the Employees\' Pension Scheme (EPS), the rest to your EPF.',
        'Interest is calculated monthly on the running balance and credited at the end of the financial year.',
        'Your salary - and so your contributions - rise once a year by the growth rate.',
      ],
      requirements: ['Your basic pay + DA, age, expected retirement age, salary growth and the EPF rate.'],
      tips: ['Voluntary PF (above 12%) earns the same rate and counts for 80C, but interest on employee contributions above ₹2.5 lakh a year is taxable.', 'Do not withdraw EPF when changing jobs - transfer it to keep compounding.'],
      limitations: ['EPS pension is not included in the balance.', 'The EPF rate is declared each year; it has been between 8.1% and 8.65% over the past decade.'],
      privacy: browserOnly,
      examples: [
        { label: 'Basic ₹30,000, age 30', input: { basic: 30000, age: 30, retireAge: 58, growth: 5, rate: SCHEME_RATES.epf } },
        { label: 'Basic ₹60,000, age 40, ₹8 lakh balance', input: { basic: 60000, age: 40, retireAge: 58, growth: 6, rate: SCHEME_RATES.epf, balance: 800000 } },
      ],
      formula: [
        { expression: 'Employer EPF = 12% × Basic − min(8.33% × Basic, ₹1,250)', note: 'The ₹1,250 cap is 8.33% of the ₹15,000 EPS wage ceiling.' },
        { expression: 'Yearly interest = Σ (monthly balance × rate ÷ 12)' },
      ],
      workedExamples: [{ title: 'Basic ₹30,000 from age 30 to 58', text: 'With 5% yearly raises at 8.25%: you pay about ₹25.2 lakh, your employer ₹21.0 lakh, and interest adds ₹84.9 lakh - about ₹1.31 crore at retirement.' }],
      definitions: [['EPF', 'Employees\' Provident Fund - a retirement savings scheme run by EPFO.'], ['EPS', 'Employees\' Pension Scheme - part of the employer\'s contribution that funds a monthly pension.'], ['VPF', 'Voluntary Provident Fund - extra contributions above 12%.']],
    },
    faqs: [
      { q: 'What is the current EPF interest rate?', a: `${SCHEME_RATES.epf}% for the latest declared year at the time of writing. EPFO announces the rate each year.` },
      { q: 'Is EPF withdrawal tax-free?', a: 'Yes, after 5 years of continuous service. Earlier withdrawals may be taxed and attract TDS.' },
    ],
  },
  {
    name: 'NPS Calculator',
    slug: 'nps-calculator',
    shortDesc: 'National Pension System corpus, lump sum and monthly pension',
    longDesc: 'Estimate your National Pension System (NPS) corpus at retirement, how much you can take as a lump sum, and the monthly pension the annuity part could pay - from your monthly contribution and expected return.',
    type: 'FUN',
    processorConfig: calc('retirement', {
      tableTitle: 'Growth by age',
      options: [
        rupees('monthly', 'Monthly contribution', 5000, [500, 100000, 500]),
        field('age', 'Your age', 'number', { default: 30, suffix: 'years', slider: [18, 69, 1] }),
        field('retireAge', 'Retirement age', 'number', { default: 60, suffix: 'years' }),
        percent('rate', 'Expected return (per year)', 10, [6, 14, 0.5]),
        percent('growth', 'Increase contribution every year (optional)', 0),
        percent('annuityPct', 'Share used to buy an annuity (minimum 40%)', 40, [40, 100, 5]),
        percent('annuityRate', 'Annuity rate (per year)', 6, [4, 9, 0.25]),
      ],
    }),
    guide: {
      howItWorks: ['Your monthly contributions grow at the expected return until retirement.', 'At retirement at least 40% of the corpus must buy an annuity, which pays a monthly pension; the rest can be withdrawn tax-free.', 'Monthly pension = annuity amount × annuity rate ÷ 12.'],
      requirements: ['Your monthly contribution, age, retirement age and expected returns.'],
      tips: ['Equity allocation (up to 75%, tapering with age in Auto choice) drives long-term returns.', 'An extra ₹50,000 a year in NPS qualifies for deduction under Section 80CCD(1B) in the old tax regime.'],
      limitations: ['Returns are market-linked and not guaranteed; annuity rates change with interest rates.'],
      privacy: browserOnly,
      examples: [
        { label: '₹5,000 a month from 30', input: { monthly: 5000, age: 30, retireAge: 60, rate: 10, annuityPct: 40, annuityRate: 6 } },
        { label: '₹10,000 rising 5% a year', input: { monthly: 10000, age: 35, retireAge: 60, rate: 10, growth: 5, annuityPct: 40, annuityRate: 6 } },
      ],
      formula: [{ expression: 'Pension = Corpus × Annuity share × Annuity rate ÷ 12', note: 'The corpus is the SIP future value of your contributions.' }],
      workedExamples: [{ title: '₹5,000 a month from 30 to 60', text: 'At 10%: ₹18 lakh contributed grows to about ₹1.14 crore. ₹68.4 lakh can be withdrawn; ₹45.6 lakh buys an annuity paying about ₹22,793 a month at 6%.' }],
      definitions: [['Annuity', 'An insurance product that pays a fixed income for life in exchange for a lump sum.'], ['Tier I', 'The main NPS pension account with withdrawal restrictions and tax benefits.']],
    },
    faqs: [
      { q: 'How much NPS can I withdraw at retirement?', a: 'Up to 60% of the corpus as a tax-free lump sum; at least 40% must buy an annuity. If the corpus is small, the whole amount may be withdrawn.' },
      { q: 'What return does NPS give?', a: 'It depends on your asset mix. Equity schemes have historically returned around 10-12% a year and government bond schemes 8-9%, but future returns can differ.' },
    ],
  },
  {
    name: 'NSC Calculator',
    slug: 'nsc-calculator',
    shortDesc: 'National Savings Certificate maturity value and yearly interest',
    longDesc: 'Calculate the 5-year maturity value of a National Savings Certificate (NSC), and the interest accrued each year - which counts as a fresh 80C investment in years 1-4.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      tableTitle: 'Interest each year',
      options: [rupees('amount', 'Investment (minimum ₹1,000)', 100000, [1000, 1500000, 1000]), percent('rate', 'Interest rate', SCHEME_RATES.nsc)],
    }),
    guide: {
      howItWorks: ['NSC interest compounds once a year but is paid only at maturity after 5 years.', 'Each year\'s interest is treated as reinvested, so it can be claimed under Section 80C (except in the final year).'],
      requirements: ['The amount (₹1,000 or more, in multiples of ₹100) and the current rate.'],
      tips: ['Interest is taxable at your slab rate, but the 80C claim on accrued interest offsets much of it in years 1-4.', RATE_NOTE],
      limitations: ['The rate is fixed at the rate on the day you invest.'],
      privacy: browserOnly,
      examples: [{ label: '₹1 lakh', input: { amount: 100000, rate: SCHEME_RATES.nsc } }],
      formula: [{ expression: 'A = P × (1 + r)⁵' }],
      workedExamples: [{ title: '₹1 lakh at 7.7%', text: 'Matures at ₹1,44,903 after 5 years. The first year\'s interest of ₹7,700 can be claimed under 80C in year 2.' }],
      definitions: [['NSC', 'National Savings Certificate - a 5-year fixed-income post office scheme.']],
    },
    faqs: [{ q: 'Can I withdraw NSC early?', a: 'Only on the holder\'s death, by court order or when pledged and forfeited. Otherwise the money is locked for 5 years.' }],
  },
  {
    name: 'KVP Calculator',
    slug: 'kvp-calculator',
    shortDesc: 'Kisan Vikas Patra: when your money doubles',
    longDesc: 'See when a Kisan Vikas Patra (KVP) doubles your money at the current rate, and the maturity value.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', { options: [rupees('amount', 'Investment (minimum ₹1,000)', 100000, [1000, 1000000, 1000]), percent('rate', 'Interest rate', SCHEME_RATES.kvp)] }),
    guide: {
      howItWorks: ['KVP doubles the amount you invest. The time it takes follows from the rate, compounded yearly: months = ln 2 ÷ ln(1 + rate) × 12.', 'At the current rate the doubling period is announced by the government (115 months at 7.5%).'],
      requirements: ['The amount (₹1,000 or more, in multiples of ₹100) and the current rate.'],
      tips: ['KVP has no upper limit, but investments above ₹50,000 need PAN, and above ₹10 lakh proof of income.', RATE_NOTE],
      limitations: ['No tax benefit; interest is taxable on accrual or at maturity.'],
      privacy: browserOnly,
      examples: [{ label: '₹1 lakh', input: { amount: 100000, rate: SCHEME_RATES.kvp } }],
      formula: [{ expression: 'Months to double = ln 2 ÷ ln(1 + r) × 12' }],
      workedExamples: [{ title: '₹1 lakh at 7.5%', text: 'Doubles to ₹2,00,000 in 115 months (9 years 7 months).' }],
      definitions: [['KVP', 'Kisan Vikas Patra - a post office certificate that doubles your money over a fixed term.']],
    },
    faqs: [{ q: 'Can KVP be cashed early?', a: 'Yes, after 2 years 6 months, at a reduced value.' }],
  },
  {
    name: 'SCSS Calculator',
    slug: 'scss-calculator',
    shortDesc: 'Senior Citizens Savings Scheme quarterly interest',
    longDesc: 'Calculate the quarterly interest from the Senior Citizens Savings Scheme (SCSS), the yearly income and the total over the term.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      options: [rupees('amount', 'Investment (₹1,000 to ₹30 lakh)', 3000000, [1000, 3000000, 1000]), percent('rate', 'Interest rate', SCHEME_RATES.scss), select('years', 'Term', [['5', '5 years'], ['8', '5 + 3 years (extended)']])],
    }),
    guide: {
      howItWorks: ['SCSS pays simple interest every quarter on 1 April, 1 July, 1 October and 1 January.', 'Quarterly interest = deposit × rate ÷ 4. The deposit is returned after 5 years, or 8 with the extension.'],
      requirements: ['Age 60+ (55+ for retired civilians and 50+ for retired defence personnel), up to ₹30 lakh in multiples of ₹1,000.'],
      tips: ['Deposits qualify for Section 80C.', 'Split between spouses (each can invest up to ₹30 lakh) to double the income.', RATE_NOTE],
      limitations: ['Interest is fully taxable; TDS applies above the threshold.'],
      privacy: browserOnly,
      examples: [{ label: '₹30 lakh', input: { amount: 3000000, rate: SCHEME_RATES.scss, years: '5' } }, { label: '₹10 lakh', input: { amount: 1000000, rate: SCHEME_RATES.scss, years: '5' } }],
      formula: [{ expression: 'Quarterly interest = Deposit × Rate ÷ 4' }],
      workedExamples: [{ title: '₹30 lakh at 8.2%', text: '₹61,500 every quarter, ₹2,46,000 a year and ₹12.3 lakh over 5 years.' }],
      definitions: [['SCSS', 'Senior Citizens Savings Scheme - a government-backed income scheme for retirees.']],
    },
    faqs: [{ q: 'Can SCSS be closed early?', a: 'Yes, with a penalty: 1.5% of the deposit before 2 years and 1% after 2 years.' }],
  },
  {
    name: 'Post Office MIS Calculator',
    slug: 'pomis-calculator',
    shortDesc: 'Post Office Monthly Income Scheme payout',
    longDesc: 'Calculate the monthly income from the Post Office Monthly Income Scheme (POMIS) for single and joint accounts, and the total interest over 5 years.',
    type: 'FUN',
    processorConfig: calc('savings-schemes', {
      options: [
        select('account', 'Account', [['single', 'Single (up to ₹9 lakh)'], ['joint', 'Joint (up to ₹15 lakh)']]),
        rupees('amount', 'Investment', 900000, [1000, 1500000, 1000]),
        percent('rate', 'Interest rate', SCHEME_RATES.pomis),
      ],
    }),
    guide: {
      howItWorks: ['POMIS pays interest every month: deposit × rate ÷ 12.', 'After 5 years the deposit is returned.'],
      requirements: ['Up to ₹9 lakh in a single account or ₹15 lakh in a joint account, in multiples of ₹1,000.'],
      tips: ['Pair POMIS with an RD to reinvest the monthly income.', RATE_NOTE],
      limitations: ['No 80C benefit; interest is taxable.'],
      privacy: browserOnly,
      examples: [{ label: 'Single, ₹9 lakh', input: { account: 'single', amount: 900000, rate: SCHEME_RATES.pomis } }, { label: 'Joint, ₹15 lakh', input: { account: 'joint', amount: 1500000, rate: SCHEME_RATES.pomis } }],
      formula: [{ expression: 'Monthly income = Deposit × Rate ÷ 12' }],
      workedExamples: [{ title: '₹9 lakh at 7.4%', text: '₹5,550 a month - ₹3,33,000 over 5 years. A ₹15 lakh joint account pays ₹9,250 a month.' }],
      definitions: [['POMIS', 'Post Office Monthly Income Scheme - a 5-year deposit that pays interest monthly.']],
    },
    faqs: [{ q: 'Can I withdraw early from POMIS?', a: 'After 1 year: a 2% deduction before 3 years and 1% after 3 years.' }],
  },
  {
    name: 'Atal Pension Yojana Calculator',
    slug: 'apy-calculator',
    shortDesc: 'APY monthly contribution for a guaranteed pension',
    longDesc: 'Find your Atal Pension Yojana (APY) monthly contribution for a guaranteed pension of ₹1,000 to ₹5,000 a month from age 60, using the official PFRDA contribution chart.',
    type: 'FUN',
    processorConfig: calc('retirement', {
      tableTitle: 'Contribution at your age for each pension',
      options: [field('age', 'Your age (18 to 40)', 'number', { default: 25, suffix: 'years', slider: [18, 40, 1] }), select('pension', 'Monthly pension from 60', [['5000', '₹5,000'], ['4000', '₹4,000'], ['3000', '₹3,000'], ['2000', '₹2,000'], ['1000', '₹1,000']])],
    }),
    guide: {
      howItWorks: ['APY guarantees a fixed monthly pension from 60. Your contribution depends only on your age when you join and the pension you choose.', 'Amounts come from the official PFRDA chart, which this calculator reproduces for ages 18-40.', 'After you and your spouse, the corpus (₹1.7 lakh to ₹8.5 lakh) is returned to your nominee.'],
      requirements: ['Age 18-40 and a savings account. Income-tax payers cannot join (since 1 October 2022).'],
      tips: ['Join early: the same pension costs about seven times more at 40 than at 18.', 'Contributions are auto-debited monthly, quarterly or half-yearly.'],
      limitations: ['Quarterly and half-yearly contribution amounts are not shown.', 'The pension is fixed and not adjusted for inflation.'],
      privacy: browserOnly,
      examples: [{ label: 'Age 25, ₹5,000 pension', input: { age: 25, pension: '5000' } }, { label: 'Age 30, ₹1,000 pension', input: { age: 30, pension: '1000' } }],
      formula: [{ expression: 'Contribution = PFRDA chart[age][pension]', note: 'The chart is set by the government; there is no formula to apply.' }],
      workedExamples: [{ title: 'Joining at 25', text: '₹376 a month for 35 years secures ₹5,000 a month from 60. A ₹1,000 pension at 30 costs ₹116 a month.' }],
      definitions: [['APY', 'Atal Pension Yojana - a government-guaranteed pension scheme for unorganised-sector workers.']],
    },
    faqs: [
      { q: 'Who can join APY?', a: 'Indian citizens aged 18-40 with a savings account who are not income-tax payers.' },
      { q: 'Can I change my pension amount later?', a: 'Yes, once a year in April, by adjusting your contribution.' },
    ],
  },
];
