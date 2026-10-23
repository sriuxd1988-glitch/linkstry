/**
 * Stock market, real estate, e-commerce and crypto maths (Batch C4). Pure functions, unit-tested.
 * Indian rates (trading charges, stamp duty, GST, crypto tax) are editable defaults - verify them before relying on them.
 */
import { emi } from './processors/modules/calc';

// ---------- Stock market ----------

export type Segment = 'delivery' | 'intraday' | 'futures' | 'options';

/** Statutory charges on NSE trades as % of the trade value (from 1 Oct 2024). Options use the premium. */
export const TRADING_CHARGES: Record<Segment, { label: string; sttBuy: number; sttSell: number; exchange: number; stampBuy: number }> = {
  delivery: { label: 'Equity delivery', sttBuy: 0.1, sttSell: 0.1, exchange: 0.00297, stampBuy: 0.015 },
  intraday: { label: 'Equity intraday', sttBuy: 0, sttSell: 0.025, exchange: 0.00297, stampBuy: 0.003 },
  futures: { label: 'Futures', sttBuy: 0, sttSell: 0.02, exchange: 0.00173, stampBuy: 0.002 },
  options: { label: 'Options (on premium)', sttBuy: 0, sttSell: 0.1, exchange: 0.03503, stampBuy: 0.003 },
};
/** SEBI turnover fee: ₹10 per crore */
export const SEBI_FEE_PCT = 0.0001;
export const GST_PCT = 18;

export function tradeCharges(o: { segment: Segment; buy: number; sell: number; qty: number; brokeragePct: number; brokerageCap: number; freeDelivery: boolean; dpCharge: number }) {
  const r = TRADING_CHARGES[o.segment];
  const buyValue = o.buy * o.qty;
  const sellValue = o.sell * o.qty;
  const turnover = buyValue + sellValue;
  // Brokerage per order: the lower of the % and the cap (options brokers charge a flat fee per order)
  const perOrder = (v: number) => (o.segment === 'delivery' && o.freeDelivery ? 0 : o.segment === 'options' ? (v > 0 ? o.brokerageCap : 0) : Math.min(o.brokerageCap, (v * o.brokeragePct) / 100));
  const brokerage = perOrder(buyValue) + perOrder(sellValue);
  const stt = Math.round((buyValue * r.sttBuy + sellValue * r.sttSell) / 100);
  const exchange = (turnover * r.exchange) / 100;
  const sebi = (turnover * SEBI_FEE_PCT) / 100;
  const stamp = Math.round((buyValue * r.stampBuy) / 100);
  const gst = ((brokerage + exchange + sebi) * GST_PCT) / 100;
  const dp = o.segment === 'delivery' && sellValue > 0 ? o.dpCharge : 0;
  const total = brokerage + stt + exchange + sebi + stamp + gst + dp;
  const gross = sellValue - buyValue;
  return { buyValue, sellValue, turnover, brokerage, stt, exchange, sebi, stamp, gst, dp, total, gross, net: gross - total, breakEvenMove: o.qty ? total / o.qty : 0 };
}

/** Discounted cash flow value: two growth stages, then a terminal value growing forever */
export function dcf(o: { fcf: number; growth1: number; growth2: number; terminal: number; discount: number; years1?: number; years2?: number; netDebt?: number; shares: number }) {
  const y1 = o.years1 ?? 5;
  const y2 = o.years2 ?? 5;
  const d = o.discount / 100;
  const rows: { year: number; fcf: number; pv: number }[] = [];
  let cash = o.fcf;
  let pvSum = 0;
  for (let t = 1; t <= y1 + y2; t++) {
    cash *= 1 + (t <= y1 ? o.growth1 : o.growth2) / 100;
    const pv = cash / (1 + d) ** t;
    pvSum += pv;
    rows.push({ year: t, fcf: cash, pv });
  }
  const g = o.terminal / 100;
  const terminalValue = (cash * (1 + g)) / (d - g);
  const terminalPv = terminalValue / (1 + d) ** (y1 + y2);
  const enterprise = pvSum + terminalPv;
  const equity = enterprise - (o.netDebt ?? 0);
  return { rows, pvSum, terminalValue, terminalPv, enterprise, equity, perShare: equity / o.shares };
}

/** Benjamin Graham's revised formula: V = EPS × (8.5 + 2g) × 4.4 ÷ Y */
export const grahamValue = (eps: number, growthPct: number, bondYieldPct: number) => (eps * (8.5 + 2 * growthPct) * 4.4) / bondYieldPct;

export type OptionType = 'call' | 'put';
export type Side = 'buy' | 'sell';

/** Profit at expiry for one option position (per share × quantity) */
export function optionPnl(o: { type: OptionType; side: Side; strike: number; premium: number; qty: number }, spot: number) {
  const intrinsic = o.type === 'call' ? Math.max(0, spot - o.strike) : Math.max(0, o.strike - spot);
  const long = intrinsic - o.premium;
  return (o.side === 'buy' ? long : -long) * o.qty;
}

export function optionSummary(o: { type: OptionType; side: Side; strike: number; premium: number; qty: number }) {
  const breakEven = o.type === 'call' ? o.strike + o.premium : o.strike - o.premium;
  const premiumTotal = o.premium * o.qty;
  // Buyers risk the premium; sellers keep it at best. Calls have no upper limit; puts are limited by the price falling to zero.
  const unlimited = Infinity;
  const putFloor = (o.strike - o.premium) * o.qty;
  const maxProfit = o.side === 'buy' ? (o.type === 'call' ? unlimited : putFloor) : premiumTotal;
  const maxLoss = o.side === 'buy' ? premiumTotal : o.type === 'call' ? unlimited : putFloor;
  return { breakEven, premiumTotal, maxProfit, maxLoss };
}

export function positionSize(o: { account: number; riskPct: number; entry: number; stop: number }) {
  const riskAmount = (o.account * o.riskPct) / 100;
  const perShare = Math.abs(o.entry - o.stop);
  const shares = perShare ? Math.floor(riskAmount / perShare) : 0;
  return { riskAmount, perShare, shares, positionValue: shares * o.entry, actualRisk: shares * perShare, shareOfAccount: o.account ? (shares * o.entry * 100) / o.account : 0 };
}

export function riskReward(o: { entry: number; stop: number; target: number; qty?: number }) {
  const long = o.target > o.entry;
  const risk = Math.abs(o.entry - o.stop);
  const reward = Math.abs(o.target - o.entry);
  const valid = long ? o.stop < o.entry : o.stop > o.entry;
  const ratio = risk ? reward / risk : Infinity;
  return { long, valid, risk, reward, ratio, breakEvenWinRate: (100 * risk) / (risk + reward), qtyRisk: risk * (o.qty ?? 0), qtyReward: reward * (o.qty ?? 0) };
}

export interface Holding {
  name: string;
  invested: number;
  current: number;
}

export function portfolioReturn(holdings: Holding[]) {
  const invested = holdings.reduce((s, h) => s + h.invested, 0);
  const current = holdings.reduce((s, h) => s + h.current, 0);
  return {
    invested,
    current,
    gain: current - invested,
    returnPct: invested ? ((current - invested) * 100) / invested : 0,
    rows: holdings.map((h) => ({ ...h, gain: h.current - h.invested, returnPct: h.invested ? ((h.current - h.invested) * 100) / h.invested : 0, weight: current ? (h.current * 100) / current : 0 })),
  };
}

// ---------- Real estate ----------

export function rentVsBuy(o: { price: number; downPct: number; rate: number; tenureYears: number; buyCostsPct: number; maintenancePct: number; appreciation: number; rent: number; rentIncrease: number; investReturn: number; years: number }) {
  const down = (o.price * o.downPct) / 100;
  const loan = o.price - down;
  const loanMonths = Math.round(o.tenureYears * 12);
  const payment = loan > 0 ? emi(loan, o.rate, loanMonths) : 0;
  const buyCosts = (o.price * o.buyCostsPct) / 100;
  const i = o.rate / 1200;
  const r = (1 + o.investReturn / 100) ** (1 / 12) - 1;
  let balance = loan;
  let homeValue = o.price;
  let rent = o.rent;
  let renterPot = down + buyCosts; // the renter invests what the buyer spent up front
  let buyerPot = 0;
  let paidByBuyer = down + buyCosts;
  let paidByRenter = 0;
  const rows: { year: number; homeValue: number; balance: number; buyer: number; renter: number }[] = [];
  for (let m = 1; m <= o.years * 12; m++) {
    const interest = balance * i;
    const instalment = m <= loanMonths && balance > 0 ? Math.min(payment, balance + interest) : 0;
    balance = Math.max(0, balance + interest - instalment);
    const upkeep = (homeValue * o.maintenancePct) / 100 / 12;
    const buyerOut = instalment + upkeep;
    paidByBuyer += buyerOut;
    paidByRenter += rent;
    // Whoever spends less this month invests the difference
    const diff = buyerOut - rent;
    renterPot = renterPot * (1 + r) + Math.max(0, diff);
    buyerPot = buyerPot * (1 + r) + Math.max(0, -diff);
    if (m % 12 === 0) {
      homeValue *= 1 + o.appreciation / 100;
      rent *= 1 + o.rentIncrease / 100;
      rows.push({ year: m / 12, homeValue, balance, buyer: homeValue - balance + buyerPot, renter: renterPot });
    }
  }
  const last = rows[rows.length - 1] ?? { homeValue: o.price, balance: loan, buyer: o.price - loan, renter: down + buyCosts };
  return { down, loan, payment, buyCosts, rows, buyerWealth: last.buyer, renterWealth: last.renter, homeValue: last.homeValue, balance: last.balance, paidByBuyer, paidByRenter };
}

export function rentalYield(o: { price: number; rent: number; vacancyMonths: number; maintenance: number; propertyTax: number; otherCosts: number; appreciation?: number }) {
  const gross = o.rent * 12;
  const income = o.rent * (12 - o.vacancyMonths);
  const costs = o.maintenance + o.propertyTax + o.otherCosts;
  const net = income - costs;
  return { gross, income, costs, net, grossYield: (gross * 100) / o.price, netYield: (net * 100) / o.price, totalReturn: (net * 100) / o.price + (o.appreciation ?? 0), priceToRent: o.price / gross };
}

export interface StampDutyRule {
  name: string;
  stamp: { male: number; female: number; joint: number };
  /** Higher stamp duty above a property value (e.g. West Bengal above ₹1 crore) */
  above?: { value: number; extra: number };
  registration: number;
  registrationCap?: number;
  /** Registration fee for women buyers, where different */
  registrationFemale?: number;
  note?: string;
}

/** Indicative stamp duty and registration rates for residential property in urban areas (2025). They change often - check the state's registration website. */
export const STAMP_DUTY: Record<string, StampDutyRule> = {
  maharashtra: { name: 'Maharashtra', stamp: { male: 6, female: 5, joint: 6 }, registration: 1, registrationCap: 30000, note: 'Includes 1% metro cess in Mumbai, Pune and other metro areas; women buyers get a 1% concession.' },
  karnataka: { name: 'Karnataka', stamp: { male: 5.6, female: 5.6, joint: 5.6 }, registration: 2, note: '5% stamp duty plus cess and surcharge. Registration fee raised to 2% in 2025.' },
  delhi: { name: 'Delhi', stamp: { male: 6, female: 4, joint: 5 }, registration: 1 },
  'tamil-nadu': { name: 'Tamil Nadu', stamp: { male: 7, female: 7, joint: 7 }, registration: 2 },
  telangana: { name: 'Telangana', stamp: { male: 5.5, female: 5.5, joint: 5.5 }, registration: 0.5, note: '4% stamp duty plus 1.5% transfer duty.' },
  'andhra-pradesh': { name: 'Andhra Pradesh', stamp: { male: 6.5, female: 6.5, joint: 6.5 }, registration: 1, note: '5% stamp duty plus 1.5% transfer duty.' },
  'uttar-pradesh': { name: 'Uttar Pradesh', stamp: { male: 7, female: 6, joint: 6.5 }, registration: 1, note: 'The 1% concession for women applies to properties up to ₹1 crore.' },
  gujarat: { name: 'Gujarat', stamp: { male: 4.9, female: 4.9, joint: 4.9 }, registration: 1, registrationFemale: 0, note: 'Women buyers pay no registration fee.' },
  'west-bengal': { name: 'West Bengal', stamp: { male: 6, female: 6, joint: 6 }, above: { value: 10000000, extra: 1 }, registration: 1, note: '7% above ₹1 crore in urban areas.' },
  rajasthan: { name: 'Rajasthan', stamp: { male: 6, female: 5, joint: 6 }, registration: 1 },
  kerala: { name: 'Kerala', stamp: { male: 8, female: 8, joint: 8 }, registration: 2 },
  haryana: { name: 'Haryana', stamp: { male: 7, female: 5, joint: 6 }, registration: 1, registrationCap: 50000, note: 'Registration is a fixed fee by value band (up to ₹50,000); shown here as an approximation.' },
  punjab: { name: 'Punjab', stamp: { male: 7, female: 5, joint: 6 }, registration: 1, registrationCap: 200000 },
  'madhya-pradesh': { name: 'Madhya Pradesh', stamp: { male: 7.5, female: 7.5, joint: 7.5 }, registration: 3, note: 'Includes municipal and other duties.' },
  bihar: { name: 'Bihar', stamp: { male: 6.3, female: 5.7, joint: 6 }, registration: 2 },
};

export type Buyer = 'male' | 'female' | 'joint';

export function stampDuty(value: number, rule: Pick<StampDutyRule, 'stamp' | 'above' | 'registration' | 'registrationCap' | 'registrationFemale'>, buyer: Buyer) {
  const stampPct = rule.stamp[buyer] + (rule.above && value > rule.above.value ? rule.above.extra : 0);
  const regPct = buyer === 'female' && rule.registrationFemale !== undefined ? rule.registrationFemale : rule.registration;
  const stamp = (value * stampPct) / 100;
  const registration = Math.min((value * regPct) / 100, rule.registrationCap ?? Infinity);
  return { stampPct, regPct, stamp, registration, total: stamp + registration, effectivePct: ((stamp + registration) * 100) / value };
}

// ---------- E-commerce & business ----------

export function marketplaceFees(o: { price: number; gstPct: number; cost: number; commissionPct: number; fixedFee: number; shipping: number; collectionPct: number; claimFeeGst: boolean; tcsPct: number; tdsPct: number }) {
  const taxable = o.price / (1 + o.gstPct / 100);
  const outputGst = o.price - taxable;
  const commission = (o.price * o.commissionPct) / 100;
  const collection = (o.price * o.collectionPct) / 100;
  const fees = commission + o.fixedFee + o.shipping + collection;
  const feeGst = (fees * GST_PCT) / 100;
  const tcs = (taxable * o.tcsPct) / 100;
  const tds = (taxable * o.tdsPct) / 100;
  const settlement = o.price - fees - feeGst - tcs - tds;
  const profit = taxable - o.cost - fees - (o.claimFeeGst ? 0 : feeGst);
  return { taxable, outputGst, commission, collection, fees, feeGst, tcs, tds, settlement, profit, margin: (profit * 100) / taxable, feeShare: ((fees + feeGst) * 100) / o.price };
}

/** Price (before GST) that leaves the target margin after a % fee and a fixed fee per order */
export function sellingPrice(o: { cost: number; mode: 'margin' | 'markup'; target: number; feePct: number; fixedFee: number; gstPct: number }) {
  const fee = o.feePct / 100;
  const net = o.mode === 'margin' ? (o.cost + o.fixedFee) / (1 - fee - o.target / 100) : (o.cost * (1 + o.target / 100) + o.fixedFee) / (1 - fee);
  const fees = net * fee + o.fixedFee;
  const profit = net - fees - o.cost;
  return { net, gst: (net * o.gstPct) / 100, list: net * (1 + o.gstPct / 100), fees, profit, margin: (profit * 100) / net, markup: (profit * 100) / o.cost };
}

export function shippingCost(o: { length: number; width: number; height: number; weight: number; divisor: number; slab: number; firstRate: number; extraRate: number; fuelPct: number; cod: boolean; codFlat: number; codPct: number; orderValue: number; gstPct: number }) {
  const volumetric = (o.length * o.width * o.height) / o.divisor;
  const chargeable = Math.max(o.weight, volumetric);
  const slabs = Math.max(1, Math.ceil(chargeable / o.slab - 1e-9));
  const freight = o.firstRate + (slabs - 1) * o.extraRate;
  const fuel = (freight * o.fuelPct) / 100;
  const codFee = o.cod ? Math.max(o.codFlat, (o.orderValue * o.codPct) / 100) : 0;
  const beforeGst = freight + fuel + codFee;
  const gst = (beforeGst * o.gstPct) / 100;
  return { volumetric, chargeable, billed: slabs * o.slab, slabs, freight, fuel, codFee, gst, total: beforeGst + gst, byVolume: volumetric > o.weight };
}

export interface Tier {
  upTo: number;
  rate: number;
}

/** Commission on a sale: marginal tiers (each slice at its own rate) or the whole sale at the rate of the tier it reaches */
export function tieredCommission(amount: number, tiers: Tier[], method: 'marginal' | 'whole') {
  const sorted = [...tiers].sort((a, b) => a.upTo - b.upTo);
  if (method === 'whole') {
    const tier = sorted.find((t) => amount <= t.upTo) ?? sorted[sorted.length - 1];
    return { commission: (amount * tier.rate) / 100, rows: [{ from: 0, to: amount, rate: tier.rate, commission: (amount * tier.rate) / 100 }] };
  }
  const rows: { from: number; to: number; rate: number; commission: number }[] = [];
  let from = 0;
  for (const t of sorted) {
    if (amount <= from) break;
    const to = Math.min(amount, t.upTo);
    rows.push({ from, to, rate: t.rate, commission: ((to - from) * t.rate) / 100 });
    from = t.upTo;
  }
  return { commission: rows.reduce((s, r) => s + r.commission, 0), rows };
}

export interface InvoiceItem {
  name: string;
  qty: number;
  rate: number;
  gstPct: number;
}

export function gstInvoice(items: InvoiceItem[], discountPct: number, interState: boolean) {
  const rows = items.map((it) => {
    const gross = it.qty * it.rate;
    const taxable = gross * (1 - discountPct / 100);
    const tax = (taxable * it.gstPct) / 100;
    return { ...it, gross, discount: gross - taxable, taxable, tax, total: taxable + tax };
  });
  const taxable = rows.reduce((s, r) => s + r.taxable, 0);
  const tax = rows.reduce((s, r) => s + r.tax, 0);
  const exact = taxable + tax;
  const total = Math.round(exact);
  const byRate = new Map<number, { taxable: number; tax: number }>();
  for (const r of rows) {
    const e = byRate.get(r.gstPct) ?? { taxable: 0, tax: 0 };
    e.taxable += r.taxable;
    e.tax += r.tax;
    byRate.set(r.gstPct, e);
  }
  return { rows, taxable, discount: rows.reduce((s, r) => s + r.discount, 0), tax, cgst: interState ? 0 : tax / 2, sgst: interState ? 0 : tax / 2, igst: interState ? tax : 0, exact, total, roundOff: total - exact, byRate: [...byRate.entries()].sort((a, b) => a[0] - b[0]) };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const twoDigits = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const threeDigits = (n: number) => [n >= 100 && `${ONES[Math.floor(n / 100)]} Hundred`, n % 100 && twoDigits(n % 100)].filter(Boolean).join(' ');

/** Whole rupees in words, Indian style: 1,25,000 → "One Lakh Twenty Five Thousand" */
export function rupeesInWords(amount: number): string {
  let n = Math.round(Math.abs(amount));
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  if (crore) parts.push(`${crore >= 1000 ? rupeesInWords(crore) : threeDigits(crore)} Crore`);
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

export function breakEven(o: { fixed: number; price: number; variable: number; targetProfit?: number }) {
  const contribution = o.price - o.variable;
  const units = contribution > 0 ? o.fixed / contribution : Infinity;
  return {
    contribution,
    ratio: (contribution * 100) / o.price,
    units,
    revenue: units * o.price,
    targetUnits: contribution > 0 ? (o.fixed + (o.targetProfit ?? 0)) / contribution : Infinity,
  };
}

// ---------- Crypto ----------

/** India's tax on virtual digital assets: 30% on gains (no deductions or loss set-off) + 4% cess; 1% TDS on the sale value */
export const VDA_TAX_PCT = 30;
export const VDA_TDS_PCT = 1;

export function cryptoProfit(o: { buyPrice: number; sellPrice: number; qty: number; buyFeePct: number; sellFeePct: number; indiaTax: boolean }) {
  const buyValue = o.buyPrice * o.qty;
  const sellValue = o.sellPrice * o.qty;
  const fees = (buyValue * o.buyFeePct + sellValue * o.sellFeePct) / 100;
  const gain = sellValue - buyValue;
  // Only the cost of acquisition is deductible; fees are not, and losses cannot be set off
  const tax = o.indiaTax ? Math.max(0, gain) * (VDA_TAX_PCT / 100) * 1.04 : 0;
  const tds = o.indiaTax ? (sellValue * VDA_TDS_PCT) / 100 : 0;
  const net = gain - fees - tax;
  return { buyValue, sellValue, fees, gain, tax, tds, net, netPct: (net * 100) / (buyValue + (buyValue * o.buyFeePct) / 100) };
}

/** Rupee-cost averaging over a list of prices: the same amount bought at each price */
export function dcaFromPrices(amount: number, prices: number[], feePct: number) {
  let units = 0;
  const rows = prices.map((price, i) => {
    const bought = (amount * (1 - feePct / 100)) / price;
    units += bought;
    return { period: i + 1, price, bought, units, invested: amount * (i + 1), value: units * price };
  });
  const invested = amount * prices.length;
  const value = units * prices[prices.length - 1];
  return { rows, units, invested, value, averageCost: invested / units, gain: value - invested };
}

export const BTC_UNITS = { btc: 1, mbtc: 1e-3, bits: 1e-6, sats: 1e-8 } as const;
export type BtcUnit = keyof typeof BTC_UNITS;
export const convertBtc = (amount: number, from: BtcUnit) => {
  const btc = amount * BTC_UNITS[from];
  return { btc, mbtc: btc / BTC_UNITS.mbtc, bits: btc / BTC_UNITS.bits, sats: Math.round(btc / BTC_UNITS.sats) };
};

export function miningProfit(o: { hashrateTh: number; powerW: number; electricity: number; poolFeePct: number; networkEh: number; reward: number; btcPrice: number; hardware: number; blocksPerDay?: number }) {
  const share = (o.hashrateTh * 1e12) / (o.networkEh * 1e18);
  const btcPerDay = share * (o.blocksPerDay ?? 144) * o.reward * (1 - o.poolFeePct / 100);
  const revenue = btcPerDay * o.btcPrice;
  const kwh = (o.powerW / 1000) * 24;
  const power = kwh * o.electricity;
  const profit = revenue - power;
  return { btcPerDay, revenue, kwh, power, profit, monthly: profit * 30, yearly: profit * 365, paybackDays: profit > 0 ? o.hardware / profit : Infinity, breakEvenElectricity: kwh ? revenue / kwh : 0 };
}
