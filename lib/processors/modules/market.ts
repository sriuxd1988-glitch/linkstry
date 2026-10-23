import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import { CURRENCY_CODES, compactMoney, formatMoney, type Currency } from '@/lib/money';
import { cagr, sip } from '@/lib/invest-math';
import {
  BTC_UNITS,
  GST_PCT,
  SEBI_FEE_PCT,
  STAMP_DUTY,
  TRADING_CHARGES,
  VDA_TAX_PCT,
  VDA_TDS_PCT,
  breakEven,
  convertBtc,
  cryptoProfit,
  dcaFromPrices,
  dcf,
  grahamValue,
  gstInvoice,
  marketplaceFees,
  miningProfit,
  optionPnl,
  optionSummary,
  portfolioReturn,
  positionSize,
  rentVsBuy,
  rentalYield,
  riskReward,
  rupeesInWords,
  sellingPrice,
  shippingCost,
  stampDuty,
  tieredCommission,
  tradeCharges,
  type BtcUnit,
  type Buyer,
  type Segment,
} from '@/lib/market-math';

/**
 * Stock market, real estate, e-commerce and crypto calculators (Batch C4). Browser-side.
 * Trading charges, stamp duty, marketplace TCS and GST invoices follow Indian rules and use rupees.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min.toLocaleString('en-IN')}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max.toLocaleString('en-IN')}`)
  );
const opt = (min = 0, max = 1e13) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const pct = (v: number, d = 2) => `${Number(v.toFixed(d)).toLocaleString('en-US')}%`;
const num = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const inr = (v: number, d = 2) => formatMoney(v, 'INR', d);
const mo = (c: Currency, d = 2) => (v: number) => formatMoney(v, c, d);
const signed = (f: (v: number) => string) => (v: number) => (v < 0 ? `−${f(-v)}` : f(v));

/** Parse "name, a, b, ..." lines: the last `count` values are numbers */
function parseLines(text: string, count: number, format: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line, k) => {
    const parts = line.split(',').map((s) => s.trim());
    const nums = parts.slice(-count).map((s) => Number(s.replace(/[%₹$€£\s]/g, '')));
    if (parts.length < count + 1 || nums.some((v) => !Number.isFinite(v) || v < 0)) throw new ToolError(`Line ${k + 1}: write "${format}"`, 'INVALID_LINE');
    return { name: parts.slice(0, -count).join(',') || `Item ${k + 1}`, nums };
  });
}

/** Spot prices around the strike for a payoff chart */
function payoffRange(strike: number, premium: number, spot: number) {
  const span = Math.max(strike * 0.03, premium * 4, Math.abs(spot - strike) * 1.25);
  const step = (2 * span) / 12;
  return Array.from({ length: 13 }, (_, i) => Math.max(0, strike - span + step * i));
}

export const processors: ProcessorMap = {
  // ---------- Stock market ----------
  'brokerage-calculator': defineProcessor(
    z.object({
      segment: z.enum(['delivery', 'intraday', 'futures', 'options']).optional().default('delivery'),
      buy: n(0, 1e9, 'the buy price'),
      sell: n(0, 1e9, 'the sell price'),
      qty: n(1, 1e9, 'the quantity'),
      brokeragePct: opt(0, 5),
      brokerageCap: opt(0, 1e6),
      freeDelivery: bool(true),
      dpCharge: opt(0, 1000),
    }),
    (o) => {
      const c = tradeCharges({ segment: o.segment as Segment, buy: o.buy, sell: o.sell, qty: o.qty, brokeragePct: o.brokeragePct ?? 0.03, brokerageCap: o.brokerageCap ?? 20, freeDelivery: o.freeDelivery, dpCharge: o.dpCharge ?? 15.34 });
      const r = TRADING_CHARGES[o.segment as Segment];
      const s = signed(inr);
      return {
        result: `Net ${c.net >= 0 ? 'profit' : 'loss'} ${s(c.net)} after ${inr(c.total)} of charges`,
        stats: { [`Net ${c.net >= 0 ? 'profit' : 'loss'}`]: s(c.net), 'Total charges': inr(c.total), 'Gross profit': s(c.gross), 'Points to break even': num(c.breakEvenMove), Turnover: inr(c.turnover, 0) },
        steps: [
          `Turnover = (buy ${inr(o.buy)} + sell ${inr(o.sell)}) × ${num(o.qty, 0)} = ${inr(c.turnover)}`,
          `STT: ${r.sttBuy ? `${r.sttBuy}% on buy and ` : ''}${r.sttSell}% on sell = ${inr(c.stt)}`,
          `Exchange charges ${r.exchange}% and SEBI fee ${SEBI_FEE_PCT}% of turnover = ${inr(c.exchange + c.sebi)}`,
          `GST ${GST_PCT}% on brokerage + exchange + SEBI = ${inr(c.gst)}`,
          `Net = gross ${s(c.gross)} − charges ${inr(c.total)} = ${s(c.net)}`,
        ],
        table: table(
          ['Charge', 'Amount'],
          [
            ['Brokerage', inr(c.brokerage)],
            ['STT / CTT', inr(c.stt)],
            ['Exchange transaction charges', inr(c.exchange)],
            ['SEBI turnover fee', inr(c.sebi)],
            ['Stamp duty', inr(c.stamp)],
            ['GST', inr(c.gst)],
            ...(c.dp ? [['DP charges', inr(c.dp)]] : []),
            ['Total', inr(c.total)],
          ]
        ),
        chart: { type: 'donut', items: [{ label: 'Brokerage', value: c.brokerage }, { label: 'STT', value: c.stt }, { label: 'Exchange & SEBI', value: c.exchange + c.sebi }, { label: 'Stamp duty', value: c.stamp }, { label: 'GST', value: c.gst }, { label: 'DP charges', value: c.dp }].filter((i) => i.value > 0), format: 'money' },
        note: 'NSE rates from October 2024. BSE charges differ slightly, and your broker\'s brokerage and DP fee may differ - check its pricing page.',
      };
    }
  ),

  'dividend-yield-calculator': defineProcessor(
    z.object({ price: n(0.01, 1e9, 'the share price'), dividend: n(0, 1e9, 'the dividend per share'), frequency: z.enum(['1', '2', '4', '12']).optional().default('1'), shares: opt(0), eps: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const yearly = o.dividend * Number(o.frequency);
      const yieldPct = (yearly * 100) / o.price;
      const income = yearly * (o.shares ?? 0);
      return {
        result: `Dividend yield ${pct(yieldPct)}`,
        stats: { 'Dividend yield': pct(yieldPct), 'Dividend per share (yearly)': m(yearly), ...(o.shares ? { 'Your yearly dividend income': m(income), 'Investment value': m(o.price * o.shares) } : {}), ...(o.eps ? { 'Payout ratio': pct((yearly * 100) / o.eps, 1) } : {}) },
        steps: [`Yearly dividend = ${m(o.dividend)} × ${o.frequency} payment${o.frequency === '1' ? '' : 's'} = ${m(yearly)}`, `Yield = ${m(yearly)} ÷ ${m(o.price)} × 100 = ${pct(yieldPct)}`, ...(o.eps ? [`Payout ratio = dividend ÷ EPS = ${m(yearly)} ÷ ${m(o.eps)} = ${pct((yearly * 100) / o.eps, 1)}`] : [])],
        chart: { type: 'scale', value: Math.min(yieldPct, 10), min: 0, max: 10, valueLabel: pct(yieldPct), bands: [{ label: 'Low', from: 0, to: 2, tone: 'info' }, { label: 'Moderate', from: 2, to: 5, tone: 'good' }, { label: 'High - check it lasts', from: 5, to: 10, tone: 'warn' }] },
        note: 'In India dividends are taxed at your slab rate, and companies deduct 10% TDS above ₹10,000 a year.',
      };
    }
  ),

  'futures-margin-calculator': defineProcessor(
    z.object({ price: n(0.01, 1e9, 'the futures price'), lotSize: n(1, 1e7, 'the lot size'), lots: n(1, 1e5, 'the number of lots'), spanPct: n(1, 100, 'the SPAN margin'), exposurePct: opt(0, 50), capital: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const value = o.price * o.lotSize * o.lots;
      const span = (value * o.spanPct) / 100;
      const exposure = (value * (o.exposurePct ?? 0)) / 100;
      const margin = span + exposure;
      const leverage = value / margin;
      const move1 = (value / 100);
      return {
        result: `Margin needed ${m(margin)}`,
        stats: { 'Total margin needed': m(margin), 'Contract value': m(value), 'SPAN margin': m(span), 'Exposure margin': m(exposure), Leverage: `${num(leverage, 1)}×`, 'Profit or loss on a 1% move': m(move1), ...(o.capital ? { 'Lots you can afford': num(Math.floor(o.capital / (margin / o.lots)), 0) } : {}) },
        steps: [`Contract value = ${num(o.price)} × ${num(o.lotSize, 0)} × ${o.lots} lot${o.lots === 1 ? '' : 's'} = ${m(value)}`, `SPAN = ${o.spanPct}% = ${m(span)}; exposure = ${o.exposurePct ?? 0}% = ${m(exposure)}`, `A 1% price move changes your P&L by ${m(move1)} - ${pct((move1 * 100) / margin, 1)} of your margin`],
        chart: { type: 'donut', items: [{ label: 'SPAN margin', value: span }, { label: 'Exposure margin', value: exposure }], format: 'money' },
        note: 'Exchanges set SPAN margins daily for each contract (often 9-15% for index futures and 15-40% for stock futures). Use your broker\'s margin calculator for the exact figure.',
      };
    }
  ),

  'intrinsic-value-calculator': defineProcessor(
    z.object({
      method: z.enum(['dcf', 'graham']).optional().default('dcf'),
      fcf: opt(-1e13),
      growth1: opt(-50, 100),
      growth2: opt(-50, 100),
      terminal: opt(-5, 10),
      discount: opt(1, 40),
      netDebt: opt(-1e13),
      shares: opt(0.000001),
      eps: opt(-1e9, 1e9),
      growth: opt(-20, 50),
      bondYield: opt(0.1, 30),
      price: opt(0),
      currency: currencyField,
    }),
    (o) => {
      const m = mo(o.currency as Currency);
      const safety = (value: number) => (o.price ? { 'Current price': m(o.price), 'Margin of safety': pct(((value - o.price) * 100) / value, 1) } : {});
      if (o.method === 'graham') {
        if (!o.eps || o.eps <= 0) throw new ToolError('The Graham formula needs positive earnings per share', 'INVALID_INPUT');
        const g = o.growth ?? 8;
        const y = o.bondYield ?? 7.5;
        const v = grahamValue(o.eps, g, y);
        return {
          result: `Graham intrinsic value ${m(v)} per share`,
          stats: { 'Intrinsic value per share': m(v), ...safety(v), 'Implied P/E': num(v / o.eps, 1) },
          steps: [`V = EPS × (8.5 + 2g) × 4.4 ÷ Y`, `= ${m(o.eps)} × (8.5 + 2 × ${g}) × 4.4 ÷ ${y} = ${m(v)}`],
          note: '8.5 is the P/E Graham thought fair for a company with no growth; 4.4 was the AAA bond yield in 1962, so dividing by today\'s yield (Y) adjusts for interest rates.',
        };
      }
      if (!o.shares) throw new ToolError('Enter the number of shares', 'MISSING_INPUT');
      if (o.fcf == null) throw new ToolError('Enter the free cash flow', 'MISSING_INPUT');
      const d = o.discount ?? 12;
      const t = o.terminal ?? 4;
      if (t >= d) throw new ToolError('The terminal growth rate must be lower than the discount rate', 'INVALID_INPUT');
      const big = (v: number) => compactMoney(v, o.currency as Currency);
      const r = dcf({ fcf: o.fcf, growth1: o.growth1 ?? 12, growth2: o.growth2 ?? 8, terminal: t, discount: d, netDebt: o.netDebt ?? 0, shares: o.shares });
      return {
        result: `Intrinsic value ${m(r.perShare)} per share`,
        stats: { 'Intrinsic value per share': m(r.perShare), ...safety(r.perShare), 'Equity value': big(r.equity), 'Value of next 10 years\' cash flow': big(r.pvSum), 'Value of later years (terminal)': big(r.terminalPv) },
        steps: [
          `Grow free cash flow ${o.growth1 ?? 12}% a year for 5 years, then ${o.growth2 ?? 8}% for 5 more`,
          `Discount each year at ${d}%: total ${big(r.pvSum)}`,
          `Terminal value = FCF₁₀ × (1 + ${t}%) ÷ (${d}% − ${t}%) = ${big(r.terminalValue)}, worth ${big(r.terminalPv)} today`,
          `Equity = ${big(r.enterprise)} − net debt ${big(o.netDebt ?? 0)} = ${big(r.equity)}; ÷ ${num(o.shares, 0)} shares = ${m(r.perShare)}`,
        ],
        table: table(['Year', 'Free cash flow', 'Value today'], r.rows.map((row) => [row.year, big(row.fcf), big(row.pv)])),
        chart: { type: 'donut', items: [{ label: 'Next 10 years', value: Math.max(0, r.pvSum) }, { label: 'Terminal value', value: Math.max(0, r.terminalPv) }], format: 'money' },
        note: 'DCF is very sensitive to the growth and discount rates - try a few and treat the answer as a range, not a target price.',
      };
    }
  ),

  'options-profit-calculator': defineProcessor(
    z.object({ type: z.enum(['call', 'put']).optional().default('call'), side: z.enum(['buy', 'sell']).optional().default('buy'), strike: n(0.01, 1e9, 'the strike price'), premium: n(0, 1e9, 'the premium'), lotSize: n(1, 1e7, 'the lot size'), lots: n(1, 1e5, 'the number of lots'), spot: n(0, 1e9, 'the price at expiry'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const s = signed(m);
      const pos = { type: o.type, side: o.side, strike: o.strike, premium: o.premium, qty: o.lotSize * o.lots } as const;
      const pnl = optionPnl(pos, o.spot);
      const sum = optionSummary(pos);
      const prices = payoffRange(o.strike, o.premium, o.spot);
      const lim = (v: number) => (Number.isFinite(v) ? m(v) : 'Unlimited');
      return {
        result: `${pnl >= 0 ? 'Profit' : 'Loss'} of ${m(Math.abs(pnl))} at ${num(o.spot)}`,
        stats: { [`${pnl >= 0 ? 'Profit' : 'Loss'} at expiry`]: s(pnl), 'Break-even price': num(sum.breakEven), 'Maximum profit': lim(sum.maxProfit), 'Maximum loss': lim(sum.maxLoss), [o.side === 'buy' ? 'Premium paid' : 'Premium received']: m(sum.premiumTotal) },
        steps: [
          `Quantity = ${num(o.lotSize, 0)} × ${o.lots} = ${num(pos.qty, 0)}`,
          `Value at expiry per share = ${o.type === 'call' ? `max(0, ${num(o.spot)} − ${num(o.strike)})` : `max(0, ${num(o.strike)} − ${num(o.spot)})`} = ${num(o.type === 'call' ? Math.max(0, o.spot - o.strike) : Math.max(0, o.strike - o.spot))}`,
          `${o.side === 'buy' ? 'Buyer' : 'Seller'} P&L = ${o.side === 'buy' ? '(value − premium)' : '(premium − value)'} × quantity = ${s(pnl)}`,
          `Break-even = strike ${o.type === 'call' ? '+' : '−'} premium = ${num(sum.breakEven)}`,
        ],
        table: table(['Price at expiry', 'Profit / loss'], prices.map((p) => [num(p), s(optionPnl(pos, p))])),
        chart: { type: 'line', labels: prices.map((p) => num(p, 0)), series: [{ name: 'Profit / loss at expiry', values: prices.map((p) => optionPnl(pos, p)) }], format: 'money', xTitle: 'Price at expiry' },
        note: 'Payoff at expiry only - before expiry the premium also depends on time left and volatility. Charges and taxes are not included.',
      };
    }
  ),

  'pe-ratio-calculator': defineProcessor(
    z.object({ price: n(0.01, 1e9, 'the share price'), eps: n(-1e9, 1e9, 'the earnings per share'), growth: opt(-100, 500), targetPe: opt(0, 1000), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.eps <= 0) throw new ToolError('P/E is not meaningful when earnings are zero or negative', 'NEGATIVE_EPS');
      const pe = o.price / o.eps;
      const peg = o.growth ? pe / o.growth : undefined;
      return {
        result: `P/E ratio ${num(pe)}`,
        stats: { 'P/E ratio': num(pe), 'Earnings yield': pct(100 / pe), ...(peg !== undefined ? { 'PEG ratio': num(peg) } : {}), ...(o.targetPe ? { [`Price at a P/E of ${o.targetPe}`]: m(o.eps * o.targetPe) } : {}) },
        steps: [`P/E = price ÷ EPS = ${m(o.price)} ÷ ${m(o.eps)} = ${num(pe)}`, `Earnings yield = EPS ÷ price = ${pct(100 / pe)}`, ...(peg !== undefined ? [`PEG = P/E ÷ growth = ${num(pe)} ÷ ${o.growth} = ${num(peg)}`] : []), ...(o.targetPe ? [`Fair price at P/E ${o.targetPe} = ${m(o.eps)} × ${o.targetPe} = ${m(o.eps * o.targetPe)}`] : [])],
        chart: { type: 'scale', value: Math.min(pe, 60), min: 0, max: 60, valueLabel: num(pe, 1), bands: [{ label: 'Low', from: 0, to: 15, tone: 'good' }, { label: 'Average', from: 15, to: 30, tone: 'info' }, { label: 'Expensive', from: 30, to: 60, tone: 'warn' }] },
        note: 'Compare P/E with the company\'s own history and with others in the same industry - "normal" varies a lot by sector.',
      };
    }
  ),

  'portfolio-return-calculator': defineProcessor(
    z.object({ holdings: optionalText(), years: opt(0, 100), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const s = signed(m);
      const lines = parseLines(o.holdings, 2, 'name, amount invested, current value');
      if (!lines.length) throw new ToolError('Enter each holding on its own line', 'MISSING_INPUT');
      const p = portfolioReturn(lines.map((l) => ({ name: l.name, invested: l.nums[0], current: l.nums[1] })));
      if (!p.invested) throw new ToolError('Enter the amount invested', 'MISSING_INPUT');
      const annual = o.years ? cagr(p.invested, p.current, o.years) : undefined;
      return {
        result: `Portfolio return ${pct(p.returnPct)}`,
        stats: { 'Total return': pct(p.returnPct), [p.gain >= 0 ? 'Total gain' : 'Total loss']: s(p.gain), 'Current value': m(p.current), Invested: m(p.invested), ...(annual !== undefined ? { 'Annualised return (CAGR)': pct(annual) } : {}) },
        steps: [`Return = (current ${m(p.current)} − invested ${m(p.invested)}) ÷ invested = ${pct(p.returnPct)}`, ...(annual !== undefined ? [`CAGR over ${o.years} years = (${m(p.current)} ÷ ${m(p.invested)})^(1/${o.years}) − 1 = ${pct(annual)}`] : [])],
        table: table(['Holding', 'Invested', 'Current', 'Gain', 'Return', 'Weight'], p.rows.map((r) => [r.name, m(r.invested), m(r.current), s(r.gain), pct(r.returnPct, 1), pct(r.weight, 1)])),
        chart: { type: 'donut', items: p.rows.map((r) => ({ label: r.name, value: r.current })), format: 'money' },
        note: 'For investments made at different dates, the XIRR calculator gives a more accurate yearly return.',
      };
    }
  ),

  'position-size-calculator': defineProcessor(
    z.object({ account: n(1, 1e12, 'your account size'), riskPct: n(0.01, 100, 'the risk per trade'), entry: n(0.0001, 1e9, 'the entry price'), stop: n(0, 1e9, 'the stop-loss price'), target: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.entry === o.stop) throw new ToolError('The stop-loss must be different from the entry price', 'INVALID_INPUT');
      const p = positionSize(o);
      if (!p.shares) throw new ToolError(`Your risk amount (${m(p.riskAmount)}) is smaller than the loss on one share (${m(p.perShare)})`, 'TOO_SMALL');
      const rr = o.target ? riskReward({ entry: o.entry, stop: o.stop, target: o.target }) : undefined;
      return {
        result: `Buy ${num(p.shares, 0)} shares`,
        stats: { 'Position size': `${num(p.shares, 0)} shares`, 'Position value': m(p.positionValue), 'Amount at risk': m(p.actualRisk), 'Risk per share': m(p.perShare), 'Share of account': pct(p.shareOfAccount, 1), ...(rr ? { 'Risk : reward': `1 : ${num(rr.ratio)}`, 'Profit at target': m(rr.reward * p.shares) } : {}) },
        steps: [`Risk amount = ${m(o.account)} × ${o.riskPct}% = ${m(p.riskAmount)}`, `Risk per share = |${num(o.entry)} − ${num(o.stop)}| = ${m(p.perShare)}`, `Shares = ${m(p.riskAmount)} ÷ ${m(p.perShare)} = ${num(p.shares, 0)} (rounded down)`],
        chart: { type: 'donut', items: [{ label: 'This position', value: Math.min(p.positionValue, o.account) }, { label: 'Rest of account', value: Math.max(0, o.account - p.positionValue) }], format: 'money' },
        ...(p.positionValue > o.account ? { note: 'The position is larger than your account - you would need margin or leverage. Consider a wider stop or a smaller risk %.' } : { note: 'Many traders risk 1-2% of their account per trade, so a losing streak cannot wipe them out.' }),
      };
    }
  ),

  'risk-reward-calculator': defineProcessor(
    z.object({ entry: n(0.0001, 1e9, 'the entry price'), stop: n(0, 1e9, 'the stop-loss'), target: n(0, 1e9, 'the target'), qty: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const r = riskReward(o);
      if (!r.valid || !r.risk || !r.reward) throw new ToolError('Put the stop-loss on the other side of the entry from the target', 'INVALID_INPUT');
      return {
        result: `Risk : reward = 1 : ${num(r.ratio)}`,
        stats: { 'Risk : reward': `1 : ${num(r.ratio)}`, Direction: r.long ? 'Long (buy)' : 'Short (sell)', 'Win rate needed to break even': pct(r.breakEvenWinRate, 1), 'Risk per share': m(r.risk), 'Reward per share': m(r.reward), ...(o.qty ? { 'Total risk': m(r.qtyRisk), 'Total reward': m(r.qtyReward) } : {}) },
        steps: [`Risk = |entry − stop| = ${m(r.risk)}`, `Reward = |target − entry| = ${m(r.reward)}`, `Ratio = ${m(r.reward)} ÷ ${m(r.risk)} = ${num(r.ratio)}`, `Break-even win rate = risk ÷ (risk + reward) = ${pct(r.breakEvenWinRate, 1)}`],
        chart: { type: 'bar', labels: ['Risk', 'Reward'], series: [{ name: 'Per share', values: [r.risk, r.reward] }], format: 'money' },
        note: r.ratio < 1 ? 'You risk more than you stand to gain - you need to win most of your trades for this to pay off.' : 'A ratio of 1:2 or better means you can be wrong more often than right and still make money.',
      };
    }
  ),

  // ---------- Real estate ----------
  'rent-vs-buy-calculator': defineProcessor(
    z.object({
      price: n(1, 1e11, 'the home price'),
      downPct: n(0, 100, 'the down payment'),
      rate: n(0, 30, 'the loan rate'),
      tenure: n(1, 30, 'the loan term'),
      buyCostsPct: opt(0, 20),
      maintenancePct: opt(0, 10),
      appreciation: opt(-10, 30),
      rent: n(0, 1e9, 'the monthly rent'),
      rentIncrease: opt(0, 30),
      investReturn: opt(0, 30),
      years: n(1, 40, 'how long you will stay'),
      currency: currencyField,
    }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const r = rentVsBuy({ price: o.price, downPct: o.downPct, rate: o.rate, tenureYears: o.tenure, buyCostsPct: o.buyCostsPct ?? 7, maintenancePct: o.maintenancePct ?? 0.5, appreciation: o.appreciation ?? 5, rent: o.rent, rentIncrease: o.rentIncrease ?? 5, investReturn: o.investReturn ?? 10, years: Math.round(o.years) });
      const buyWins = r.buyerWealth >= r.renterWealth;
      const diff = Math.abs(r.buyerWealth - r.renterWealth);
      return {
        result: `${buyWins ? 'Buying' : 'Renting'} leaves you ${m(diff)} better off after ${Math.round(o.years)} years`,
        stats: { [`${buyWins ? 'Buying' : 'Renting'} is better by`]: m(diff), 'Net worth if you buy': m(r.buyerWealth), 'Net worth if you rent': m(r.renterWealth), 'Home loan EMI': m(r.payment), 'Upfront cost of buying': m(r.down + r.buyCosts), 'Home value then': m(r.homeValue) },
        steps: [
          `Buying: ${m(r.down)} down payment + ${m(r.buyCosts)} stamp duty and fees; EMI ${m(r.payment)} plus upkeep`,
          `Renting: the same ${m(r.down + r.buyCosts)} is invested at ${o.investReturn ?? 10}% instead`,
          'Each month, whoever spends less invests the difference',
          `After ${Math.round(o.years)} years: buyer owns a home worth ${m(r.homeValue)} minus ${m(r.balance)} still owed; renter has ${m(r.renterWealth)} invested`,
        ],
        table: table(['Year', 'Home value', 'Loan left', 'Net worth (buy)', 'Net worth (rent)'], r.rows.map((y) => [y.year, m(y.homeValue), m(y.balance), m(y.buyer), m(y.renter)])),
        chart: { type: 'line', labels: r.rows.map((y) => `${y.year}`), series: [{ name: 'Buy', values: r.rows.map((y) => y.buyer) }, { name: 'Rent and invest', values: r.rows.map((y) => y.renter) }], format: 'money', xTitle: 'Years' },
        note: 'Tax benefits on home loans, selling costs and the non-financial value of owning your home are not included.',
      };
    }
  ),

  'rental-yield-calculator': defineProcessor(
    z.object({ price: n(1, 1e11, 'the property price'), rent: n(0, 1e9, 'the monthly rent'), vacancyMonths: opt(0, 12), maintenance: opt(0), propertyTax: opt(0), otherCosts: opt(0), appreciation: opt(-20, 50), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const y = rentalYield({ price: o.price, rent: o.rent, vacancyMonths: o.vacancyMonths ?? 0, maintenance: o.maintenance ?? 0, propertyTax: o.propertyTax ?? 0, otherCosts: o.otherCosts ?? 0, appreciation: o.appreciation });
      return {
        result: `Net rental yield ${pct(y.netYield)}`,
        stats: { 'Net rental yield': pct(y.netYield), 'Gross rental yield': pct(y.grossYield), 'Net yearly income': m(y.net), 'Yearly costs': m(y.costs), 'Price-to-rent ratio': num(y.priceToRent, 1), ...(o.appreciation !== undefined ? { 'Total return with appreciation': pct(y.totalReturn) } : {}) },
        steps: [`Gross yield = rent ${m(o.rent)} × 12 ÷ price ${m(o.price)} = ${pct(y.grossYield)}`, `Rent received = ${m(o.rent)} × ${12 - (o.vacancyMonths ?? 0)} months = ${m(y.income)}`, `Net = ${m(y.income)} − costs ${m(y.costs)} = ${m(y.net)} → ${pct(y.netYield)}`],
        chart: { type: 'donut', items: [{ label: 'Net income', value: Math.max(0, y.net) }, { label: 'Costs', value: y.costs }, { label: 'Lost to vacancy', value: y.gross - y.income }], format: 'money' },
        note: 'Residential yields in Indian cities are typically 2-4% gross, compared with 7-8% on fixed deposits - most of the return usually comes from price growth.',
      };
    }
  ),

  'property-appreciation-calculator': defineProcessor(
    z.object({ solve: z.enum(['future', 'rate']).optional().default('future'), price: n(1, 1e12, 'the purchase price'), rate: opt(-30, 100), sellPrice: opt(0), years: n(0.5, 100, 'the number of years'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      if (o.solve === 'rate') {
        if (!o.sellPrice) throw new ToolError('Enter the current or sale value', 'MISSING_INPUT');
        const r = cagr(o.price, o.sellPrice, o.years);
        return {
          result: `The property grew ${pct(r)} a year`,
          stats: { 'Yearly appreciation (CAGR)': pct(r), 'Total gain': m(o.sellPrice - o.price), 'Total growth': pct(((o.sellPrice - o.price) * 100) / o.price, 1) },
          steps: [`CAGR = (${m(o.sellPrice)} ÷ ${m(o.price)})^(1/${o.years}) − 1 = ${pct(r)}`],
          chart: { type: 'bar', labels: ['Bought', 'Now'], series: [{ name: 'Value', values: [o.price, o.sellPrice] }], format: 'money' },
        };
      }
      const rate = o.rate ?? 6;
      const rows = Array.from({ length: Math.ceil(o.years) }, (_, i) => {
        const t = Math.min(i + 1, o.years);
        return { year: i + 1, value: o.price * (1 + rate / 100) ** t };
      });
      const fv = o.price * (1 + rate / 100) ** o.years;
      return {
        result: `Worth about ${m(fv)} in ${o.years} years`,
        stats: { 'Future value': m(fv), 'Total gain': m(fv - o.price), 'Value multiplies by': `${num(fv / o.price)}×` },
        steps: [`Future value = ${m(o.price)} × (1 + ${rate}%)^${o.years} = ${m(fv)}`],
        table: table(['Year', 'Value'], rows.map((r) => [r.year, m(r.value)])),
        chart: { type: 'line', labels: rows.map((r) => `${r.year}`), series: [{ name: 'Property value', values: rows.map((r) => r.value) }], format: 'money', xTitle: 'Years' },
        note: 'Property prices in Indian cities have grown roughly 4-8% a year over long periods, with long flat spells. Use the "rate" mode with real prices from your area.',
      };
    }
  ),

  'stamp-duty-calculator': defineProcessor(
    z.object({ state: z.enum([...(Object.keys(STAMP_DUTY) as [string, ...string[]]), 'custom']).optional().default('maharashtra'), value: n(1, 1e12, 'the property value'), buyer: z.enum(['male', 'female', 'joint']).optional().default('male'), stampPct: opt(0, 20), regPct: opt(0, 10) }),
    (o) => {
      const rule = o.state === 'custom' ? { stamp: { male: o.stampPct ?? 6, female: o.stampPct ?? 6, joint: o.stampPct ?? 6 }, registration: o.regPct ?? 1 } : STAMP_DUTY[o.state];
      const d = stampDuty(o.value, rule, o.buyer as Buyer);
      const name = o.state === 'custom' ? 'your state' : STAMP_DUTY[o.state].name;
      return {
        result: `Stamp duty and registration ${inr(d.total, 0)}`,
        stats: { 'Total to pay': inr(d.total, 0), 'Stamp duty': `${inr(d.stamp, 0)} (${pct(d.stampPct)})`, 'Registration fee': `${inr(d.registration, 0)} (${pct(d.regPct)}${o.state !== 'custom' && STAMP_DUTY[o.state].registrationCap && d.registration === STAMP_DUTY[o.state].registrationCap ? ', capped' : ''})`, 'Effective rate': pct(d.effectivePct), 'Total cost of the property': inr(o.value + d.total, 0) },
        steps: [`Stamp duty in ${name}: ${inr(o.value, 0)} × ${pct(d.stampPct)} = ${inr(d.stamp, 0)}`, `Registration: ${pct(d.regPct)}${o.state !== 'custom' && STAMP_DUTY[o.state].registrationCap ? ` (capped at ${inr(STAMP_DUTY[o.state].registrationCap!, 0)})` : ''} = ${inr(d.registration, 0)}`],
        table: table(['State', 'Men', 'Women', 'Joint', 'Registration'], Object.values(STAMP_DUTY).map((s) => [s.name, pct(s.stamp.male), pct(s.stamp.female), pct(s.stamp.joint), `${pct(s.registration)}${s.registrationCap ? ` (max ${inr(s.registrationCap, 0)})` : ''}`])),
        chart: { type: 'donut', items: [{ label: 'Stamp duty', value: d.stamp }, { label: 'Registration', value: d.registration }], format: 'money' },
        note: `${o.state !== 'custom' && STAMP_DUTY[o.state].note ? `${STAMP_DUTY[o.state].note} ` : ''}Duty is charged on the higher of the agreement value and the government's ready-reckoner (circle) rate. Rates are indicative - confirm on the state registration website.`,
      };
    }
  ),

  // ---------- E-commerce & business ----------
  'marketplace-fee-calculator': defineProcessor(
    z.object({ price: n(1, 1e9, 'the selling price'), gstPct: opt(0, 40), cost: n(0, 1e9, 'the product cost'), commissionPct: opt(0, 60), fixedFee: opt(0), shipping: opt(0), collectionPct: opt(0, 10), claimFeeGst: bool(true), tcsPct: opt(0, 5), tdsPct: opt(0, 5) }),
    (o) => {
      const f = marketplaceFees({ price: o.price, gstPct: o.gstPct ?? 18, cost: o.cost, commissionPct: o.commissionPct ?? 15, fixedFee: o.fixedFee ?? 0, shipping: o.shipping ?? 0, collectionPct: o.collectionPct ?? 0, claimFeeGst: o.claimFeeGst, tcsPct: o.tcsPct ?? 0.5, tdsPct: o.tdsPct ?? 0.1 });
      const s = signed(inr);
      return {
        result: `Profit ${s(f.profit)} per order (${pct(f.margin, 1)} margin)`,
        stats: { 'Profit per order': s(f.profit), 'Profit margin': pct(f.margin, 1), 'Amount settled to you': inr(f.settlement), 'Marketplace fees (incl. GST)': inr(f.fees + f.feeGst), 'Fees as % of price': pct(f.feeShare, 1) },
        steps: [
          `Price ${inr(o.price)} includes GST ${o.gstPct ?? 18}%: sale value ${inr(f.taxable)} + GST ${inr(f.outputGst)}`,
          `Fees = commission ${inr(f.commission)} + fixed ${inr(o.fixedFee ?? 0)} + shipping ${inr(o.shipping ?? 0)} + collection ${inr(f.collection)} = ${inr(f.fees)}; GST on fees ${inr(f.feeGst)}`,
          `Settlement = price − fees − GST on fees − TCS ${inr(f.tcs)} − TDS ${inr(f.tds)} = ${inr(f.settlement)}`,
          `Profit = ${inr(f.taxable)} − cost ${inr(o.cost)} − fees ${inr(f.fees)}${o.claimFeeGst ? '' : ` − GST on fees ${inr(f.feeGst)}`} = ${s(f.profit)}`,
        ],
        table: table(['Item', 'Amount'], [['Selling price', inr(o.price)], ['GST collected (paid to government)', inr(f.outputGst)], ['Commission', inr(f.commission)], ['Fixed / closing fee', inr(o.fixedFee ?? 0)], ['Shipping fee', inr(o.shipping ?? 0)], ['Collection / payment fee', inr(f.collection)], ['GST on fees', inr(f.feeGst)], ['TCS under GST (claimable)', inr(f.tcs)], ['TDS 194-O (claimable)', inr(f.tds)], ['Settled to you', inr(f.settlement)]]),
        chart: { type: 'donut', items: [{ label: 'Product cost', value: o.cost }, { label: 'Fees', value: f.fees + (o.claimFeeGst ? 0 : f.feeGst) }, { label: 'GST', value: f.outputGst }, { label: 'Profit', value: Math.max(0, f.profit) }], format: 'money' },
        note: 'Fee rates differ by marketplace, category and price band - copy them from the seller fee card. TCS and TDS are credited to you and can be claimed back.',
      };
    }
  ),

  'selling-price-calculator': defineProcessor(
    z.object({ cost: n(0.01, 1e9, 'the cost'), mode: z.enum(['margin', 'markup']).optional().default('margin'), target: n(0, 1000, 'the target'), feePct: opt(0, 90), fixedFee: opt(0), gstPct: opt(0, 40), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.mode === 'margin' && o.target + (o.feePct ?? 0) >= 100) throw new ToolError('Margin plus fees must be under 100% of the price', 'INVALID_INPUT');
      const p = sellingPrice({ cost: o.cost, mode: o.mode, target: o.target, feePct: o.feePct ?? 0, fixedFee: o.fixedFee ?? 0, gstPct: o.gstPct ?? 0 });
      return {
        result: `List at ${m(p.list)}`,
        stats: { 'Selling price (incl. tax)': m(p.list), 'Price before tax': m(p.net), 'Profit per unit': m(p.profit), Margin: pct(p.margin, 1), Markup: pct(p.markup, 1), 'Fees per unit': m(p.fees) },
        steps: o.mode === 'margin'
          ? [`Price = (cost + fixed fee) ÷ (1 − fee% − margin%) = (${m(o.cost)} + ${m(o.fixedFee ?? 0)}) ÷ (1 − ${o.feePct ?? 0}% − ${o.target}%) = ${m(p.net)}`, `Add tax ${o.gstPct ?? 0}%: ${m(p.list)}`]
          : [`Price = (cost × (1 + markup) + fixed fee) ÷ (1 − fee%) = ${m(p.net)}`, `Add tax ${o.gstPct ?? 0}%: ${m(p.list)}`],
        chart: { type: 'donut', items: [{ label: 'Cost', value: o.cost }, { label: 'Fees', value: p.fees }, { label: 'Profit', value: Math.max(0, p.profit) }, { label: 'Tax', value: p.gst }], format: 'money' },
      };
    }
  ),

  'shipping-cost-calculator': defineProcessor(
    z.object({
      length: n(0.1, 1000, 'the length'),
      width: n(0.1, 1000, 'the width'),
      height: n(0.1, 1000, 'the height'),
      weight: n(0, 10000, 'the actual weight'),
      divisor: z.enum(['5000', '4000', '6000']).optional().default('5000'),
      slab: opt(0.01, 100),
      firstRate: n(0, 1e7, 'the rate for the first slab'),
      extraRate: n(0, 1e7, 'the rate for each extra slab'),
      fuelPct: opt(0, 100),
      cod: bool(false),
      codFlat: opt(0),
      codPct: opt(0, 20),
      orderValue: opt(0),
      gstPct: opt(0, 40),
      currency: currencyField,
    }),
    (o) => {
      const m = mo(o.currency as Currency);
      const s = shippingCost({ length: o.length, width: o.width, height: o.height, weight: o.weight, divisor: Number(o.divisor), slab: o.slab ?? 0.5, firstRate: o.firstRate, extraRate: o.extraRate, fuelPct: o.fuelPct ?? 0, cod: o.cod, codFlat: o.codFlat ?? 0, codPct: o.codPct ?? 0, orderValue: o.orderValue ?? 0, gstPct: o.gstPct ?? 18 });
      return {
        result: `Shipping costs ${m(s.total)}`,
        stats: { 'Shipping cost': m(s.total), 'Chargeable weight': `${num(s.chargeable, 3)} kg`, 'Volumetric weight': `${num(s.volumetric, 3)} kg`, 'Billed as': `${num(s.billed, 2)} kg (${s.slabs} slab${s.slabs === 1 ? '' : 's'})`, Freight: m(s.freight) },
        steps: [
          `Volumetric weight = ${o.length} × ${o.width} × ${o.height} cm ÷ ${o.divisor} = ${num(s.volumetric, 3)} kg`,
          `Chargeable = the higher of actual ${num(o.weight, 3)} kg and volumetric = ${num(s.chargeable, 3)} kg${s.byVolume ? ' (by volume)' : ''}`,
          `Rounded up to ${s.slabs} × ${o.slab ?? 0.5} kg: freight = ${m(o.firstRate)} + ${s.slabs - 1} × ${m(o.extraRate)} = ${m(s.freight)}`,
          `+ fuel ${m(s.fuel)}${o.cod ? ` + COD ${m(s.codFee)}` : ''} + GST ${m(s.gst)} = ${m(s.total)}`,
        ],
        chart: { type: 'bar', labels: ['Actual', 'Volumetric', 'Billed'], series: [{ name: 'Weight (kg)', values: [o.weight, s.volumetric, s.billed] }], format: 'number' },
        ...(s.byVolume ? { note: 'You are paying for the box size, not the weight - a smaller box would cut the cost.' } : {}),
      };
    }
  ),

  'commission-calculator': defineProcessor(
    z.object({ amount: n(0, 1e12, 'the sale amount'), mode: z.enum(['flat', 'tiered']).optional().default('flat'), rate: opt(0, 100), tiers: optionalText(), method: z.enum(['marginal', 'whole']).optional().default('marginal'), tdsPct: opt(0, 30), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      let commission: number;
      let rows: { from: number; to: number; rate: number; commission: number }[];
      if (o.mode === 'flat') {
        commission = (o.amount * (o.rate ?? 5)) / 100;
        rows = [{ from: 0, to: o.amount, rate: o.rate ?? 5, commission }];
      } else {
        const tiers = o.tiers
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line, k) => {
            const [a, b] = line.split(',').map((s) => s.trim());
            const rate = Number((b ?? '').replace(/%/g, ''));
            const upTo = /^(above|rest|\*|over)/i.test(a) ? Infinity : Number(a.replace(/[₹$€£\s]/g, ''));
            if (!Number.isFinite(rate) || Number.isNaN(upTo)) throw new ToolError(`Tier ${k + 1}: write "up to amount, rate %" (or "above, rate %" for the last tier)`, 'INVALID_LINE');
            return { upTo, rate };
          });
        if (!tiers.length) throw new ToolError('Enter at least one tier', 'MISSING_INPUT');
        ({ commission, rows } = tieredCommission(o.amount, tiers, o.method));
      }
      const tds = (commission * (o.tdsPct ?? 0)) / 100;
      return {
        result: `Commission ${m(commission)}`,
        stats: { Commission: m(commission), 'Effective rate': pct(o.amount ? (commission * 100) / o.amount : 0), ...(tds ? { 'TDS deducted': m(tds), 'Paid after TDS': m(commission - tds) } : {}) },
        steps: rows.map((r) => `${m(r.from)} to ${m(r.to)} at ${r.rate}% = ${m(r.commission)}`).concat(rows.length > 1 ? [`Total = ${m(commission)}`] : []),
        table: table(['From', 'To', 'Rate', 'Commission'], rows.map((r) => [m(r.from), m(r.to), pct(r.rate), m(r.commission)])),
        chart: { type: 'donut', items: [{ label: 'Commission', value: commission }, { label: 'Rest of the sale', value: Math.max(0, o.amount - commission) }], format: 'money' },
        ...(o.tdsPct ? { note: 'In India, commission and brokerage above ₹20,000 a year have 2% TDS under section 194H.' } : {}),
      };
    }
  ),

  'gst-invoice-calculator': defineProcessor(
    z.object({ items: optionalText(), discountPct: opt(0, 100), interState: bool(false) }),
    (o) => {
      const lines = parseLines(o.items, 3, 'item, quantity, rate, GST %');
      if (!lines.length) throw new ToolError('Enter each item on its own line', 'MISSING_INPUT');
      const inv = gstInvoice(lines.map((l) => ({ name: l.name, qty: l.nums[0], rate: l.nums[1], gstPct: l.nums[2] })), o.discountPct ?? 0, o.interState);
      return {
        result: `Invoice total ${inr(inv.total, 0)}`,
        stats: { 'Invoice total': inr(inv.total, 0), 'Taxable value': inr(inv.taxable), ...(o.interState ? { IGST: inr(inv.igst) } : { CGST: inr(inv.cgst), SGST: inr(inv.sgst) }), ...(inv.discount ? { Discount: inr(inv.discount) } : {}), 'Round off': inr(inv.roundOff), 'In words': `Rupees ${rupeesInWords(inv.total)} Only` },
        steps: [
          ...inv.byRate.map(([rate, v]) => `${rate}% items: taxable ${inr(v.taxable)}, GST ${inr(v.tax)}${o.interState ? ' (IGST)' : ` (CGST ${inr(v.tax / 2)} + SGST ${inr(v.tax / 2)})`}`),
          `Total = ${inr(inv.taxable)} + ${inr(inv.tax)} = ${inr(inv.exact)}, rounded to ${inr(inv.total, 0)}`,
        ],
        table: table(['Item', 'Qty', 'Rate', 'Taxable value', 'GST %', 'GST', 'Total'], inv.rows.map((r) => [r.name, num(r.qty), inr(r.rate), inr(r.taxable), pct(r.gstPct, 0), inr(r.tax), inr(r.total)])),
        chart: { type: 'donut', items: [{ label: 'Taxable value', value: inv.taxable }, { label: o.interState ? 'IGST' : 'CGST + SGST', value: inv.tax }], format: 'money' },
        note: o.interState ? 'Inter-state supply: IGST at the full rate.' : 'Intra-state supply: the GST is split equally into CGST and SGST.',
      };
    }
  ),

  'markup-calculator': defineProcessor(
    z.object({ solve: z.enum(['price', 'markup', 'convert']).optional().default('price'), cost: opt(0), markup: opt(0, 100000), price: opt(0), margin: opt(0, 99.99), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.solve === 'convert') {
        const margin = o.margin ?? 25;
        const markup = (margin * 100) / (100 - margin);
        return {
          result: `${pct(margin)} margin = ${pct(markup)} markup`,
          stats: { Markup: pct(markup), Margin: pct(margin) },
          steps: [`Markup = margin ÷ (1 − margin) = ${margin}% ÷ ${100 - margin}% = ${pct(markup)}`],
          table: table(['Margin', 'Markup'], [10, 20, 25, 30, 40, 50, 60].map((g) => [pct(g, 0), pct((g * 100) / (100 - g), 1)])),
        };
      }
      if (!o.cost) throw new ToolError('Enter the cost', 'MISSING_INPUT');
      const price = o.solve === 'price' ? o.cost * (1 + (o.markup ?? 25) / 100) : o.price;
      if (!price) throw new ToolError('Enter the selling price', 'MISSING_INPUT');
      const profit = price - o.cost;
      const markup = (profit * 100) / o.cost;
      const margin = (profit * 100) / price;
      return {
        result: o.solve === 'price' ? `Sell at ${m(price)}` : `Markup ${pct(markup)}, margin ${pct(margin)}`,
        stats: { ...(o.solve === 'price' ? { 'Selling price': m(price) } : { Markup: pct(markup) }), Profit: m(profit), ...(o.solve === 'price' ? { Markup: pct(markup) } : {}), Margin: pct(margin) },
        steps: [o.solve === 'price' ? `Price = cost × (1 + markup) = ${m(o.cost)} × ${num(1 + markup / 100, 4)} = ${m(price)}` : `Markup = profit ÷ cost = ${m(profit)} ÷ ${m(o.cost)} = ${pct(markup)}`, `Margin = profit ÷ price = ${m(profit)} ÷ ${m(price)} = ${pct(margin)}`],
        chart: { type: 'donut', items: [{ label: 'Cost', value: o.cost }, { label: 'Profit', value: Math.max(0, profit) }], format: 'money' },
        note: 'Markup is profit as a share of cost; margin is profit as a share of the price. A 50% markup is only a 33.3% margin.',
      };
    }
  ),

  'break-even-calculator': defineProcessor(
    z.object({ fixed: n(0, 1e12, 'the fixed costs'), price: n(0.01, 1e9, 'the price per unit'), variable: n(0, 1e9, 'the variable cost per unit'), targetProfit: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const b = breakEven(o);
      if (b.contribution <= 0) throw new ToolError('The price must be higher than the variable cost per unit, or you lose money on every sale', 'NO_MARGIN');
      const max = Math.max(1, Math.ceil(Math.max(b.units, b.targetUnits) * 1.6));
      const pts = Array.from({ length: 9 }, (_, i) => Math.round((max * i) / 8));
      return {
        result: `Break even at ${num(Math.ceil(b.units), 0)} units`,
        stats: { 'Break-even units': num(Math.ceil(b.units), 0), 'Break-even revenue': m(b.revenue), 'Contribution per unit': m(b.contribution), 'Contribution margin': pct(b.ratio, 1), ...(o.targetProfit ? { [`Units for ${m(o.targetProfit)} profit`]: num(Math.ceil(b.targetUnits), 0) } : {}) },
        steps: [`Contribution per unit = price ${m(o.price)} − variable cost ${m(o.variable)} = ${m(b.contribution)}`, `Break-even units = fixed costs ${m(o.fixed)} ÷ ${m(b.contribution)} = ${num(b.units)}`, ...(o.targetProfit ? [`For a profit of ${m(o.targetProfit)}: (${m(o.fixed)} + ${m(o.targetProfit)}) ÷ ${m(b.contribution)} = ${num(b.targetUnits)}`] : [])],
        chart: { type: 'line', labels: pts.map((p) => num(p, 0)), series: [{ name: 'Revenue', values: pts.map((p) => p * o.price) }, { name: 'Total cost', values: pts.map((p) => o.fixed + p * o.variable) }], format: 'money', xTitle: 'Units sold' },
      };
    }
  ),

  'roi-calculator': defineProcessor(
    z.object({ invested: n(0.01, 1e13, 'the amount invested'), returned: n(0, 1e13, 'the amount returned'), costs: opt(0), years: opt(0, 100), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const s = signed(m);
      const cost = o.invested + (o.costs ?? 0);
      const gain = o.returned - cost;
      const roi = (gain * 100) / cost;
      const annual = o.years && o.returned > 0 ? cagr(cost, o.returned, o.years) : undefined;
      return {
        result: `ROI ${pct(roi)}`,
        stats: { ROI: pct(roi), [gain >= 0 ? 'Net profit' : 'Net loss']: s(gain), ...(annual !== undefined ? { 'Annualised ROI': pct(annual) } : {}), 'Total cost': m(cost), 'Money multiple': `${num(o.returned / cost)}×` },
        steps: [`ROI = (return ${m(o.returned)} − cost ${m(cost)}) ÷ cost × 100 = ${pct(roi)}`, ...(annual !== undefined ? [`Annualised = (${m(o.returned)} ÷ ${m(cost)})^(1/${o.years}) − 1 = ${pct(annual)}`] : [])],
        chart: { type: 'bar', labels: ['Cost', 'Return'], series: [{ name: 'Amount', values: [cost, o.returned] }], format: 'money' },
        note: 'Plain ROI ignores time - 50% over 1 year and over 10 years are very different. Add the years to see the annualised figure.',
      };
    }
  ),

  // ---------- Crypto ----------
  'crypto-profit-calculator': defineProcessor(
    z.object({ buyPrice: n(0, 1e12, 'the buy price'), sellPrice: n(0, 1e12, 'the sell price'), mode: z.enum(['amount', 'quantity']).optional().default('amount'), amount: opt(0), qty: opt(0), buyFeePct: opt(0, 10), sellFeePct: opt(0, 10), indiaTax: bool(true), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const s = signed(m);
      if (!o.buyPrice) throw new ToolError('Enter the buy price', 'MISSING_INPUT');
      const qty = o.mode === 'amount' ? (o.amount ?? 0) / o.buyPrice : o.qty ?? 0;
      if (!qty) throw new ToolError(o.mode === 'amount' ? 'Enter the amount invested' : 'Enter the quantity', 'MISSING_INPUT');
      const c = cryptoProfit({ buyPrice: o.buyPrice, sellPrice: o.sellPrice, qty, buyFeePct: o.buyFeePct ?? 0, sellFeePct: o.sellFeePct ?? 0, indiaTax: o.indiaTax });
      return {
        result: `${c.net >= 0 ? 'Profit' : 'Loss'} ${s(c.net)} after fees${o.indiaTax ? ' and tax' : ''}`,
        stats: { [c.net >= 0 ? 'Net profit' : 'Net loss']: s(c.net), 'Return on investment': pct(c.netPct), 'Gross gain': s(c.gain), Fees: m(c.fees), ...(o.indiaTax ? { 'Tax (30% + cess)': m(c.tax), 'TDS deducted on sale (1%)': m(c.tds) } : {}), 'Coins bought': num(qty, 8) },
        steps: [
          `Bought ${num(qty, 8)} at ${m(o.buyPrice)} = ${m(c.buyValue)}; sold at ${m(o.sellPrice)} = ${m(c.sellValue)}`,
          `Fees: ${o.buyFeePct ?? 0}% on buy + ${o.sellFeePct ?? 0}% on sell = ${m(c.fees)}`,
          ...(o.indiaTax ? [`Tax = ${VDA_TAX_PCT}% × gain ${m(Math.max(0, c.gain))} + 4% cess = ${m(c.tax)} (fees are not deductible)`, `The exchange deducts ${VDA_TDS_PCT}% TDS (${m(c.tds)}) from the sale - it counts towards your tax`] : []),
          `Net = ${s(c.gain)} − fees${o.indiaTax ? ' − tax' : ''} = ${s(c.net)}`,
        ],
        chart: { type: 'bar', labels: ['Invested', 'Sale value', 'After fees & tax'], series: [{ name: 'Amount', values: [c.buyValue, c.sellValue, c.buyValue + c.net] }], format: 'money' },
        note: o.indiaTax ? 'India taxes crypto gains at a flat 30% plus cess (section 115BBH); losses cannot be set off against any gains, even from other coins.' : 'Tax rules on crypto vary by country - check yours.',
      };
    }
  ),

  'crypto-sip-calculator': defineProcessor(
    z.object({ mode: z.enum(['projection', 'prices']).optional().default('projection'), monthly: n(1, 1e10, 'the monthly amount'), rate: opt(-90, 500), years: opt(0.1, 50), prices: optionalText(), feePct: opt(0, 10), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const s = signed(m);
      const fee = o.feePct ?? 0;
      if (o.mode === 'prices') {
        const prices = o.prices.split(/[\s,;]+/).filter(Boolean).map((p) => Number(p.replace(/[₹$€£]/g, '')));
        if (prices.length < 2 || prices.some((p) => !Number.isFinite(p) || p <= 0)) throw new ToolError('Enter at least two prices, one per purchase', 'INVALID_INPUT');
        const d = dcaFromPrices(o.monthly, prices, fee);
        return {
          result: `${m(d.invested)} invested is worth ${m(d.value)}`,
          stats: { 'Current value': m(d.value), [d.gain >= 0 ? 'Gain' : 'Loss']: s(d.gain), 'Average cost per coin': mo(o.currency as Currency)(d.averageCost), 'Coins accumulated': num(d.units, 8), Invested: m(d.invested), 'Return': pct((d.gain * 100) / d.invested) },
          steps: [`Each purchase buys ${m(o.monthly)}${fee ? ` minus ${fee}% fee` : ''} ÷ price`, `Total coins = ${num(d.units, 8)}; average cost = ${m(d.invested)} ÷ ${num(d.units, 8)} = ${mo(o.currency as Currency)(d.averageCost)}`, `Value at the last price ${mo(o.currency as Currency)(prices[prices.length - 1])} = ${m(d.value)}`],
          table: table(['Purchase', 'Price', 'Coins bought', 'Total coins', 'Value'], d.rows.map((r) => [r.period, mo(o.currency as Currency)(r.price), num(r.bought, 8), num(r.units, 8), m(r.value)])),
          chart: { type: 'line', labels: d.rows.map((r) => `${r.period}`), series: [{ name: 'Value', values: d.rows.map((r) => r.value) }, { name: 'Invested', values: d.rows.map((r) => r.invested) }], format: 'money', xTitle: 'Purchase' },
          note: 'Buying a fixed amount regularly means you buy more coins when prices are low - your average cost is below the average price.',
        };
      }
      const years = o.years ?? 5;
      const r = sip(o.monthly * (1 - fee / 100), o.rate ?? 15, years);
      const invested = o.monthly * Math.round(years * 12);
      return {
        result: `Could grow to ${m(r.value)}`,
        stats: { 'Projected value': m(r.value), Invested: m(invested), [r.value >= invested ? 'Projected gain' : 'Projected loss']: s(r.value - invested) },
        steps: [`${m(o.monthly)} a month for ${years} years${fee ? ` (after ${fee}% fee)` : ''}, growing at ${o.rate ?? 15}% a year`, `Projected value = ${m(r.value)}`],
        table: table(['Year', 'Invested', 'Value'], r.rows.map((row) => [row.year, m(o.monthly * Math.min(row.year * 12, Math.round(years * 12))), m(row.value)])),
        chart: { type: 'line', labels: r.rows.map((row) => `${row.year}`), series: [{ name: 'Value', values: r.rows.map((row) => row.value) }, { name: 'Invested', values: r.rows.map((row) => o.monthly * Math.min(row.year * 12, Math.round(years * 12))) }], format: 'money', xTitle: 'Years' },
        note: 'Crypto prices swing wildly - a steady growth rate is only a scenario. Try "past prices" to see how regular buying actually worked out.',
      };
    }
  ),

  'bitcoin-converter': defineProcessor(
    z.object({ amount: n(0, 1e15, 'the amount'), from: z.enum(['btc', 'mbtc', 'bits', 'sats']).optional().default('btc'), price: opt(0), currency: currencyField }),
    (o) => {
      const c = convertBtc(o.amount, o.from as BtcUnit);
      const value = o.price ? c.btc * o.price : undefined;
      const names: Record<BtcUnit, string> = { btc: 'BTC', mbtc: 'mBTC', bits: 'bits (μBTC)', sats: 'satoshis' };
      return {
        result: `${num(o.amount, 8)} ${names[o.from as BtcUnit]} = ${num(c.btc, 8)} BTC`,
        stats: { Bitcoin: `${num(c.btc, 8)} BTC`, Satoshis: `${c.sats.toLocaleString('en-IN')} sats`, 'Milli-bitcoin': `${num(c.mbtc, 5)} mBTC`, Bits: `${num(c.bits, 2)} bits`, ...(value !== undefined ? { Value: formatMoney(value, o.currency as Currency) } : {}) },
        steps: [`1 BTC = 1,000 mBTC = 10,00,000 bits = 10,00,00,000 satoshis`, `${num(o.amount, 8)} × ${BTC_UNITS[o.from as BtcUnit]} = ${num(c.btc, 8)} BTC`, ...(value !== undefined ? [`Value = ${num(c.btc, 8)} × ${formatMoney(o.price!, o.currency as Currency)} = ${formatMoney(value, o.currency as Currency)}`] : [])],
        table: table(['Unit', 'Amount'], [['BTC', num(c.btc, 8)], ['mBTC', num(c.mbtc, 5)], ['bits (μBTC)', num(c.bits, 2)], ['satoshis', c.sats.toLocaleString('en-IN')]]),
        ...(value === undefined ? { note: 'Enter today\'s bitcoin price to see the value in money.' } : { note: 'The price you entered is used as-is - bitcoin\'s price changes every second.' }),
      };
    }
  ),

  'mining-profit-calculator': defineProcessor(
    z.object({ hashrate: n(0.000001, 1e9, 'the hashrate'), power: n(0, 1e7, 'the power use'), electricity: n(0, 1e4, 'the electricity price'), poolFeePct: opt(0, 50), networkEh: n(0.001, 1e7, 'the network hashrate'), reward: opt(0, 50), btcPrice: n(0, 1e12, 'the bitcoin price'), hardware: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const s = signed(m);
      const r = miningProfit({ hashrateTh: o.hashrate, powerW: o.power, electricity: o.electricity, poolFeePct: o.poolFeePct ?? 2, networkEh: o.networkEh, reward: o.reward ?? 3.125, btcPrice: o.btcPrice, hardware: o.hardware ?? 0 });
      return {
        result: `${r.profit >= 0 ? 'Profit' : 'Loss'} of ${m(Math.abs(r.profit))} a day`,
        stats: { [r.profit >= 0 ? 'Daily profit' : 'Daily loss']: s(r.profit), 'Monthly profit': s(r.monthly), 'Bitcoin mined per day': `${num(r.btcPerDay, 8)} BTC`, 'Daily revenue': m(r.revenue), 'Daily electricity cost': m(r.power), ...(o.hardware ? { 'Hardware paid back in': Number.isFinite(r.paybackDays) ? `${num(r.paybackDays / 30.4, 1)} months` : 'Never at these numbers' } : {}), 'Break-even electricity price': `${m(r.breakEvenElectricity)} / kWh` },
        steps: [
          `Your share of the network = ${o.hashrate} TH/s ÷ ${o.networkEh} EH/s = ${(r.btcPerDay / ((o.reward ?? 3.125) * 144 * (1 - (o.poolFeePct ?? 2) / 100))).toExponential(3)}`,
          `Bitcoin per day = share × 144 blocks × ${o.reward ?? 3.125} BTC × (1 − ${o.poolFeePct ?? 2}% pool fee) = ${num(r.btcPerDay, 8)}`,
          `Electricity = ${o.power} W × 24 h = ${num(r.kwh)} kWh × ${m(o.electricity)} = ${m(r.power)}`,
          `Profit = ${m(r.revenue)} − ${m(r.power)} = ${s(r.profit)} a day`,
        ],
        chart: { type: 'bar', labels: ['Revenue', 'Electricity', 'Profit'], series: [{ name: 'Per day', values: [r.revenue, r.power, r.profit] }], format: 'money' },
        note: 'Network difficulty rises over time and the block reward halves about every four years (next around 2028), so real profits usually shrink. Transaction fees are not included.',
      };
    }
  ),
};
