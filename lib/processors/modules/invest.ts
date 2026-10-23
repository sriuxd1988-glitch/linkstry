import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText } from '../define';
import { CURRENCY_CODES, compactMoney, formatMoney, type Currency } from '@/lib/money';
import {
  apy,
  cagr,
  compoundYearly,
  epf,
  expenseRatioImpact,
  fixedDeposit,
  inflation,
  kvpMonthsToDouble,
  lumpsum,
  monthlyRate,
  nps,
  ppf,
  recurringDeposit,
  regularIncome,
  sharesForTarget,
  sip,
  sipFormula,
  ssy,
  stockAverage,
  swp,
  xirr,
  type Compounding,
} from '@/lib/invest-math';

/**
 * Investment and Indian savings-scheme calculators (Batch C2). Browser-side; maths in lib/invest-math.ts.
 * Scheme calculators (PPF, SSY, SCSS...) always use rupees; the investing ones follow the chosen currency.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min.toLocaleString('en-IN')}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max.toLocaleString('en-IN')}`)
  );
const optionalN = (min: number, max: number) =>
  z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const pct = (v: number, d = 2) => `${Number(v.toFixed(d)).toLocaleString('en-US')}%`;
const yrs = (y: number) => `${Number(y.toFixed(2))} year${y === 1 ? '' : 's'}`;
const months = (m: number) => {
  const y = Math.floor(m / 12);
  const r = m % 12;
  return [y && `${y} year${y === 1 ? '' : 's'}`, r && `${r} month${r === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '0 months';
};
const inr = (v: number) => formatMoney(v, 'INR');
const inr0 = (v: number) => formatMoney(v, 'INR', 0);

/** Stacked yearly chart of money put in and what it earned */
const growthChart = (rows: { year: number; invested: number; value: number }[], label = 'Returns') => ({
  type: 'bar' as const,
  labels: rows.map((r) => `Y${r.year}`),
  series: [
    { name: 'Invested', values: rows.map((r) => r.invested) },
    { name: label, values: rows.map((r) => Math.max(0, r.value - r.invested)) },
  ],
  stacked: true,
  format: 'money' as const,
});

const growthTable = (rows: { year: number; invested: number; value: number }[], m: (v: number) => string, gainLabel = 'Returns') =>
  table(['Year', 'Invested', gainLabel, 'Value'], rows.map((r) => [r.year, m(r.invested), m(r.value - r.invested), m(r.value)]));

/** "2024-01-05, -5000" lines -> cash flows */
function parseFlows(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((line, k) => {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4})\s*[,;\t ]\s*(-?[\d,]*\.?\d+)$/);
      if (!m) throw new ToolError(`Line ${k + 1}: write "date, amount", e.g. 2024-01-05, -5000`, 'INVALID_LINE');
      let date: Date;
      if (/^\d{4}/.test(m[1])) date = new Date(`${m[1]}T00:00:00Z`);
      else {
        const [d, mo, y] = m[1].split(/[/.-]/).map(Number);
        date = new Date(Date.UTC(y, mo - 1, d));
      }
      if (Number.isNaN(date.getTime())) throw new ToolError(`Line ${k + 1}: "${m[1]}" is not a valid date`, 'INVALID_DATE');
      return { date, amount: Number(m[2].replace(/,/g, '')) };
    });
}

export const processors: ProcessorMap = {
  'sip-calculator': defineProcessor(
    z.object({
      monthly: n(1, 1e9, 'the monthly investment'),
      rate: n(0, 50, 'the expected return'),
      years: n(1, 50, 'the number of years'),
      mode: z.enum(['nominal', 'effective']).optional().default('nominal'),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const s = sip(o.monthly, o.rate, o.years, { mode: o.mode });
      const i = monthlyRate(o.rate, o.mode);
      const count = Math.round(o.years * 12);
      return {
        result: `Maturity value: ${m(s.value)}`,
        stats: { 'Maturity value': m(s.value), 'Invested amount': m(s.invested), 'Estimated returns': m(s.gain), 'Wealth gained': `${(s.gain / s.invested * 100).toFixed(1)}% on your money` },
        steps: [
          o.mode === 'nominal' ? `Monthly rate i = ${o.rate}% ÷ 12 = ${(i * 100).toFixed(4)}%` : `Monthly rate i = (1 + ${o.rate}%)^(1/12) − 1 = ${(i * 100).toFixed(4)}%`,
          `Number of instalments n = ${o.years} × 12 = ${count}`,
          `M = P × ((1 + i)^n − 1) ÷ i × (1 + i) = ${m(o.monthly)} × ${(((1 + i) ** count - 1) / i).toFixed(2)} × ${(1 + i).toFixed(6)} = ${m(sipFormula(o.monthly, i, count))}`,
          `Returns = ${m(s.value)} − ${m(s.invested)} = ${m(s.gain)}`,
        ],
        chart: growthChart(s.rows),
        table: growthTable(s.rows, m),
      };
    }
  ),

  'step-up-sip-calculator': defineProcessor(
    z.object({
      monthly: n(1, 1e9, 'the starting monthly investment'),
      stepUp: n(0, 100, 'the yearly increase'),
      rate: n(0, 50, 'the expected return'),
      years: n(1, 50, 'the number of years'),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const s = sip(o.monthly, o.rate, o.years, { stepUpPct: o.stepUp });
      const flat = sip(o.monthly, o.rate, o.years);
      return {
        result: `Maturity value: ${m(s.value)}`,
        stats: {
          'Maturity value': m(s.value),
          'Invested amount': m(s.invested),
          'Estimated returns': m(s.gain),
          'Final monthly instalment': m(s.lastInstalment),
          'Without step-up you would have': m(flat.value),
          'Extra from stepping up': m(s.value - flat.value),
        },
        steps: [
          `Year 1 instalment: ${m(o.monthly)} a month; it rises ${o.stepUp}% every year, reaching ${m(s.lastInstalment)} in year ${Math.ceil(o.years)}`,
          `Each instalment grows at ${o.rate}% ÷ 12 a month until the end (paid at the start of each month)`,
          `Total invested ${m(s.invested)}; value ${m(s.value)}; returns ${m(s.gain)}`,
        ],
        chart: growthChart(s.rows),
        table: growthTable(s.rows, m),
      };
    }
  ),

  'lumpsum-calculator': defineProcessor(
    z.object({ amount: n(1, 1e12, 'the amount'), rate: n(0, 50, 'the expected return'), years: n(1, 60, 'the number of years'), inflation: optionalN(0, 30), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const l = lumpsum(o.amount, o.rate, o.years);
      const real = o.inflation ? l.value / (1 + o.inflation / 100) ** o.years : null;
      return {
        result: `Future value: ${m(l.value)}`,
        stats: {
          'Future value': m(l.value),
          'Amount invested': m(o.amount),
          'Estimated returns': m(l.gain),
          'Grows by': `${(l.value / o.amount).toFixed(2)}×`,
          ...(real !== null ? { [`In today's money (${o.inflation}% inflation)`]: m(real) } : {}),
        },
        steps: [`FV = P × (1 + r)^t = ${m(o.amount)} × (1 + ${o.rate / 100})^${o.years}`, `= ${m(o.amount)} × ${((1 + o.rate / 100) ** o.years).toFixed(4)} = ${m(l.value)}`, ...(real !== null ? [`Real value = ${m(l.value)} ÷ (1 + ${o.inflation! / 100})^${o.years} = ${m(real)}`] : [])],
        chart: growthChart(l.rows),
        table: growthTable(l.rows, m),
      };
    }
  ),

  'swp-calculator': defineProcessor(
    z.object({
      corpus: n(1, 1e12, 'the starting amount'),
      withdrawal: n(1, 1e10, 'the monthly withdrawal'),
      rate: n(0, 50, 'the expected return'),
      years: n(1, 60, 'the number of years'),
      increase: optionalN(0, 50),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const s = swp(o.corpus, o.withdrawal, o.rate, o.years, o.increase ?? 0);
      return {
        result: s.lastsMonths ? `The money runs out after ${months(s.lastsMonths)}` : `Balance after ${yrs(o.years)}: ${m(s.balance)}`,
        stats: {
          ...(s.lastsMonths ? { 'Money runs out after': months(s.lastsMonths) } : { 'Balance at the end': m(s.balance) }),
          'Total withdrawn': m(s.withdrawn),
          'Returns earned': m(s.earned),
          'Starting amount': m(o.corpus),
          ...(s.lastsMonths ? { 'Balance at the end': m(0) } : {}),
        },
        steps: [
          `Each month: take out ${m(o.withdrawal)}${o.increase ? ` (rising ${o.increase}% a year)` : ''}, then the rest earns ${o.rate}% ÷ 12 = ${(monthlyRate(o.rate) * 100).toFixed(4)}%`,
          `Over ${s.rows.length} year${s.rows.length === 1 ? '' : 's'}: withdrawn ${m(s.withdrawn)}, returns ${m(s.earned)}`,
          s.lastsMonths ? `The balance reaches zero in month ${s.lastsMonths}` : `Left over: ${m(o.corpus)} + ${m(s.earned)} − ${m(s.withdrawn)} = ${m(s.balance)}`,
        ],
        ...(s.lastsMonths ? { note: 'Your withdrawals are larger than the returns can support. Withdraw less, start with more, or assume a longer horizon only if you have other income.' } : {}),
        chart: { type: 'line', labels: ['Start', ...s.rows.map((r) => `Y${r.year}`)], series: [{ name: 'Balance', values: [o.corpus, ...s.rows.map((r) => r.balance)] }], format: 'money' },
        table: table(['Year', 'Withdrawn', 'Returns', 'Balance'], s.rows.map((r) => [r.year, m(r.withdrawn), m(r.earned), m(r.balance)])),
      };
    }
  ),

  'cagr-calculator': defineProcessor(
    z.object({
      solve: z.enum(['cagr', 'future']).optional().default('cagr'),
      start: n(0.01, 1e13, 'the starting value'),
      end: optionalN(0, 1e15),
      rate: optionalN(-99, 1000),
      years: n(0.1, 100, 'the number of years'),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      let rate: number;
      let end: number;
      if (o.solve === 'cagr') {
        if (o.end === undefined) throw new ToolError('Enter the ending value', 'MISSING_INPUT');
        end = o.end;
        rate = cagr(o.start, end, o.years);
      } else {
        if (o.rate === undefined) throw new ToolError('Enter the growth rate', 'MISSING_INPUT');
        rate = o.rate;
        end = o.start * (1 + rate / 100) ** o.years;
      }
      const path = Array.from({ length: Math.ceil(o.years) + 1 }, (_, y) => o.start * (1 + rate / 100) ** Math.min(y, o.years));
      return {
        result: o.solve === 'cagr' ? `CAGR: ${pct(rate)}` : `Value after ${yrs(o.years)}: ${m(end)}`,
        stats: o.solve === 'cagr'
          ? { CAGR: pct(rate), 'Absolute return': pct(((end - o.start) / o.start) * 100), 'Grew by': `${(end / o.start).toFixed(2)}×`, Period: yrs(o.years) }
          : { 'Future value': m(end), Growth: m(end - o.start), 'Grows by': `${(end / o.start).toFixed(2)}×` },
        steps: o.solve === 'cagr'
          ? [`CAGR = (End ÷ Start)^(1 ÷ years) − 1`, `= (${m(end)} ÷ ${m(o.start)})^(1 ÷ ${o.years}) − 1 = ${(end / o.start).toFixed(4)}^${(1 / o.years).toFixed(4)} − 1 = ${pct(rate, 3)}`]
          : [`End = Start × (1 + CAGR)^years = ${m(o.start)} × ${(1 + rate / 100).toFixed(4)}^${o.years} = ${m(end)}`],
        chart: { type: 'line', labels: path.map((_, y) => (y ? `Y${y}` : 'Start')), series: [{ name: 'Value at a steady CAGR', values: path }], format: 'money' },
      };
    }
  ),

  'xirr-calculator': defineProcessor(
    z.object({ flows: optionalText(), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const flows = parseFlows(o.flows);
      if (flows.length < 2) throw new ToolError('Enter at least two cash flows: money you invested (negative) and what it is worth now or what you got back (positive)', 'MISSING_INPUT');
      if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) throw new ToolError('You need at least one investment (negative amount) and one value or withdrawal (positive amount)', 'INVALID_INPUT');
      const rate = xirr(flows);
      if (!Number.isFinite(rate)) throw new ToolError('No XIRR could be found for these cash flows - check the signs and dates', 'NO_SOLUTION');
      const paid = -flows.filter((f) => f.amount < 0).reduce((s, f) => s + f.amount, 0);
      const got = flows.filter((f) => f.amount > 0).reduce((s, f) => s + f.amount, 0);
      const sorted = [...flows].sort((a, b) => a.date.getTime() - b.date.getTime());
      const days = (sorted[sorted.length - 1].date.getTime() - sorted[0].date.getTime()) / 86_400_000;
      return {
        result: `XIRR: ${pct(rate)}`,
        stats: { XIRR: pct(rate), 'Total invested': m(paid), 'Total value / received': m(got), Profit: m(got - paid), 'Absolute return': pct(((got - paid) / paid) * 100), Period: `${Math.round(days).toLocaleString('en-US')} days` },
        steps: [
          `${flows.length} cash flows from ${sorted[0].date.toISOString().slice(0, 10)} to ${sorted[sorted.length - 1].date.toISOString().slice(0, 10)}`,
          'XIRR is the yearly rate r that makes Σ amount ÷ (1 + r)^(days since the first flow ÷ 365) equal to zero',
          `Solving numerically gives r = ${pct(rate, 4)}`,
        ],
        table: table(['Date', 'Amount', 'Type'], sorted.map((f) => [f.date.toISOString().slice(0, 10), m(f.amount), f.amount < 0 ? 'Invested' : 'Received / value'])),
      };
    }
  ),

  'mutual-fund-returns-calculator': defineProcessor(
    z.object({ invested: n(1, 1e13, 'the amount invested'), current: n(0, 1e15, 'the current value'), years: n(0.01, 100, 'the holding period'), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const abs = ((o.current - o.invested) / o.invested) * 100;
      const annual = cagr(o.invested, o.current, o.years);
      return {
        result: `Annualised return (CAGR): ${pct(annual)}`,
        stats: { 'Annualised return (CAGR)': pct(annual), 'Absolute return': pct(abs), [o.current >= o.invested ? 'Gain' : 'Loss']: m(Math.abs(o.current - o.invested)), 'Current value': m(o.current) },
        steps: [`Absolute return = (${m(o.current)} − ${m(o.invested)}) ÷ ${m(o.invested)} × 100 = ${pct(abs)}`, `CAGR = (${m(o.current)} ÷ ${m(o.invested)})^(1 ÷ ${o.years}) − 1 = ${pct(annual)}`],
        ...(o.years < 1 ? { note: 'For holdings under a year, the absolute return is the fairer measure - annualising a short period can exaggerate it.' } : {}),
        chart: { type: 'donut', items: [{ label: 'Invested', value: Math.min(o.invested, o.current) }, { label: o.current >= o.invested ? 'Gain' : 'Loss', value: Math.abs(o.current - o.invested) }], format: 'money' },
      };
    }
  ),

  'expense-ratio-calculator': defineProcessor(
    z.object({
      amount: n(0, 1e12, 'the amount invested'),
      monthly: optionalN(0, 1e9),
      years: n(1, 50, 'the number of years'),
      gross: n(0, 50, 'the return before costs'),
      ratioA: n(0, 5, 'the first expense ratio'),
      ratioB: n(0, 5, 'the second expense ratio'),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      if (!o.amount && !o.monthly) throw new ToolError('Enter a lump sum or a monthly SIP amount', 'MISSING_INPUT');
      const e = expenseRatioImpact(o.amount, o.gross, o.years, o.ratioA, o.ratioB, o.monthly ?? 0);
      return {
        result: `The higher expense ratio costs ${m(Math.abs(e.difference))} over ${yrs(o.years)}`,
        stats: {
          'Difference in final value': m(Math.abs(e.difference)),
          [`Value at ${o.ratioA}% expense ratio`]: m(e.a),
          [`Value at ${o.ratioB}% expense ratio`]: m(e.b),
          'Total invested': m(e.invested),
          'Value with no costs at all': m(e.noFee),
        },
        steps: [
          `Net return = gross return − expense ratio: ${o.gross}% − ${o.ratioA}% = ${(o.gross - o.ratioA).toFixed(2)}% and ${o.gross}% − ${o.ratioB}% = ${(o.gross - o.ratioB).toFixed(2)}%`,
          `Grow the same money at each net rate for ${yrs(o.years)}: ${m(e.a)} vs ${m(e.b)}`,
          `Difference: ${m(Math.abs(e.difference))} (${((Math.abs(e.difference) / Math.max(e.a, e.b)) * 100).toFixed(1)}% of the larger value)`,
        ],
        chart: { type: 'bar', labels: [`${o.ratioA}% ER`, `${o.ratioB}% ER`, 'No costs'], series: [{ name: 'Final value', values: [e.a, e.b, e.noFee] }], format: 'money' },
      };
    }
  ),

  'inflation-calculator': defineProcessor(
    z.object({ amount: n(0.01, 1e13, 'the amount'), rate: n(0, 100, 'the inflation rate'), years: n(1, 100, 'the number of years'), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const r = inflation(o.amount, o.rate, o.years);
      const labels = Array.from({ length: Math.ceil(o.years) + 1 }, (_, y) => (y ? `Y${y}` : 'Now'));
      return {
        result: `${m(o.amount)} today will cost ${m(r.futureCost)} in ${yrs(o.years)}`,
        stats: { 'Future cost': m(r.futureCost), 'Value of today\'s money then': m(r.purchasingPower), 'Purchasing power lost': pct(r.lossPct, 1), 'Prices rise by': `${(r.futureCost / o.amount).toFixed(2)}×` },
        steps: [`Future cost = amount × (1 + inflation)^years = ${m(o.amount)} × ${(1 + o.rate / 100).toFixed(4)}^${o.years} = ${m(r.futureCost)}`, `Purchasing power = ${m(o.amount)} ÷ ${((1 + o.rate / 100) ** o.years).toFixed(4)} = ${m(r.purchasingPower)}`],
        chart: { type: 'line', labels, series: [{ name: 'Cost of the same things', values: labels.map((_, y) => o.amount * (1 + o.rate / 100) ** Math.min(y, o.years)) }, { name: 'What your money buys', values: labels.map((_, y) => o.amount / (1 + o.rate / 100) ** Math.min(y, o.years)) }], format: 'money' },
      };
    }
  ),

  'stock-average-calculator': defineProcessor(
    z.object({ lots: optionalText(), price: optionalN(0, 1e9), target: optionalN(0, 1e9), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const lots = o.lots
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, k) => {
          const nums = line.split(/[\s,;@x×]+/).filter(Boolean).map((s) => Number(s.replace(/[₹$€£]/g, '')));
          if (nums.length !== 2 || nums.some((v) => !Number.isFinite(v) || v <= 0)) throw new ToolError(`Line ${k + 1}: write quantity and price, e.g. "10, 250"`, 'INVALID_LINE');
          return { qty: nums[0], price: nums[1] };
        });
      if (!lots.length) throw new ToolError('Enter each purchase on its own line: quantity, price', 'MISSING_INPUT');
      const a = stockAverage(lots);
      const value = o.price !== undefined ? a.qty * o.price : null;
      const buy = o.price !== undefined && o.target !== undefined ? sharesForTarget(a.qty, a.average, o.price, o.target) : null;
      return {
        result: `Average price: ${m(a.average)}`,
        stats: {
          'Average buy price': m(a.average),
          'Total shares': a.qty.toLocaleString('en-US'),
          'Total invested': m(a.cost),
          ...(value !== null ? { 'Current value': m(value), [value >= a.cost ? 'Profit' : 'Loss']: `${m(Math.abs(value - a.cost))} (${pct(((value - a.cost) / a.cost) * 100)})` } : {}),
          ...(o.target !== undefined && o.price !== undefined
            ? { [`To average ${m(o.target)}`]: buy === null ? 'Not possible at the current price' : `Buy ${Math.ceil(buy).toLocaleString('en-US')} more at ${m(o.price)} (${m(Math.ceil(buy) * o.price)})` }
            : {}),
        },
        steps: [`Total cost = Σ quantity × price = ${lots.map((l) => `${l.qty} × ${m(l.price)}`).join(' + ')} = ${m(a.cost)}`, `Average = ${m(a.cost)} ÷ ${a.qty} shares = ${m(a.average)}`],
        table: table(['Purchase', 'Quantity', 'Price', 'Cost'], lots.map((l, k) => [k + 1, l.qty.toLocaleString('en-US'), m(l.price), m(l.qty * l.price)])),
      };
    }
  ),

  'fd-calculator': defineProcessor(
    z.object({
      amount: n(1, 1e12, 'the deposit amount'),
      rate: n(0, 30, 'the interest rate'),
      years: n(0, 30, 'the years'),
      months: optionalN(0, 11),
      compounding: z.enum(['4', '12', '2', '1']).optional().default('4'),
      payout: z.enum(['cumulative', 'monthly', 'quarterly']).optional().default('cumulative'),
      currency: currencyField,
    }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const t = o.years + (o.months ?? 0) / 12;
      if (t <= 0) throw new ToolError('Enter a deposit period', 'MISSING_INPUT');
      if (o.payout !== 'cumulative') {
        const per = o.payout === 'monthly' ? 12 : 4;
        // Monthly payout FDs pay the quarterly-compounded rate discounted to a monthly figure
        const payout = o.payout === 'monthly' ? (o.amount * (o.rate / 100 / 12)) / (1 + o.rate / 100 / 12) : (o.amount * o.rate) / 100 / 4;
        const count = Math.round(t * per);
        return {
          result: `${o.payout === 'monthly' ? 'Monthly' : 'Quarterly'} interest: ${m(payout)}`,
          stats: { [`${o.payout === 'monthly' ? 'Monthly' : 'Quarterly'} interest`]: m(payout), 'Total interest': m(payout * count), 'Maturity amount (deposit back)': m(o.amount), Payments: count },
          steps: [
            o.payout === 'monthly' ? `Monthly payout = P × (r ÷ 12) ÷ (1 + r ÷ 12) = ${m(o.amount)} × ${(o.rate / 1200).toFixed(6)} ÷ ${(1 + o.rate / 1200).toFixed(6)} = ${m(payout)}` : `Quarterly payout = P × r ÷ 4 = ${m(o.amount)} × ${o.rate}% ÷ 4 = ${m(payout)}`,
            `${count} payments × ${m(payout)} = ${m(payout * count)}`,
          ],
          note: 'Banks pay the interest out instead of adding it to the deposit, so it does not compound. Exact payouts vary slightly by bank.',
          chart: { type: 'donut', items: [{ label: 'Deposit', value: o.amount }, { label: 'Interest paid out', value: payout * count }], format: 'money' },
        };
      }
      const c = Number(o.compounding) as Compounding;
      const fd = fixedDeposit(o.amount, o.rate, t, c);
      return {
        result: `Maturity amount: ${m(fd.value)}`,
        stats: { 'Maturity amount': m(fd.value), 'Interest earned': m(fd.interest), 'Deposit': m(o.amount), 'Effective annual yield': pct(fd.effectiveYield) },
        steps: [`A = P × (1 + r ÷ n)^(n × t) with n = ${c} (${{ 4: 'quarterly', 12: 'monthly', 2: 'half-yearly', 1: 'yearly' }[c]})`, `= ${m(o.amount)} × (1 + ${o.rate / 100} ÷ ${c})^(${c} × ${Number(t.toFixed(4))}) = ${m(fd.value)}`],
        ...(o.currency === 'INR' && fd.interest / t > 50000 ? { note: 'Banks deduct 10% TDS when FD interest at one bank goes over ₹50,000 in a financial year (₹1,00,000 for senior citizens) - submit Form 15G/15H if your total income is below the taxable limit.' } : {}),
        chart: growthChart(fd.rows, 'Interest'),
        table: growthTable(fd.rows, m, 'Interest'),
      };
    }
  ),

  'rd-calculator': defineProcessor(
    z.object({ monthly: n(1, 1e9, 'the monthly deposit'), rate: n(0, 30, 'the interest rate'), years: n(0, 20, 'the years'), months: optionalN(0, 11), currency: currencyField }),
    (o) => {
      const m = (v: number) => formatMoney(v, o.currency as Currency);
      const count = Math.round(o.years * 12 + (o.months ?? 0));
      if (count < 1) throw new ToolError('Enter a period of at least one month', 'MISSING_INPUT');
      const rd = recurringDeposit(o.monthly, o.rate, count);
      const rows = Array.from({ length: Math.ceil(count / 12) }, (_, y) => {
        const upto = Math.min((y + 1) * 12, count);
        // Value of the instalments so far, if the account closed then
        return { year: y + 1, invested: o.monthly * upto, value: recurringDeposit(o.monthly, o.rate, upto).value };
      });
      return {
        result: `Maturity amount: ${m(rd.value)}`,
        stats: { 'Maturity amount': m(rd.value), 'Total deposited': m(rd.invested), 'Interest earned': m(rd.interest), Instalments: count },
        steps: [
          'Each instalment earns interest compounded quarterly for the time it stays in the account',
          `Maturity = Σ P × (1 + r ÷ 4)^(4 × t_k) over ${count} instalments, t_k = months left ÷ 12`,
          `= ${m(rd.value)}; interest = ${m(rd.value)} − ${m(rd.invested)} = ${m(rd.interest)}`,
        ],
        chart: growthChart(rows, 'Interest'),
        table: growthTable(rows, m, 'Interest'),
      };
    }
  ),

  'ppf-calculator': defineProcessor(
    z.object({ yearly: n(500, 150000, 'the yearly deposit'), rate: n(0, 20, 'the interest rate'), years: z.enum(['15', '20', '25', '30', '35', '40', '45', '50']).optional().default('15') }),
    (o) => {
      const p = ppf(o.yearly, o.rate, Number(o.years));
      return {
        result: `Maturity value: ${inr0(p.value)}`,
        stats: { 'Maturity value': inr0(p.value), 'Total deposited': inr0(p.invested), 'Interest earned (tax-free)': inr0(p.interest), Term: `${o.years} years` },
        steps: [
          `Deposit ${inr0(o.yearly)} before 5 April each year so it earns interest for the whole year`,
          `Each year: balance = (last balance + deposit) × (1 + ${o.rate}%)`,
          `After ${o.years} years: ${inr0(p.value)} - of which ${inr0(p.interest)} is interest`,
        ],
        chart: growthChart(p.rows, 'Interest'),
        table: table(['Year', 'Deposited so far', 'Interest this year', 'Balance'], p.rows.map((r) => [r.year, inr0(r.invested), inr0(r.earned ?? 0), inr0(r.value)])),
      };
    }
  ),

  'ssy-calculator': defineProcessor(
    z.object({ yearly: n(250, 150000, 'the yearly deposit'), rate: n(0, 20, 'the interest rate'), age: n(0, 10, "your daughter's age"), startYear: n(2015, 2100, 'the year the account opens') }),
    (o) => {
      const s = ssy(o.yearly, o.rate);
      return {
        result: `Maturity value in ${o.startYear + 21}: ${inr0(s.value)}`,
        stats: {
          'Maturity value': inr0(s.value),
          'Total deposited': inr0(s.invested),
          'Interest earned (tax-free)': inr0(s.interest),
          'Matures in': `${o.startYear + 21} (age ${o.age + 21})`,
          'Last deposit year': `${o.startYear + 14}`,
        },
        steps: [
          `Deposits of ${inr0(o.yearly)} a year for the first 15 years (${o.startYear}-${o.startYear + 14})`,
          `Interest at ${o.rate}% compounds every year for the full 21 years, including the 6 years without deposits`,
          `Maturity after 21 years: ${inr0(s.value)}`,
        ],
        chart: growthChart(s.rows, 'Interest'),
        table: table(['Year', 'Age', 'Deposited so far', 'Interest this year', 'Balance'], s.rows.map((r) => [o.startYear + r.year - 1, o.age + r.year - 1, inr0(r.invested), inr0(r.earned ?? 0), inr0(r.value)])),
      };
    }
  ),

  'epf-calculator': defineProcessor(
    z.object({
      basic: n(1, 1e8, 'your monthly basic pay + DA'),
      age: n(18, 57, 'your age'),
      retireAge: n(19, 60, 'the retirement age'),
      growth: n(0, 30, 'the yearly salary increase'),
      rate: n(0, 20, 'the EPF interest rate'),
      balance: optionalN(0, 1e10),
      employeePct: optionalN(12, 100),
    }),
    (o) => {
      if (o.retireAge <= o.age) throw new ToolError('The retirement age must be after your current age', 'INVALID_INPUT');
      const e = epf({ basic: o.basic, age: o.age, retireAge: o.retireAge, salaryGrowthPct: o.growth, annualPct: o.rate, currentBalance: o.balance, employeePct: o.employeePct });
      const eps = Math.min(o.basic, 15000) * 0.0833;
      return {
        result: `EPF at retirement: ${inr0(e.value)}`,
        stats: { 'EPF at retirement': inr0(e.value), 'Your contributions': inr0(e.employeeTotal), "Employer's contributions": inr0(e.employerTotal), 'Interest earned': inr0(e.interestTotal), ...(o.balance ? { 'Current balance': inr0(o.balance) } : {}) },
        steps: [
          `You: ${o.employeePct ?? 12}% of ${inr0(o.basic)} = ${inr0((o.basic * (o.employeePct ?? 12)) / 100)} a month`,
          `Employer: 12% = ${inr0(o.basic * 0.12)}, of which ${inr0(eps)} goes to the pension scheme (EPS, 8.33% of wages up to ₹15,000), so ${inr0(o.basic * 0.12 - eps)} goes to EPF`,
          `Interest at ${o.rate}% a year is worked out monthly on the balance and added at the end of each year; salary rises ${o.growth}% a year`,
        ],
        chart: { type: 'bar', labels: e.rows.map((r) => String(r.age)), series: [{ name: 'Contributions', values: e.rows.map((r, k) => (o.balance ?? 0) + e.rows.slice(0, k + 1).reduce((s, x) => s + x.employee + x.employer, 0)) }, { name: 'Interest', values: e.rows.map((r, k) => e.rows.slice(0, k + 1).reduce((s, x) => s + x.interest, 0)) }], stacked: true, format: 'money', xTitle: 'Age' },
        table: table(['Age', 'You paid', 'Employer paid', 'Interest', 'Balance'], e.rows.map((r) => [r.age, inr0(r.employee), inr0(r.employer), inr0(r.interest), inr0(r.balance)])),
        note: 'The EPS pension your employer pays into is separate and is not part of this balance.',
      };
    }
  ),

  'nps-calculator': defineProcessor(
    z.object({
      monthly: n(1, 1e8, 'the monthly contribution'),
      age: n(18, 69, 'your age'),
      retireAge: n(40, 75, 'the retirement age'),
      rate: n(0, 20, 'the expected return'),
      growth: optionalN(0, 30),
      annuityPct: n(40, 100, 'the annuity share'),
      annuityRate: n(0, 15, 'the annuity rate'),
    }),
    (o) => {
      if (o.retireAge <= o.age) throw new ToolError('The retirement age must be after your current age', 'INVALID_INPUT');
      const r = nps({ monthly: o.monthly, age: o.age, retireAge: o.retireAge, annualPct: o.rate, contributionGrowthPct: o.growth, annuityPct: o.annuityPct, annuityRatePct: o.annuityRate });
      return {
        result: `Estimated pension: ${inr0(r.monthlyPension)} a month`,
        stats: {
          'Monthly pension': inr0(r.monthlyPension),
          'Total corpus at retirement': inr0(r.value),
          'Lump sum you can withdraw': inr0(r.lumpSum),
          'Used to buy the annuity': inr0(r.annuityCorpus),
          'Total contributed': inr0(r.invested),
        },
        steps: [
          `${r.years} years of contributions starting at ${inr0(o.monthly)} a month${o.growth ? `, rising ${o.growth}% a year` : ''}, growing at ${o.rate}% a year`,
          `Corpus at ${o.retireAge}: ${inr0(r.value)}`,
          `${o.annuityPct}% buys an annuity: ${inr0(r.annuityCorpus)} × ${o.annuityRate}% ÷ 12 = ${inr0(r.monthlyPension)} a month; the other ${100 - o.annuityPct}% (${inr0(r.lumpSum)}) can be withdrawn`,
        ],
        chart: { type: 'donut', items: [{ label: 'Lump sum', value: r.lumpSum }, { label: 'Annuity (pension)', value: r.annuityCorpus }], format: 'money', center: { label: 'Corpus', value: compactMoney(r.value, 'INR') } },
        table: growthTable(r.rows.map((x) => ({ ...x, year: o.age + x.year })), inr0),
      };
    }
  ),

  'nsc-calculator': defineProcessor(
    z.object({ amount: n(1000, 1e10, 'the investment'), rate: n(0, 20, 'the interest rate') }),
    (o) => {
      const c = compoundYearly(o.amount, o.rate, 5);
      return {
        result: `Maturity value after 5 years: ${inr(c.value)}`,
        stats: { 'Maturity value': inr(c.value), Interest: inr(c.interest), Invested: inr(o.amount), 'Grows by': `${(c.value / o.amount).toFixed(4)}×` },
        steps: [`Interest compounds yearly and is paid at maturity: A = P × (1 + ${o.rate}%)^5`, `= ${inr(o.amount)} × ${((1 + o.rate / 100) ** 5).toFixed(5)} = ${inr(c.value)}`, 'The interest of years 1-4 counts as reinvested, so it can be claimed under Section 80C in those years'],
        chart: growthChart(c.rows, 'Interest'),
        table: table(['Year', 'Interest that year (80C reinvested)', 'Value'], c.rows.map((r) => [r.year, inr(r.earned ?? 0), inr(r.value)])),
      };
    }
  ),

  'kvp-calculator': defineProcessor(
    z.object({ amount: n(1000, 1e10, 'the investment'), rate: n(1, 20, 'the interest rate') }),
    (o) => {
      const mos = kvpMonthsToDouble(o.rate);
      return {
        result: `${inr0(o.amount)} doubles to ${inr0(o.amount * 2)} in ${months(mos)}`,
        stats: { 'Maturity value': inr0(o.amount * 2), 'Matures in': months(mos), Interest: inr0(o.amount), 'Effective yearly return': pct(o.rate) },
        steps: [`KVP doubles the deposit. At ${o.rate}% compounded yearly, doubling takes ln 2 ÷ ln(1 + ${o.rate / 100}) = ${(Math.log(2) / Math.log(1 + o.rate / 100)).toFixed(3)} years`, `= ${mos} months (${months(mos)})`],
        chart: { type: 'donut', items: [{ label: 'Invested', value: o.amount }, { label: 'Interest', value: o.amount }], format: 'money' },
      };
    }
  ),

  'scss-calculator': defineProcessor(
    z.object({ amount: n(1000, 3000000, 'the investment'), rate: n(0, 20, 'the interest rate'), years: z.enum(['5', '8']).optional().default('5') }),
    (o) => {
      if (o.amount % 1000) throw new ToolError('SCSS deposits are in multiples of ₹1,000', 'INVALID_INPUT');
      const r = regularIncome(o.amount, o.rate, Number(o.years), 4);
      return {
        result: `Quarterly interest: ${inr(r.payout)}`,
        stats: { 'Quarterly interest': inr(r.payout), 'Yearly interest': inr(r.yearly), [`Total over ${o.years} years`]: inr(r.total), 'Deposit returned at maturity': inr0(o.amount) },
        steps: [`Quarterly interest = ${inr0(o.amount)} × ${o.rate}% ÷ 4 = ${inr(r.payout)}`, `Paid on 1 April, 1 July, 1 October and 1 January - ${r.payments} payments over ${o.years} years`],
        ...(r.yearly > 100000 ? { note: 'Interest above ₹1,00,000 a year attracts TDS for senior citizens unless you submit Form 15H; it is taxable as income.' } : {}),
        chart: { type: 'donut', items: [{ label: 'Deposit', value: o.amount }, { label: 'Total interest', value: r.total }], format: 'money' },
      };
    }
  ),

  'pomis-calculator': defineProcessor(
    z.object({ amount: n(1000, 1500000, 'the investment'), rate: n(0, 20, 'the interest rate'), account: z.enum(['single', 'joint']).optional().default('single') }),
    (o) => {
      const limit = o.account === 'single' ? 900000 : 1500000;
      if (o.amount > limit) throw new ToolError(`A ${o.account} POMIS account can hold at most ${inr0(limit)}`, 'LIMIT');
      const r = regularIncome(o.amount, o.rate, 5, 12);
      return {
        result: `Monthly income: ${inr(r.payout)}`,
        stats: { 'Monthly income': inr(r.payout), 'Yearly income': inr(r.yearly), 'Total over 5 years': inr(r.total), 'Deposit returned after 5 years': inr0(o.amount) },
        steps: [`Monthly interest = ${inr0(o.amount)} × ${o.rate}% ÷ 12 = ${inr(r.payout)}`, `60 monthly payments = ${inr(r.total)}; the deposit is returned at the end`],
        chart: { type: 'donut', items: [{ label: 'Deposit', value: o.amount }, { label: 'Total interest', value: r.total }], format: 'money' },
      };
    }
  ),

  'apy-calculator': defineProcessor(
    z.object({ age: n(18, 40, 'your age'), pension: z.enum(['1000', '2000', '3000', '4000', '5000']).optional().default('5000') }),
    (o) => {
      const age = Math.floor(o.age);
      const r = apy(age, Number(o.pension) as 1000 | 2000 | 3000 | 4000 | 5000);
      if (!r) throw new ToolError('Atal Pension Yojana is open to ages 18 to 40', 'INVALID_INPUT');
      return {
        result: `Pay ${inr0(r.monthly)} a month for a ${inr0(Number(o.pension))} monthly pension`,
        stats: { 'Monthly contribution': inr0(r.monthly), 'Pension from age 60': `${inr0(Number(o.pension))} a month`, 'Years of contributions': `${r.years} years`, 'Total you pay': inr0(r.totalPaid), 'Returned to nominee': inr0(r.corpus) },
        steps: [`From the official PFRDA chart: joining at ${age} for a ${inr0(Number(o.pension))} pension costs ${inr0(r.monthly)} a month`, `You pay until age 60: ${r.years} years × 12 × ${inr0(r.monthly)} = ${inr0(r.totalPaid)}`, `The pension is guaranteed by the government; after you and your spouse, ${inr0(r.corpus)} is returned to your nominee`],
        table: table(['Pension', 'Monthly contribution at your age', 'Returned to nominee'], [1000, 2000, 3000, 4000, 5000].map((p) => [`${inr0(p)}`, inr0(apy(age, p as 1000)!.monthly), inr0(apy(age, p as 1000)!.corpus)])),
      };
    }
  ),
};
