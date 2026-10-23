/**
 * Sub-categories inside the Calculators category (processorConfig.group), in display order.
 * Groups without calculators yet are simply not shown on the hub.
 */

export interface CalculatorGroup {
  slug: string;
  name: string;
  description: string;
  /** lucide icon name, mapped in components/calculators/GroupIcon */
  icon: string;
}

export const CALCULATOR_GROUPS: CalculatorGroup[] = [
  { slug: 'finance', name: 'Loans & Interest', description: 'EMI, interest and loan repayment', icon: 'landmark' },
  { slug: 'investment', name: 'Investment', description: 'SIP, lumpsum, CAGR and returns', icon: 'trending-up' },
  { slug: 'savings-schemes', name: 'Savings & Government Schemes', description: 'FD, RD, PPF, EPF, NPS and more', icon: 'piggy-bank' },
  { slug: 'tax-salary', name: 'Tax & Salary', description: 'Income tax, HRA, CTC and gratuity', icon: 'receipt' },
  { slug: 'retirement', name: 'Retirement & Goals', description: 'Corpus, pension and FIRE planning', icon: 'sunset' },
  { slug: 'personal-finance', name: 'Personal Finance', description: 'Budget, net worth and savings goals', icon: 'wallet' },
  { slug: 'insurance', name: 'Insurance', description: 'Term cover and ULIP returns', icon: 'shield' },
  { slug: 'stock-market', name: 'Stock Market', description: 'Brokerage, P/E, options and risk', icon: 'candlestick-chart' },
  { slug: 'real-estate', name: 'Real Estate', description: 'Rent vs buy, rental yield, stamp duty', icon: 'home' },
  { slug: 'shopping-business', name: 'Shopping & Business', description: 'Discounts, GST invoices, margins and fees', icon: 'shopping-cart' },
  { slug: 'crypto', name: 'Crypto', description: 'Profit, tax, SIP and mining', icon: 'bitcoin' },
  { slug: 'health', name: 'Health & Fitness', description: 'BMI, calories and fitness', icon: 'heart-pulse' },
  { slug: 'pregnancy', name: 'Pregnancy', description: 'Due date, ovulation and cycles', icon: 'baby' },
  { slug: 'math', name: 'Math & Statistics', description: 'Percentages, averages and algebra', icon: 'sigma' },
  { slug: 'date-time', name: 'Date & Time', description: 'Age, dates and working hours', icon: 'calendar-clock' },
  { slug: 'education', name: 'Education', description: 'GPA, CGPA and marks', icon: 'graduation-cap' },
  { slug: 'automobile', name: 'Car & Travel', description: 'Fuel, mileage and depreciation', icon: 'car' },
  { slug: 'construction', name: 'Home & Construction', description: 'Concrete, bricks, tiles, paint and AC size', icon: 'hammer' },
  { slug: 'energy', name: 'Energy & Environment', description: 'EV, solar and carbon footprint', icon: 'leaf' },
  { slug: 'electrical', name: 'Electrical', description: 'Watts, amps, Ohm\'s law and inverters', icon: 'zap' },
  { slug: 'logistics', name: 'Logistics', description: 'Volumetric weight, CBM and trucks', icon: 'truck' },
  { slug: 'agriculture', name: 'Agriculture', description: 'Crop yield, seed, fertilizer and drip', icon: 'sprout' },
  { slug: 'science', name: 'Science', description: 'Speed, density, molarity and molar mass', icon: 'flask' },
  { slug: 'everyday', name: 'Everyday', description: 'Tips, bill splitting and more', icon: 'sparkles' },
];

export const groupBySlug = (slug?: string) => CALCULATOR_GROUPS.find((g) => g.slug === slug);
