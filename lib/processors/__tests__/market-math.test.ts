import { describe, expect, it } from 'vitest';
import {
  STAMP_DUTY,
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
} from '@/lib/market-math';

describe('Stock market maths', () => {
  it('adds up delivery and intraday charges', () => {
    const d = tradeCharges({ segment: 'delivery', buy: 1000, sell: 1100, qty: 100, brokeragePct: 0.03, brokerageCap: 20, freeDelivery: true, dpCharge: 15.93 });
    expect(d.brokerage).toBe(0);
    expect(d.stt).toBe(210);
    expect(d.stamp).toBe(15);
    expect(d.total).toBeCloseTo(248.537, 2);
    expect(d.net).toBeCloseTo(9751.46, 1);
    const i = tradeCharges({ segment: 'intraday', buy: 1000, sell: 1100, qty: 100, brokeragePct: 0.03, brokerageCap: 20, freeDelivery: true, dpCharge: 15.93 });
    expect(i.brokerage).toBe(40);
    expect(i.stt).toBe(28);
    expect(i.dp).toBe(0);
    expect(i.total).toBeCloseTo(85.807, 2);
  });

  it('values a business with DCF and the Graham formula', () => {
    // With one growth rate throughout, DCF equals the Gordon growth model: FCF × (1 + g) ÷ (d − g)
    expect(dcf({ fcf: 100, growth1: 5, growth2: 5, terminal: 5, discount: 10, shares: 1 }).equity).toBeCloseTo(2100, 6);
    expect(dcf({ fcf: 100, growth1: 5, growth2: 5, terminal: 5, discount: 10, shares: 10, netDebt: 100 }).perShare).toBeCloseTo(200, 6);
    expect(grahamValue(50, 10, 7.5)).toBeCloseTo(836, 6);
  });

  it('works out option payoffs at expiry', () => {
    const call = { type: 'call', side: 'buy', strike: 100, premium: 5, qty: 50 } as const;
    expect(optionPnl(call, 120)).toBe(750);
    expect(optionPnl(call, 90)).toBe(-250);
    expect(optionSummary(call)).toMatchObject({ breakEven: 105, maxLoss: 250, maxProfit: Infinity });
    const shortPut = { type: 'put', side: 'sell', strike: 100, premium: 4, qty: 1 } as const;
    expect(optionPnl(shortPut, 90)).toBe(-6);
    expect(optionSummary(shortPut)).toMatchObject({ breakEven: 96, maxProfit: 4, maxLoss: 96 });
  });

  it('sizes positions and rates risk against reward', () => {
    expect(positionSize({ account: 500000, riskPct: 1, entry: 200, stop: 190 })).toMatchObject({ riskAmount: 5000, shares: 500, positionValue: 100000, shareOfAccount: 20 });
    expect(riskReward({ entry: 100, stop: 95, target: 115 })).toMatchObject({ long: true, valid: true, ratio: 3, breakEvenWinRate: 25 });
    expect(riskReward({ entry: 100, stop: 105, target: 90 })).toMatchObject({ long: false, valid: true, ratio: 2 });
  });

  it('totals a portfolio', () => {
    const p = portfolioReturn([{ name: 'A', invested: 100000, current: 150000 }, { name: 'B', invested: 100000, current: 50000 }]);
    expect(p.returnPct).toBe(0);
    expect(p.rows[0].weight).toBe(75);
  });
});

describe('Real estate maths', () => {
  it('compares renting with buying', () => {
    const r = rentVsBuy({ price: 10000000, downPct: 20, rate: 8.5, tenureYears: 20, buyCostsPct: 7, maintenancePct: 0.5, appreciation: 5, rent: 25000, rentIncrease: 5, investReturn: 10, years: 20 });
    expect(r.rows).toHaveLength(20);
    expect(r.balance).toBeCloseTo(0, 0);
    expect(r.homeValue).toBeCloseTo(10000000 * 1.05 ** 20, 0);
    // With no loan, no costs and no rent, buying simply holds the home and renting holds the cash
    const flat = rentVsBuy({ price: 100, downPct: 100, rate: 0, tenureYears: 1, buyCostsPct: 0, maintenancePct: 0, appreciation: 0, rent: 0, rentIncrease: 0, investReturn: 0, years: 2 });
    expect(flat.buyerWealth).toBe(100);
    expect(flat.renterWealth).toBe(100);
  });

  it('finds rental yield', () => {
    const y = rentalYield({ price: 10000000, rent: 30000, vacancyMonths: 1, maintenance: 36000, propertyTax: 10000, otherCosts: 0 });
    expect(y.grossYield).toBeCloseTo(3.6, 6);
    expect(y.net).toBe(284000);
    expect(y.netYield).toBeCloseTo(2.84, 6);
  });

  it('applies state stamp duty rules', () => {
    expect(stampDuty(10000000, STAMP_DUTY.delhi, 'female')).toMatchObject({ stamp: 400000, registration: 100000, total: 500000 });
    expect(stampDuty(10000000, STAMP_DUTY.maharashtra, 'male')).toMatchObject({ stamp: 600000, registration: 30000 });
    expect(stampDuty(15000000, STAMP_DUTY['west-bengal'], 'male').stampPct).toBe(7);
    expect(stampDuty(5000000, STAMP_DUTY.gujarat, 'female').registration).toBe(0);
  });
});

describe('E-commerce maths', () => {
  it('works out marketplace fees, settlement and profit', () => {
    const m = marketplaceFees({ price: 1180, gstPct: 18, cost: 500, commissionPct: 10, fixedFee: 20, shipping: 60, collectionPct: 2, claimFeeGst: true, tcsPct: 0.5, tdsPct: 0.1 });
    expect(m.taxable).toBeCloseTo(1000, 6);
    expect(m.fees).toBeCloseTo(221.6, 6);
    expect(m.settlement).toBeCloseTo(912.512, 6);
    expect(m.profit).toBeCloseTo(278.4, 6);
  });

  it('prices a product for a target margin', () => {
    const p = sellingPrice({ cost: 500, mode: 'margin', target: 20, feePct: 15, fixedFee: 30, gstPct: 18 });
    expect(p.net).toBeCloseTo(815.3846, 3);
    expect(p.margin).toBeCloseTo(20, 6);
    expect(p.list).toBeCloseTo(962.1538, 3);
  });

  it('charges shipping on the volumetric weight', () => {
    const s = shippingCost({ length: 30, width: 20, height: 15, weight: 1.2, divisor: 5000, slab: 0.5, firstRate: 40, extraRate: 30, fuelPct: 10, cod: false, codFlat: 40, codPct: 2, orderValue: 1000, gstPct: 18 });
    expect(s.chargeable).toBeCloseTo(1.8, 6);
    expect(s.slabs).toBe(4);
    expect(s.total).toBeCloseTo(168.74, 6);
  });

  it('pays tiered commission', () => {
    const tiers = [{ upTo: 500000, rate: 5 }, { upTo: 1000000, rate: 7 }, { upTo: Infinity, rate: 10 }];
    expect(tieredCommission(800000, tiers, 'marginal').commission).toBe(46000);
    expect(tieredCommission(800000, tiers, 'whole').commission).toBe(56000);
  });

  it('builds a GST invoice and writes the total in words', () => {
    const inv = gstInvoice([{ name: 'A', qty: 2, rate: 500, gstPct: 18 }, { name: 'B', qty: 1, rate: 1000, gstPct: 12 }], 10, false);
    expect(inv.taxable).toBe(1800);
    expect(inv.tax).toBeCloseTo(270, 6);
    expect(inv.cgst).toBeCloseTo(135, 6);
    expect(inv.total).toBe(2070);
    expect(rupeesInWords(125000)).toBe('One Lakh Twenty Five Thousand');
    expect(rupeesInWords(102345678)).toBe('Ten Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight');
  });

  it('finds the break-even point', () => {
    expect(breakEven({ fixed: 100000, price: 500, variable: 300, targetProfit: 50000 })).toMatchObject({ units: 500, revenue: 250000, ratio: 40, targetUnits: 750 });
  });
});

describe('Crypto maths', () => {
  it('taxes crypto gains at 30% plus cess', () => {
    const c = cryptoProfit({ buyPrice: 50000, sellPrice: 60000, qty: 1, buyFeePct: 0.1, sellFeePct: 0.1, indiaTax: true });
    expect(c.fees).toBeCloseTo(110, 6);
    expect(c.tax).toBeCloseTo(3120, 6);
    expect(c.tds).toBe(600);
    expect(c.net).toBeCloseTo(6770, 6);
  });

  it('averages the cost of regular purchases', () => {
    expect(dcaFromPrices(1000, [100, 50, 100], 0)).toMatchObject({ units: 40, invested: 3000, value: 4000, averageCost: 75 });
  });

  it('converts bitcoin units and estimates mining income', () => {
    expect(convertBtc(0.005, 'btc')).toMatchObject({ sats: 500000, mbtc: 5 });
    expect(convertBtc(250000, 'sats').btc).toBeCloseTo(0.0025, 12);
    const m = miningProfit({ hashrateTh: 200, powerW: 3500, electricity: 8, poolFeePct: 2, networkEh: 1000, reward: 3.125, btcPrice: 9000000, hardware: 400000 });
    expect(m.btcPerDay).toBeCloseTo(8.82e-5, 10);
    expect(m.power).toBe(672);
    expect(m.profit).toBeCloseTo(121.8, 6);
  });
});
