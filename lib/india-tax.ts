/**
 * Indian income tax for individuals (FY 2025-26 rules, as announced in Budget 2025): new and old
 * regimes, rebate under section 87A with marginal relief, surcharge with marginal relief and 4% cess.
 * Plus HRA exemption, gratuity, TDS rates and capital gains. Pure functions, unit-tested.
 * Tax law changes every Budget - these tables are the single place to update.
 */

export const TAX_YEAR = 'FY 2025-26 (AY 2026-27)';

type Slab = [upTo: number, rate: number];

export const NEW_REGIME: { slabs: Slab[]; standardDeduction: number; rebateLimit: number; maxRebate: number; surchargeCap: number } = {
  slabs: [
    [400000, 0],
    [800000, 0.05],
    [1200000, 0.1],
    [1600000, 0.15],
    [2000000, 0.2],
    [2400000, 0.25],
    [Infinity, 0.3],
  ],
  standardDeduction: 75000,
  rebateLimit: 1200000,
  maxRebate: 60000,
  surchargeCap: 0.25,
};

export const OLD_REGIME = {
  /** Basic exemption by age: below 60, 60-79, 80 and above */
  exemption: { below60: 250000, senior: 300000, superSenior: 500000 },
  standardDeduction: 50000,
  rebateLimit: 500000,
  maxRebate: 12500,
  surchargeCap: 0.37,
};

const SURCHARGE: [above: number, rate: number][] = [
  [50000000, 0.37],
  [20000000, 0.25],
  [10000000, 0.15],
  [5000000, 0.1],
];

export const CESS = 0.04;

export type AgeGroup = 'below60' | 'senior' | 'superSenior';

function slabTax(income: number, slabs: Slab[]): number {
  let tax = 0;
  let lower = 0;
  for (const [upTo, rate] of slabs) {
    if (income <= lower) break;
    tax += (Math.min(income, upTo) - lower) * rate;
    lower = upTo;
  }
  return tax;
}

function oldSlabs(age: AgeGroup): Slab[] {
  const exempt = OLD_REGIME.exemption[age];
  return [
    [exempt, 0],
    ...(exempt < 500000 ? ([[500000, 0.05]] as Slab[]) : []),
    [1000000, 0.2],
    [Infinity, 0.3],
  ];
}

/** Tax before cess, after 87A rebate (with marginal relief) */
function baseTax(taxable: number, regime: 'new' | 'old', age: AgeGroup): { tax: number; rebate: number } {
  const slabs = regime === 'new' ? NEW_REGIME.slabs : oldSlabs(age);
  const tax = slabTax(taxable, slabs);
  const r = regime === 'new' ? NEW_REGIME : OLD_REGIME;
  if (taxable <= r.rebateLimit) return { tax: Math.max(0, tax - r.maxRebate), rebate: Math.min(tax, r.maxRebate) };
  // New regime marginal relief: tax may not exceed the income above the rebate limit
  if (regime === 'new' && tax > taxable - r.rebateLimit) return { tax: taxable - r.rebateLimit, rebate: tax - (taxable - r.rebateLimit) };
  return { tax, rebate: 0 };
}

function surchargeRate(taxable: number, cap: number) {
  for (const [above, rate] of SURCHARGE) if (taxable > above) return { rate: Math.min(rate, cap), threshold: above };
  return { rate: 0, threshold: 0 };
}

export interface TaxResult {
  taxable: number;
  slabTax: number;
  rebate: number;
  surcharge: number;
  cess: number;
  total: number;
  effectiveRate: number;
  slabs: { band: string; rate: number; tax: number }[];
}

export function incomeTax(taxableIncome: number, regime: 'new' | 'old', age: AgeGroup = 'below60'): TaxResult {
  const taxable = Math.max(0, Math.floor(taxableIncome / 10) * 10);
  const { tax, rebate } = baseTax(taxable, regime, age);
  const cap = regime === 'new' ? NEW_REGIME.surchargeCap : OLD_REGIME.surchargeCap;
  const sc = surchargeRate(taxable, cap);
  let surcharge = tax * sc.rate;
  if (sc.rate) {
    // Marginal relief: tax + surcharge may not rise by more than the income above the threshold
    const atThreshold = baseTax(sc.threshold, regime, age).tax * (1 + surchargeRate(sc.threshold, cap).rate);
    const limit = atThreshold + (taxable - sc.threshold);
    if (tax + surcharge > limit) surcharge = Math.max(0, limit - tax);
  }
  const cess = (tax + surcharge) * CESS;
  const total = Math.round(tax + surcharge + cess);
  const slabList = regime === 'new' ? NEW_REGIME.slabs : oldSlabs(age);
  let lower = 0;
  const slabs = slabList.map(([upTo, rate]) => {
    const part = Math.max(0, Math.min(taxable, upTo) - lower);
    const band = `${lower.toLocaleString('en-IN')} - ${upTo === Infinity ? 'above' : upTo.toLocaleString('en-IN')}`;
    lower = upTo;
    return { band, rate, tax: part * rate };
  });
  return { taxable, slabTax: slabTax(taxable, slabList), rebate, surcharge, cess, total, effectiveRate: taxable ? (total / taxable) * 100 : 0, slabs };
}

export interface SalaryIncome {
  salary: number;
  otherIncome?: number;
  age?: AgeGroup;
  /** Old regime only */
  deductions80C?: number;
  deductions80D?: number;
  hraExemption?: number;
  homeLoanInterest?: number;
  nps80CCD1B?: number;
  otherDeductions?: number;
  /** Allowed in both regimes */
  employerNps?: number;
}

/** Taxable income under each regime from salary and deductions */
export function taxableIncome(o: SalaryIncome, regime: 'new' | 'old'): { taxable: number; deductions: number } {
  const salary = Math.max(0, o.salary);
  const sd = salary > 0 ? Math.min(salary, regime === 'new' ? NEW_REGIME.standardDeduction : OLD_REGIME.standardDeduction) : 0;
  let deductions = sd + (o.employerNps ?? 0);
  if (regime === 'old') {
    deductions +=
      Math.min(o.deductions80C ?? 0, 150000) +
      (o.deductions80D ?? 0) +
      (o.hraExemption ?? 0) +
      Math.min(o.homeLoanInterest ?? 0, 200000) +
      Math.min(o.nps80CCD1B ?? 0, 50000) +
      (o.otherDeductions ?? 0);
  }
  return { taxable: Math.max(0, salary + (o.otherIncome ?? 0) - deductions), deductions };
}

/** HRA exemption: the least of actual HRA, rent − 10% of salary, and 50% (metro) or 40% of salary */
export function hraExemption(o: { basicDa: number; hra: number; rent: number; metro: boolean }) {
  const parts = {
    'Actual HRA received': o.hra,
    'Rent paid minus 10% of basic + DA': Math.max(0, o.rent - 0.1 * o.basicDa),
    [`${o.metro ? '50' : '40'}% of basic + DA`]: (o.metro ? 0.5 : 0.4) * o.basicDa,
  };
  const exempt = Math.min(...Object.values(parts));
  return { exempt, taxable: o.hra - exempt, parts };
}

/** Gratuity under the Payment of Gratuity Act: last salary × 15 × years ÷ 26 (÷ 30 if not covered) */
export const GRATUITY_TAX_FREE_LIMIT = 2000000;
export function gratuity(o: { lastSalary: number; years: number; months: number; covered: boolean }) {
  // Covered: more than 6 months counts as a full year. Not covered: only completed years count
  const years = o.covered ? o.years + (o.months > 6 ? 1 : 0) : o.years;
  const amount = (o.lastSalary * 15 * years) / (o.covered ? 26 : 30);
  return { amount, years, eligible: o.years >= 5, taxFree: Math.min(amount, GRATUITY_TAX_FREE_LIMIT) };
}

export interface TdsRule {
  section: string;
  label: string;
  rate: number;
  /** TDS applies only above this amount */
  threshold: number;
  thresholdNote: string;
  rateNote?: string;
}

/** Common TDS sections for resident payees, FY 2025-26 */
export const TDS_RULES: Record<string, TdsRule> = {
  fd: { section: '194A', label: 'Interest on bank / post office deposits', rate: 10, threshold: 50000, thresholdNote: '₹50,000 a year per bank (₹1,00,000 for senior citizens)' },
  'fd-senior': { section: '194A', label: 'Interest on deposits - senior citizen', rate: 10, threshold: 100000, thresholdNote: '₹1,00,000 a year per bank' },
  rent: { section: '194I', label: 'Rent of land, building or furniture', rate: 10, threshold: 600000, thresholdNote: '₹50,000 a month (₹6,00,000 a year)' },
  'rent-machinery': { section: '194I', label: 'Rent of plant & machinery', rate: 2, threshold: 600000, thresholdNote: '₹50,000 a month' },
  'rent-individual': { section: '194IB', label: 'Rent paid by individuals/HUF not under audit', rate: 2, threshold: 600000, thresholdNote: 'Rent above ₹50,000 a month' },
  professional: { section: '194J', label: 'Professional fees', rate: 10, threshold: 50000, thresholdNote: '₹50,000 a year' },
  technical: { section: '194J', label: 'Fees for technical services / call centres', rate: 2, threshold: 50000, thresholdNote: '₹50,000 a year' },
  'contractor-individual': { section: '194C', label: 'Contractor - individual/HUF', rate: 1, threshold: 30000, thresholdNote: '₹30,000 per payment or ₹1,00,000 a year' },
  'contractor-company': { section: '194C', label: 'Contractor - company/firm', rate: 2, threshold: 30000, thresholdNote: '₹30,000 per payment or ₹1,00,000 a year' },
  commission: { section: '194H', label: 'Commission or brokerage', rate: 2, threshold: 20000, thresholdNote: '₹20,000 a year' },
  dividend: { section: '194', label: 'Dividends', rate: 10, threshold: 10000, thresholdNote: '₹10,000 a year' },
  property: { section: '194IA', label: 'Purchase of immovable property', rate: 1, threshold: 5000000, thresholdNote: 'Property worth ₹50 lakh or more', rateNote: 'On the full sale price' },
};
export const TDS_NO_PAN_RATE = 20;

/** Cost Inflation Index (base year 2001-02 = 100), for indexed long-term capital gains */
export const CII: Record<number, number> = {
  2001: 100, 2002: 105, 2003: 109, 2004: 113, 2005: 117, 2006: 122, 2007: 129, 2008: 137, 2009: 148, 2010: 167, 2011: 184, 2012: 200,
  2013: 220, 2014: 240, 2015: 254, 2016: 264, 2017: 272, 2018: 280, 2019: 289, 2020: 301, 2021: 317, 2022: 331, 2023: 348, 2024: 363, 2025: 376,
};

export type AssetType = 'equity' | 'debt' | 'property' | 'gold';

/**
 * Capital gains tax on sales after 23 July 2024: listed equity/equity funds (12 months; STCG 20%, LTCG 12.5% above
 * ₹1.25 lakh), property and gold/other (24 months; LTCG 12.5%, or 20% with indexation for property bought before
 * 23 July 2024), debt funds bought after 1 April 2023 (always at slab rate).
 */
export function capitalGains(o: { asset: AssetType; buy: number; sell: number; costs?: number; monthsHeld: number; slabRatePct: number; buyFy?: number; sellFy?: number; boughtBefore2024July?: boolean; exemptionUsed?: number }) {
  const gain = o.sell - o.buy - (o.costs ?? 0);
  const longTermMonths = o.asset === 'equity' ? 12 : 24;
  const isLong = o.asset !== 'debt' && o.monthsHeld > longTermMonths;
  const notes: string[] = [];
  let tax = 0;
  let rate = 0;
  let taxableGain = Math.max(0, gain);
  let indexed: { gain: number; tax: number } | null = null;
  if (gain <= 0) return { gain, isLong, taxableGain: 0, rate: 0, tax: 0, cess: 0, total: 0, indexed, notes: ['There is no gain, so no tax. A capital loss can be carried forward for 8 years to set off against future gains.'] };
  if (o.asset === 'equity') {
    if (isLong) {
      const exemption = Math.max(0, 125000 - (o.exemptionUsed ?? 0));
      taxableGain = Math.max(0, gain - exemption);
      rate = 12.5;
      notes.push(`The first ₹1,25,000 of long-term gains from equity each year is tax-free${o.exemptionUsed ? ` (₹${(o.exemptionUsed).toLocaleString('en-IN')} already used)` : ''}.`);
    } else rate = 20;
  } else if (o.asset === 'debt') {
    rate = o.slabRatePct;
    notes.push('Debt fund units bought after 1 April 2023 are taxed at your slab rate however long you hold them.');
  } else if (isLong) {
    rate = 12.5;
    if (o.asset === 'property' && o.boughtBefore2024July && o.buyFy && o.sellFy && CII[o.buyFy] && CII[o.sellFy]) {
      const indexedCost = (o.buy + (o.costs ?? 0)) * (CII[o.sellFy] / CII[o.buyFy]);
      const g = Math.max(0, o.sell - indexedCost);
      indexed = { gain: g, tax: g * 0.2 };
      notes.push('For property bought before 23 July 2024, residents may pay the lower of 12.5% without indexation or 20% with indexation.');
    }
  } else rate = o.slabRatePct;
  tax = (taxableGain * rate) / 100;
  if (indexed && indexed.tax < tax) {
    tax = indexed.tax;
    rate = 20;
    taxableGain = indexed.gain;
    notes.push('20% with indexation is lower here, so it is used.');
  }
  const cess = tax * CESS;
  return { gain, isLong, taxableGain, rate, tax, cess, total: tax + cess, indexed, notes };
}
