import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import {
  CONTAINERS,
  EMISSION,
  FERTILIZER,
  IDV_SCHEDULE,
  SQM_PER,
  ampsFromWatts,
  carValue,
  carbonFootprint,
  dripPlan,
  evCharge,
  evVsPetrol,
  fertilizerPlan,
  idvDepreciation,
  inverterBackup,
  loveScore,
  ohmsLaw,
  parseSlabs,
  seedRate,
  shipmentVolume,
  slabCharge,
  solarPlan,
  splitByWeights,
  tripCost,
  trucksNeeded,
  wattsFromAmps,
  weddingPlan,
  type AreaUnit,
  type Box,
  type Circuit,
} from '@/lib/practical-math';

/**
 * Car, energy, electrical, logistics, agriculture and everyday calculators (Batch C7). Browser-side.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = 0, max = 1e13) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const f = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const mo = (c: Currency, d = 0) => (v: number) => formatMoney(v, c, d);
const inr = (v: number) => formatMoney(v, 'INR', 0);
const areaUnit = z.enum(['acre', 'hectare', 'guntha']).optional().default('acre');
const AREA_LABEL: Record<AreaUnit, string> = { acre: 'acres', hectare: 'hectares', guntha: 'guntha' };

function lines(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export const processors: ProcessorMap = {
  // ---------- Car & travel ----------
  'fuel-cost-calculator': defineProcessor(
    z.object({ km: n(0.1, 1e6, 'the distance'), kmPerL: n(0.1, 200, 'the mileage'), price: n(0.01, 1e5, 'the fuel price'), roundTrip: bool(false), people: opt(1, 100), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 2);
      const d = o.km * (o.roundTrip ? 2 : 1);
      const litres = d / o.kmPerL;
      const cost = litres * o.price;
      const people = Math.round(o.people ?? 1);
      return {
        result: `Fuel costs ${m(cost)} for ${f(d)} km`,
        stats: { 'Fuel cost': m(cost), 'Fuel needed': `${f(litres)} litres`, 'Cost per km': m(cost / d), ...(people > 1 ? { 'Per person': m(cost / people) } : {}), 'If you drive this every day (30 days)': m(cost * 30) },
        steps: [`Distance = ${f(o.km)} km${o.roundTrip ? ' × 2 (round trip)' : ''} = ${f(d)} km`, `Fuel = ${f(d)} ÷ ${o.kmPerL} km/l = ${f(litres)} l`, `Cost = ${f(litres)} l × ${m(o.price)} = ${m(cost)}`],
        table: table(['Mileage', 'Fuel', 'Cost'], [0.75, 1, 1.25].map((k) => [`${f(o.kmPerL * k, 1)} km/l`, `${f(d / (o.kmPerL * k))} l`, m((d / (o.kmPerL * k)) * o.price)])),
      };
    }
  ),

  'mileage-calculator': defineProcessor(
    z.object({ km: n(0.1, 1e6, 'the distance driven'), litres: n(0.01, 1e5, 'the fuel used'), price: opt(0, 1e5), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 2);
      const kmpl = o.km / o.litres;
      return {
        result: `Mileage ${f(kmpl)} km/l`,
        stats: { Mileage: `${f(kmpl)} km/l`, 'Litres per 100 km': f((o.litres * 100) / o.km), 'Miles per gallon (US)': f(kmpl * 2.352145), 'Miles per gallon (UK)': f(kmpl * 2.824809), ...(o.price ? { 'Cost per km': m((o.litres * o.price) / o.km), 'Cost of this fill': m(o.litres * o.price) } : {}) },
        steps: ['Fill the tank full, note the odometer, drive, then fill full again', `Mileage = km driven ÷ litres to refill = ${f(o.km)} ÷ ${f(o.litres)} = ${f(kmpl)} km/l`],
        note: 'Real-world mileage is usually 15-30% below the ARAI-certified figure because of traffic, AC use and driving style.',
      };
    }
  ),

  'car-depreciation-calculator': defineProcessor(
    z.object({ price: n(1, 1e10, 'the price'), age: n(0, 50, 'the age'), rate: opt(0, 60), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const rate = o.rate ?? 15;
      const rows = carValue(o.price, rate, Math.max(o.age, 8));
      const market = o.price * (1 - rate / 100) ** o.age;
      const idv = idvDepreciation(o.age);
      return {
        result: `Worth about ${m(market)} after ${f(o.age, 1)} years`,
        stats: { 'Estimated market value': m(market), 'Lost to depreciation': m(o.price - market), 'Value kept': `${f((market * 100) / o.price, 1)}%`, ...(idv !== null ? { 'Insurance IDV (IRDAI schedule)': `${m(o.price * (1 - idv / 100))} (−${idv}%)` } : { 'Insurance IDV': 'Agreed with the insurer (over 5 years old)' }) },
        steps: [`Market value = price × (1 − ${rate}%)^years = ${m(o.price)} × ${f((1 - rate / 100) ** o.age, 4)} = ${m(market)}`, idv !== null ? `IDV uses the IRDAI table: ${idv}% for a car this age` : 'Cars over 5 years old have an IDV agreed between owner and insurer'],
        table: table(['Year', 'Market value', 'IDV depreciation'], rows.map((r) => [r.year, m(r.value), r.year === 0 ? '5%' : `${idvDepreciation(r.year) ?? '-'}${idvDepreciation(r.year) !== null ? '%' : ''}`])),
        chart: { type: 'line', labels: rows.map((r) => String(r.year)), series: [{ name: 'Value', values: rows.map((r) => r.value) }], format: 'money', xTitle: 'Years' },
        note: `IRDAI IDV schedule: ${IDV_SCHEDULE.map(([, p, l]) => `${l.toLowerCase()} ${p}%`).join(', ')}. Market prices depend on brand, condition and kilometres driven.`,
      };
    }
  ),

  'road-trip-cost-calculator': defineProcessor(
    z.object({ km: n(1, 1e5, 'the distance'), kmPerL: n(0.1, 200, 'the mileage'), price: n(0.01, 1e5, 'the fuel price'), roundTrip: bool(true), tolls: opt(0), parking: opt(0), perDay: opt(0), days: opt(0, 365), people: opt(1, 100), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const t = tripCost({ km: o.km, kmPerL: o.kmPerL, fuelPrice: o.price, roundTrip: o.roundTrip, tolls: o.tolls ?? 0, parking: o.parking ?? 0, perDay: o.perDay ?? 0, days: o.days ?? 1, people: o.people ?? 1 });
      const tolls = (o.tolls ?? 0) * (o.roundTrip ? 2 : 1);
      return {
        result: `Trip costs ${m(t.total)} - ${m(t.perPerson)} each`,
        stats: { 'Total trip cost': m(t.total), 'Per person': m(t.perPerson), Fuel: m(t.fuel), 'Tolls, parking and stay': m(t.other), 'Cost per km': mo(o.currency as Currency, 2)(t.perKm) },
        steps: [`Distance ${f(t.distance)} km ÷ ${o.kmPerL} km/l = ${f(t.litres)} l of fuel = ${m(t.fuel)}`, `Tolls ${m(tolls)} + parking ${m(o.parking ?? 0)} + ${o.days ?? 1} day${(o.days ?? 1) === 1 ? '' : 's'} × ${m(o.perDay ?? 0)} = ${m(t.other)}`, `Split between ${Math.round(o.people ?? 1)}: ${m(t.perPerson)} each`],
        chart: { type: 'donut', items: [{ label: 'Fuel', value: t.fuel }, { label: 'Tolls', value: tolls }, { label: 'Parking', value: o.parking ?? 0 }, { label: 'Food and stay', value: (o.perDay ?? 0) * (o.days ?? 1) }].filter((i) => i.value > 0), format: 'money' },
        note: 'Check FASTag toll charges for your route on the NHAI website or a maps app.',
      };
    }
  ),

  'ev-charging-cost-calculator': defineProcessor(
    z.object({ battery: n(1, 500, 'the battery size'), from: n(0, 100, 'the starting charge'), to: n(1, 100, 'the target charge'), tariff: n(0, 1e4, 'the electricity price'), efficiency: opt(50, 100), kmPerKwh: opt(0.5, 100), currency: currencyField }),
    (o) => {
      if (o.to <= o.from) throw new ToolError('The target charge must be higher than the starting charge', 'INVALID_INPUT');
      const m = mo(o.currency as Currency, 2);
      const c = evCharge({ batteryKwh: o.battery, fromPct: o.from, toPct: o.to, tariff: o.tariff, efficiencyPct: o.efficiency ?? 90, kmPerKwh: o.kmPerKwh ?? 6.5 });
      return {
        result: `Charging costs ${m(c.cost)}`,
        stats: { 'Charging cost': m(c.cost), 'Energy into the battery': `${f(c.energy)} kWh`, 'Units from the meter': `${f(c.fromGrid)} kWh`, 'Range added': `${f(c.range, 0)} km`, 'Cost per km': m(c.perKm) },
        steps: [`Energy = ${o.battery} kWh × (${o.to}% − ${o.from}%) = ${f(c.energy)} kWh`, `Charging losses: ÷ ${o.efficiency ?? 90}% = ${f(c.fromGrid)} kWh from the grid`, `Cost = ${f(c.fromGrid)} × ${m(o.tariff)} = ${m(c.cost)}`],
        table: table(['Where you charge', 'Typical price per kWh', 'This charge'], [['Home', m(o.tariff), m(c.cost)], ['Public AC charger', m(o.tariff * 2), m(c.cost * 2)], ['Public DC fast charger', m(o.tariff * 2.5), m(c.cost * 2.5)]]),
        note: 'Public charger prices are shown as rough multiples of your home tariff - check the charging app for actual rates.',
      };
    }
  ),

  // ---------- Energy ----------
  'ev-vs-petrol-calculator': defineProcessor(
    z.object({ evPrice: n(0, 1e9, 'the EV price'), petrolPrice: n(0, 1e9, 'the petrol car price'), kmPerYear: n(100, 1e6, 'km per year'), kmPerL: n(1, 100, 'the petrol mileage'), fuelPrice: n(0, 1e4, 'the fuel price'), kmPerKwh: n(0.5, 20, 'the EV efficiency'), tariff: n(0, 1e4, 'the electricity price'), evService: opt(0), petrolService: opt(0), years: opt(1, 30), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const years = Math.round(o.years ?? 8);
      const e = evVsPetrol({ evPrice: o.evPrice, petrolPrice: o.petrolPrice, kmPerYear: o.kmPerYear, kmPerL: o.kmPerL, fuelPrice: o.fuelPrice, kmPerKwh: o.kmPerKwh, tariff: o.tariff, evService: o.evService ?? 0, petrolService: o.petrolService ?? 0, years });
      return {
        result: e.saving >= 0 ? `The EV saves ${m(e.saving)} over ${years} years` : `The petrol car is ${m(-e.saving)} cheaper over ${years} years`,
        stats: { [`${e.saving >= 0 ? 'EV saves' : 'Petrol saves'} over ${years} years`]: m(Math.abs(e.saving)), 'Running cost saved per year': m(e.yearly), 'Extra price of the EV paid back in': Number.isFinite(e.breakEven) ? `${f(e.breakEven, 1)} years` : 'Never at these numbers', 'Petrol cost per km': mo(o.currency as Currency, 2)(e.petrolPerKm), 'EV cost per km': mo(o.currency as Currency, 2)(e.evPerKm) },
        steps: [`Petrol: ${f(o.kmPerYear, 0)} km ÷ ${o.kmPerL} km/l × ${m(o.fuelPrice)} + service = ${m(e.petrolRun)} a year`, `EV: ${f(o.kmPerYear, 0)} km ÷ ${o.kmPerKwh} km/kWh × ${m(o.tariff)} + service = ${m(e.evRun)} a year`, `Price gap ${m(e.extra)} ÷ yearly saving ${m(e.yearly)} = ${Number.isFinite(e.breakEven) ? `${f(e.breakEven, 1)} years` : 'no payback'}`],
        table: table(['Year', 'EV total cost', 'Petrol total cost'], e.rows.map((r) => [r.year, m(r.ev), m(r.petrol)])),
        chart: { type: 'line', labels: e.rows.map((r) => String(r.year)), series: [{ name: 'EV', values: e.rows.map((r) => r.ev) }, { name: 'Petrol', values: e.rows.map((r) => r.petrol) }], format: 'money', xTitle: 'Years' },
        note: 'Insurance, battery replacement, resale value and financing are not included. Driving more kilometres makes the EV pay back faster.',
      };
    }
  ),

  'solar-rooftop-calculator': defineProcessor(
    z.object({ monthlyUnits: n(10, 1e6, 'your monthly units'), sunHours: opt(2, 8), panelWatt: opt(100, 1000), costPerKw: n(0, 1e7, 'the cost per kW'), tariff: n(0, 1e4, 'the electricity tariff'), subsidy: bool(true), tariffRise: opt(0, 20) }),
    (o) => {
      const s = solarPlan({ monthlyUnits: o.monthlyUnits, sunHours: o.sunHours ?? 5, panelWatt: o.panelWatt ?? 540, costPerKw: o.costPerKw, tariff: o.tariff, subsidy: o.subsidy, tariffRise: o.tariffRise ?? 2 });
      return {
        result: `A ${f(s.installedKw)} kW system costs ${inr(s.net)} after subsidy and pays back in ${Number.isFinite(s.payback) ? `${f(s.payback, 1)} years` : 'over 25 years'}`,
        stats: { 'System size': `${f(s.installedKw)} kW`, Panels: `${s.panels} × ${o.panelWatt ?? 540} W`, 'Cost after subsidy': inr(s.net), 'PM Surya Ghar subsidy': inr(s.subsidy), 'Units generated a year': `${f(s.yearlyUnits, 0)} kWh`, 'Saving in year 1': inr(s.firstYearSaving), Payback: Number.isFinite(s.payback) ? `${f(s.payback, 1)} years` : 'Over 25 years', '25-year saving': inr(s.lifetimeSaving), 'Roof area needed': `about ${f(s.roofSqft, 0)} sq ft` },
        steps: [`Daily need = ${o.monthlyUnits} units ÷ 30 = ${f(o.monthlyUnits / 30)} kWh`, `Size = daily need ÷ (${o.sunHours ?? 5} sun hours × 80% after losses) = ${f(s.kw)} kW → ${s.panels} panels = ${f(s.installedKw)} kW`, `Cost ${inr(s.cost)} − subsidy ${inr(s.subsidy)} = ${inr(s.net)}`, `Payback when savings (tariff rising ${o.tariffRise ?? 2}% a year) cover the cost`],
        table: table(['Year', 'Saving', 'Total saved'], s.rows.filter((r) => r.year <= 5 || r.year % 5 === 0).map((r) => [r.year, inr(r.saving), inr(r.cumulative)])),
        chart: { type: 'line', labels: s.rows.map((r) => String(r.year)), series: [{ name: 'Total saved', values: s.rows.map((r) => r.cumulative) }, { name: 'Cost after subsidy', values: s.rows.map(() => s.net) }], format: 'money', xTitle: 'Years' },
        note: 'PM Surya Ghar subsidy for homes: ₹30,000 per kW up to 2 kW plus ₹18,000 for the 3rd kW (maximum ₹78,000). Apply through pmsuryaghar.gov.in with an empanelled vendor. Some states add their own subsidy.',
      };
    }
  ),

  'electricity-bill-calculator': defineProcessor(
    z.object({ appliances: optionalText(), units: opt(0, 1e7), slabs: z.string().optional().default(''), fixed: opt(0), dutyPct: opt(0, 50), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 2);
      const rows = lines(o.appliances).map((line, k) => {
        const parts = line.split(',').map((s) => s.trim());
        const nums = parts.slice(-3).map(Number);
        if (parts.length < 4 || nums.some((v) => !Number.isFinite(v) || v < 0)) throw new ToolError(`Line ${k + 1}: write "appliance, watts, hours a day, how many"`, 'INVALID_LINE');
        const [w, h, q] = nums;
        return { name: parts.slice(0, -3).join(','), w, h, q, kwh: (w * h * q * 30) / 1000 };
      });
      const units = o.units ?? rows.reduce((s, r) => s + r.kwh, 0);
      if (!units) throw new ToolError('List your appliances or enter the units used', 'MISSING_INPUT');
      const slabs = parseSlabs(o.slabs || '100@3.5, 200@5.5, above@7.5');
      if (!slabs) throw new ToolError('Write tariff slabs like "100@3.5, 200@5.5, above@7.5"', 'INVALID_INPUT');
      const charge = slabCharge(units, slabs);
      const duty = (charge.energy * (o.dutyPct ?? 0)) / 100;
      const total = charge.energy + (o.fixed ?? 0) + duty;
      return {
        result: `Bill about ${m(total)} for ${f(units, 0)} units`,
        stats: { 'Estimated bill': m(total), 'Units (kWh) a month': f(units, 1), 'Energy charge': m(charge.energy), 'Fixed charge': m(o.fixed ?? 0), 'Electricity duty': m(duty), 'Average cost per unit': m(total / units) },
        steps: [...(rows.length && o.units === undefined ? ['Units = watts × hours a day × quantity × 30 ÷ 1000'] : []), ...charge.rows.map((r) => `${f(r.units, 1)} units × ${m(r.rate)} = ${m(r.amount)}`), `+ fixed ${m(o.fixed ?? 0)} + duty ${m(duty)} = ${m(total)}`],
        ...(rows.length ? { table: table(['Appliance', 'Watts', 'Hours/day', 'Qty', 'Units a month', 'Cost share'], rows.map((r) => [r.name, f(r.w, 0), f(r.h, 1), f(r.q, 0), f(r.kwh, 1), m((r.kwh / units) * total)])), chart: { type: 'donut', items: rows.map((r) => ({ label: r.name, value: r.kwh })), format: 'number' } } : {}),
        note: 'Tariffs differ by state and DISCOM, and many bill every two months - copy the slabs from your bill. 1 unit = 1 kWh.',
      };
    }
  ),

  'carbon-footprint-calculator': defineProcessor(
    z.object({ kwhMonth: opt(0), petrolLMonth: opt(0), dieselLMonth: opt(0), lpgCylindersYear: opt(0), flightKmYear: opt(0), meatMealsWeek: opt(0, 50), people: opt(1, 50) }),
    (o) => {
      const c = carbonFootprint({ kwhMonth: o.kwhMonth ?? 0, petrolLMonth: o.petrolLMonth ?? 0, dieselLMonth: o.dieselLMonth ?? 0, lpgCylindersYear: o.lpgCylindersYear ?? 0, flightKmYear: o.flightKmYear ?? 0, meatMealsWeek: o.meatMealsWeek ?? 0, people: o.people ?? 1 });
      const t = (kg: number) => `${f(kg / 1000, 2)} t`;
      const biggest = Object.entries(c.parts).sort((a, b) => b[1] - a[1])[0];
      return {
        result: `About ${t(c.perPerson)} of CO₂ per person a year`,
        stats: { 'Per person a year': `${t(c.perPerson)} CO₂e`, 'Household total': `${t(c.total)} CO₂e`, 'Biggest source': biggest[1] ? biggest[0] : '-', 'Trees to absorb it (a year)': `about ${f(c.total / 21, 0)}` },
        steps: [`Electricity: ${f(o.kwhMonth ?? 0, 0)} kWh × 12 × ${EMISSION.gridKwh} kg`, `Petrol ${EMISSION.petrolL} kg/l, diesel ${EMISSION.dieselL} kg/l, LPG ${EMISSION.lpgKg} kg per kg (14.2 kg cylinder)`, `Flights ${EMISSION.flightKm} kg per passenger-km; about ${EMISSION.meatMeal} kg per meat meal`],
        table: table(['Source', 'kg CO₂e a year', 'Share'], Object.entries(c.parts).map(([k, v]) => [k, f(v, 0), `${c.total ? f((v * 100) / c.total, 1) : 0}%`])),
        chart: { type: 'donut', items: Object.entries(c.parts).filter(([, v]) => v > 0).map(([k, v]) => ({ label: k, value: v })), format: 'number' },
        note: 'India\'s average is about 2 tonnes per person a year and the world average about 4.7 tonnes. Factors are approximate (grid factor from India\'s Central Electricity Authority).',
      };
    }
  ),

  // ---------- Electrical ----------
  'watts-to-amps-calculator': defineProcessor(
    z.object({ mode: z.enum(['w-to-a', 'a-to-w']).optional().default('w-to-a'), value: n(0, 1e9, 'a value'), volts: n(0.1, 1e6, 'the voltage'), circuit: z.enum(['single', 'three', 'dc']).optional().default('single'), pf: opt(0.01, 1) }),
    (o) => {
      const pf = o.circuit === 'dc' ? 1 : o.pf ?? 0.9;
      const c = o.circuit as Circuit;
      const formula = c === 'dc' ? 'I = P ÷ V' : c === 'single' ? 'I = P ÷ (V × PF)' : 'I = P ÷ (√3 × V × PF)';
      if (o.mode === 'w-to-a') {
        const a = ampsFromWatts(o.value, o.volts, c, pf);
        return {
          result: `${f(o.value)} W = ${f(a, 3)} A`,
          stats: { Current: `${f(a, 3)} A`, Power: `${f(o.value)} W`, 'Apparent power': c === 'dc' ? '-' : `${f(o.value / pf)} VA`, 'MCB to consider': `${[6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125].find((s) => s >= a * 1.25) ?? 'over 125'} A` },
          steps: [formula, `= ${f(o.value)} ÷ (${c === 'three' ? '1.732 × ' : ''}${o.volts}${c === 'dc' ? '' : ` × ${pf}`}) = ${f(a, 3)} A`],
          note: 'The MCB suggestion allows a 25% margin. Wiring and breakers must be chosen by a licensed electrician.',
        };
      }
      const w = wattsFromAmps(o.value, o.volts, c, pf);
      return {
        result: `${f(o.value)} A = ${f(w)} W`,
        stats: { Power: `${f(w)} W (${f(w / 1000, 3)} kW)`, Current: `${f(o.value)} A`, 'Apparent power': c === 'dc' ? '-' : `${f(w / pf)} VA` },
        steps: [c === 'dc' ? 'P = I × V' : c === 'single' ? 'P = I × V × PF' : 'P = √3 × I × V × PF', `= ${f(w)} W`],
      };
    }
  ),

  'va-to-watts-calculator': defineProcessor(
    z.object({ mode: z.enum(['va-to-w', 'w-to-va']).optional().default('va-to-w'), value: n(0, 1e12, 'a value'), pf: n(0.01, 1, 'the power factor') }),
    (o) => {
      const out = o.mode === 'va-to-w' ? o.value * o.pf : o.value / o.pf;
      const [from, to] = o.mode === 'va-to-w' ? ['VA', 'W'] : ['W', 'VA'];
      return {
        result: `${f(o.value)} ${from} = ${f(out)} ${to}`,
        stats: { [to === 'W' ? 'Real power' : 'Apparent power']: `${f(out)} ${to} (${f(out / 1000, 3)} k${to})`, 'Power factor': f(o.pf, 2), 'Reactive power': `${f(Math.sqrt(Math.max(0, (o.mode === 'va-to-w' ? o.value : out) ** 2 - (o.mode === 'va-to-w' ? out : o.value) ** 2)))} VAR` },
        steps: [o.mode === 'va-to-w' ? `W = VA × PF = ${f(o.value)} × ${o.pf}` : `VA = W ÷ PF = ${f(o.value)} ÷ ${o.pf}`, `= ${f(out)} ${to}`],
        note: 'Home inverters and UPS units are rated in VA; at the common power factor of 0.8, a 1,000 VA inverter supplies about 800 W.',
      };
    }
  ),

  'ohms-law-calculator': defineProcessor(
    z.object({ v: opt(0, 1e9), i: opt(0, 1e9), r: opt(0, 1e12), p: opt(0, 1e12) }),
    (o) => {
      const given = (['v', 'i', 'r', 'p'] as const).filter((k) => o[k] !== undefined);
      if (given.length !== 2) throw new ToolError('Enter exactly two of voltage, current, resistance and power - leave the other two empty', 'NEED_TWO');
      const r = ohmsLaw(o);
      if (!r || ![r.v, r.i, r.r, r.p].every(Number.isFinite)) throw new ToolError('These values cannot be combined (division by zero)', 'INVALID_INPUT');
      return {
        result: `V = ${f(r.v, 4)} V, I = ${f(r.i, 4)} A, R = ${f(r.r, 4)} Ω, P = ${f(r.p, 4)} W`,
        stats: Object.fromEntries(
          // The two calculated values first, then the two you entered
          ([['v', 'Voltage (V)', `${f(r.v, 4)} V`], ['i', 'Current (I)', `${f(r.i, 4)} A`], ['r', 'Resistance (R)', `${f(r.r, 4)} Ω`], ['p', 'Power (P)', `${f(r.p, 4)} W`]] as const)
            .slice()
            .sort((x, y) => Number(given.includes(x[0])) - Number(given.includes(y[0])))
            .map(([, label, value]) => [label, value])
        ),
        steps: ['V = I × R', 'P = V × I = I² × R = V² ÷ R', `Given ${given.map((k) => k.toUpperCase()).join(' and ')}, the other two follow`],
      };
    }
  ),

  'inverter-battery-backup-calculator': defineProcessor(
    z.object({ load: n(1, 1e6, 'the load'), batteryAh: n(1, 10000, 'the battery capacity'), batteryV: z.enum(['12', '24', '48']).optional().default('12'), batteries: opt(1, 50), efficiency: opt(50, 100), dod: opt(10, 100) }),
    (o) => {
      const b = inverterBackup({ batteryAh: o.batteryAh, batteryV: Number(o.batteryV), batteries: Math.round(o.batteries ?? 1), loadW: o.load, efficiencyPct: o.efficiency ?? 85, dodPct: o.dod ?? 80 });
      const h = Math.floor(b.hours);
      const mins = Math.round((b.hours - h) * 60);
      return {
        result: `About ${h} h ${mins} min of backup at ${f(o.load, 0)} W`,
        stats: { 'Backup time': `${h} h ${mins} min`, 'Battery energy': `${f(b.wh, 0)} Wh`, 'Usable energy': `${f(b.usable, 0)} Wh`, 'Inverter size to buy': `${Math.ceil(b.inverterVa / 100) * 100} VA or more` },
        steps: [`Battery energy = ${o.batteryAh} Ah × ${o.batteryV} V × ${Math.round(o.batteries ?? 1)} = ${f(b.wh, 0)} Wh`, `Usable = × ${o.dod ?? 80}% depth of discharge × ${o.efficiency ?? 85}% inverter efficiency = ${f(b.usable, 0)} Wh`, `Backup = ${f(b.usable, 0)} Wh ÷ ${f(o.load, 0)} W = ${f(b.hours)} hours`, `Inverter: ${f(o.load, 0)} W ÷ 0.8 power factor × 1.25 margin = ${f(b.inverterVa, 0)} VA`],
        table: table(['Load', 'Backup'], [100, 200, 300, 500, 800, 1000].map((w) => [`${w} W`, `${f(b.usable / w, 1)} h`])),
        note: 'Typical loads: LED bulb 9 W, ceiling fan 50-75 W, BLDC fan 30 W, TV 60-100 W, Wi-Fi router 10 W, fridge 150-250 W. Tubular lead-acid batteries last longest at 50-80% depth of discharge.',
      };
    }
  ),

  // ---------- Logistics ----------
  'volumetric-weight-calculator': defineProcessor(
    z.object({ boxes: optionalText(), divisor: z.enum(['5000', '6000', '4000']).optional().default('5000') }),
    (o) => {
      const boxes: Box[] = lines(o.boxes).map((line, k) => {
        const nums = line.split(/[\s,x×*]+/).filter(Boolean).map(Number);
        if (nums.length < 3 || nums.slice(0, 3).some((v) => !Number.isFinite(v) || v <= 0)) throw new ToolError(`Line ${k + 1}: write "length, width, height (cm), quantity, kg each"`, 'INVALID_LINE');
        return { l: nums[0], w: nums[1], h: nums[2], qty: nums[3] && nums[3] > 0 ? nums[3] : 1, kg: nums[4] ?? 0 };
      });
      if (!boxes.length) throw new ToolError('Enter at least one box', 'MISSING_INPUT');
      const s = shipmentVolume(boxes, Number(o.divisor));
      return {
        result: `Chargeable weight ${f(s.chargeable)} kg`,
        stats: { 'Chargeable weight': `${f(s.chargeable)} kg`, 'Volumetric weight': `${f(s.volumetric)} kg`, 'Actual weight': `${f(s.actual)} kg`, 'Charged by': s.volumetric > s.actual ? 'Volume (box size)' : 'Actual weight', Volume: `${f(s.cbm, 4)} m³ (${f(s.cft)} ft³)`, Pieces: String(s.pieces) },
        steps: [`Volumetric weight = L × W × H (cm) ÷ ${o.divisor} per box × quantity = ${f(s.volumetric)} kg`, `Chargeable = higher of actual ${f(s.actual)} kg and volumetric = ${f(s.chargeable)} kg`],
        table: table(['Box', 'Size (cm)', 'Qty', 'Volumetric kg', 'Actual kg'], boxes.map((b, i) => [i + 1, `${b.l} × ${b.w} × ${b.h}`, b.qty, f(((b.l * b.w * b.h) / Number(o.divisor)) * b.qty), f(b.kg * b.qty)])),
        note: 'Domestic couriers mostly use 5000; international air freight (IATA) uses 6000. Sea freight charges per cubic metre (see the CBM Calculator).',
      };
    }
  ),

  'cbm-calculator': defineProcessor(
    z.object({ boxes: optionalText() }),
    (o) => {
      const boxes: Box[] = lines(o.boxes).map((line, k) => {
        const nums = line.split(/[\s,x×*]+/).filter(Boolean).map(Number);
        if (nums.length < 3 || nums.slice(0, 3).some((v) => !Number.isFinite(v) || v <= 0)) throw new ToolError(`Line ${k + 1}: write "length, width, height (cm), cartons, kg each"`, 'INVALID_LINE');
        return { l: nums[0], w: nums[1], h: nums[2], qty: nums[3] && nums[3] > 0 ? nums[3] : 1, kg: nums[4] ?? 0 };
      });
      if (!boxes.length) throw new ToolError('Enter at least one carton size', 'MISSING_INPUT');
      const s = shipmentVolume(boxes, 1000000 / 167);
      return {
        result: `${f(s.cbm, 3)} CBM (${f(s.cft)} cubic feet)`,
        stats: { 'Total volume': `${f(s.cbm, 3)} m³ (CBM)`, 'Cubic feet': f(s.cft), Cartons: String(s.pieces), 'Gross weight': `${f(s.actual)} kg`, 'Sea freight charged on': `${f(Math.max(s.cbm, s.actual / 1000), 3)} revenue tonnes (W/M)` },
        steps: ['CBM per carton = L × W × H (cm) ÷ 1,000,000', `Total = ${f(s.cbm, 4)} m³`, 'Sea freight (LCL) charges on the larger of CBM and weight in tonnes'],
        table: table(['Container', 'Usable CBM', 'Max payload', 'Space used', 'Fits?'], CONTAINERS.map(([name, cap, kg]) => [name, String(cap), `${f(kg, 0)} kg`, `${f((s.cbm * 100) / cap, 1)}%`, s.cbm <= cap && s.actual <= kg ? 'Yes' : `${Math.ceil(Math.max(s.cbm / cap, s.actual / kg))} needed`])),
        note: 'Usable volumes allow for packing gaps; a full-container load (FCL) usually becomes cheaper than LCL above about 15 CBM.',
      };
    }
  ),

  'truck-load-calculator': defineProcessor(
    z.object({ weight: n(1, 1e7, 'the total weight'), volume: opt(0, 1e5) }),
    (o) => {
      const t = trucksNeeded(o.weight, o.volume ?? 0);
      const best = [...t].sort((a, b) => a.count - b.count || a.payload - b.payload)[0];
      const smallestSingle = t.find((x) => x.count === 1);
      return {
        result: smallestSingle ? `One ${smallestSingle.name} carries it` : `${best.count} × ${best.name}`,
        stats: { 'Smallest single vehicle': smallestSingle?.name ?? 'None - split the load', 'Fewest vehicles': `${best.count} × ${best.name}`, Load: `${f(o.weight, 0)} kg${o.volume ? `, ${f(o.volume)} m³` : ''}` },
        steps: ['For each vehicle type: trips = the larger of weight ÷ payload and volume ÷ cargo space, rounded up'],
        table: table(['Vehicle', 'Payload', 'Cargo space', 'Vehicles needed', 'Limited by'], t.map((x) => [x.name, `${f(x.payload, 0)} kg`, `${x.vol} m³`, String(x.count), x.byWeight ? 'Weight' : 'Volume'])),
        note: 'Payloads and cargo volumes are typical figures for Indian goods vehicles - confirm with your transporter. Overloading is illegal and unsafe.',
      };
    }
  ),

  // ---------- Agriculture ----------
  'crop-yield-calculator': defineProcessor(
    z.object({ area: n(0.01, 1e6, 'the area'), unit: areaUnit, yieldPer: n(0, 1e5, 'the yield'), price: opt(0, 1e7), costPer: opt(0, 1e8), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const production = o.area * o.yieldPer;
      const revenue = production * (o.price ?? 0);
      const cost = o.area * (o.costPer ?? 0);
      const profit = revenue - cost;
      const ha = (o.area * SQM_PER[o.unit as AreaUnit]) / 10000;
      return {
        result: `${f(production)} quintals${o.price ? `, profit ${m(profit)}` : ''}`,
        stats: { Production: `${f(production)} quintals (${f(production / 10)} tonnes)`, ...(o.price ? { Revenue: m(revenue) } : {}), ...(o.costPer ? { 'Cost of cultivation': m(cost), [profit >= 0 ? 'Profit' : 'Loss']: m(Math.abs(profit)), 'Break-even price': `${m(cost / production)} per quintal` } : {}), 'Yield per hectare': `${f(production / ha)} q/ha` },
        steps: [`Production = ${f(o.area)} ${AREA_LABEL[o.unit as AreaUnit]} × ${f(o.yieldPer)} q = ${f(production)} quintals`, ...(o.price ? [`Revenue = ${f(production)} q × ${m(o.price)} = ${m(revenue)}`] : []), ...(o.costPer ? [`Profit = revenue − ${m(cost)} cost = ${m(profit)}`] : [])],
        ...(o.price && o.costPer ? { chart: { type: 'donut', items: [{ label: 'Cost', value: cost }, { label: profit >= 0 ? 'Profit' : 'Loss', value: Math.abs(profit) }], format: 'money' } } : {}),
        note: 'Compare your price with the government Minimum Support Price (MSP) for the crop and season.',
      };
    }
  ),

  'seed-rate-calculator': defineProcessor(
    z.object({ area: n(0.001, 1e6, 'the area'), unit: areaUnit, rowCm: n(1, 1000, 'the row spacing'), plantCm: n(1, 1000, 'the plant spacing'), seedsPerHill: opt(1, 20), testWeight: n(0.01, 5000, 'the 1000-seed weight'), germination: n(1, 100, 'the germination %'), purity: opt(1, 100) }),
    (o) => {
      const sqm = o.area * SQM_PER[o.unit as AreaUnit];
      const s = seedRate({ sqm, rowCm: o.rowCm, plantCm: o.plantCm, seedsPerHill: o.seedsPerHill ?? 1, testWeightG: o.testWeight, germinationPct: o.germination, purityPct: o.purity ?? 100 });
      return {
        result: `About ${f(s.kg)} kg of seed`,
        stats: { 'Seed needed': `${f(s.kg)} kg`, 'Per acre': `${f((s.kg / sqm) * SQM_PER.acre)} kg`, 'Per hectare': `${f((s.kg / sqm) * 10000)} kg`, 'Plants (hills)': f(s.plants, 0) },
        steps: [`Plants = area ${f(sqm, 0)} m² ÷ (${o.rowCm} cm × ${o.plantCm} cm) = ${f(s.plants, 0)}`, `Seeds = plants × ${o.seedsPerHill ?? 1} per hill = ${f(s.seeds, 0)}`, `Weight = seeds × ${o.testWeight} g per 1,000 ÷ ${o.germination}% germination${o.purity ? ` ÷ ${o.purity}% purity` : ''} = ${f(s.kg)} kg`],
        note: 'The 1,000-seed (test) weight is printed on certified seed bags. Add 10-15% extra for gap filling in difficult conditions.',
      };
    }
  ),

  'fertilizer-calculator': defineProcessor(
    z.object({ n: n(0, 1000, 'nitrogen (N)'), p: n(0, 1000, 'phosphorus (P₂O₅)'), k: n(0, 1000, 'potash (K₂O)'), area: n(0.001, 1e6, 'the area'), unit: areaUnit, ureaPrice: opt(0), dapPrice: opt(0), mopPrice: opt(0) }),
    (o) => {
      const ha = (o.area * SQM_PER[o.unit as AreaUnit]) / 10000;
      const r = fertilizerPlan({ n: o.n, p: o.p, k: o.k, hectares: ha });
      const cost = r.urea.bags * (o.ureaPrice ?? 0) + r.dap.bags * (o.dapPrice ?? 0) + r.mop.bags * (o.mopPrice ?? 0);
      return {
        result: `Urea ${f(r.urea.total, 1)} kg, DAP ${f(r.dap.total, 1)} kg, MOP ${f(r.mop.total, 1)} kg`,
        stats: { Urea: `${f(r.urea.total, 1)} kg`, DAP: `${f(r.dap.total, 1)} kg`, MOP: `${f(r.mop.total, 1)} kg`, 'Bags (urea 45 kg / DAP 50 kg / MOP 50 kg)': `${f(r.urea.bags, 1)} / ${f(r.dap.bags, 1)} / ${f(r.mop.bags, 1)}`, ...(cost ? { 'Fertilizer cost': inr(cost) } : {}), Area: `${f(ha, 3)} hectare${ha === 1 ? '' : 's'}` },
        steps: [`DAP (18% N, 46% P₂O₅) supplies all the phosphorus: ${o.p} ÷ 46% = ${f(r.dap.perHa, 1)} kg/ha`, `That DAP also gives ${f(r.nFromDap, 1)} kg N; the rest from urea (46% N): (${o.n} − ${f(r.nFromDap, 1)}) ÷ 46% = ${f(r.urea.perHa, 1)} kg/ha`, `MOP (60% K₂O): ${o.k} ÷ 60% = ${f(r.mop.perHa, 1)} kg/ha`, `× ${f(ha, 3)} ha`],
        table: table(['Fertilizer', 'Per hectare', 'Per acre', 'Your area'], [['Urea', r.urea.perHa, r.urea.perHa * 0.4047, r.urea.total], ['DAP', r.dap.perHa, r.dap.perHa * 0.4047, r.dap.total], ['MOP', r.mop.perHa, r.mop.perHa * 0.4047, r.mop.total]].map(([nm, a, b, c]) => [nm as string, `${f(a as number, 1)} kg`, `${f(b as number, 1)} kg`, `${f(c as number, 1)} kg`])),
        note: `Use the doses on your Soil Health Card or from your Krishi Vigyan Kendra. Split urea into 2-3 doses. Bag sizes: urea ${FERTILIZER.urea.bagKg} kg, DAP and MOP ${FERTILIZER.dap.bagKg} kg.${r.extraN ? ' The DAP alone already gives more nitrogen than the dose - no urea is needed.' : ''}`,
      };
    }
  ),

  'drip-irrigation-calculator': defineProcessor(
    z.object({ area: n(0.001, 1e5, 'the area'), unit: areaUnit, rowM: n(0.1, 20, 'the row spacing'), dripperM: n(0.1, 10, 'the dripper spacing'), lph: n(0.5, 50, 'the dripper flow'), hours: n(0.1, 24, 'the hours a day') }),
    (o) => {
      const sqm = o.area * SQM_PER[o.unit as AreaUnit];
      const d = dripPlan({ sqm, rowM: o.rowM, dripperM: o.dripperM, lph: o.lph, hours: o.hours });
      return {
        result: `${f(d.drippers, 0)} drippers using ${f(d.dailyLitres / 1000, 1)} thousand litres a day`,
        stats: { Drippers: f(d.drippers, 0), 'Water a day': `${f(d.dailyLitres, 0)} litres`, 'System flow': `${f(d.flowLph / 1000, 2)} m³/hour (${f(d.flowLph / 3600, 2)} l/s)`, 'Lateral pipe': `about ${f(d.lateralM, 0)} m`, 'Water depth': `${f(d.mmPerDay, 2)} mm a day` },
        steps: [`Drippers = ${f(sqm, 0)} m² ÷ (${o.rowM} m × ${o.dripperM} m) = ${f(d.drippers, 0)}`, `Flow = ${f(d.drippers, 0)} × ${o.lph} l/h = ${f(d.flowLph, 0)} l/h`, `Daily water = flow × ${o.hours} h = ${f(d.dailyLitres, 0)} l`],
        note: 'Check your pump can supply the system flow, or split the field into sections run one after another. PM-KUSUM and state schemes subsidise drip systems for farmers.',
      };
    }
  ),

  // ---------- Everyday ----------
  'tip-calculator': defineProcessor(
    z.object({ bill: n(0, 1e9, 'the bill'), tipPct: n(0, 100, 'the tip %'), people: opt(1, 100), roundUp: bool(false), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 2);
      const people = Math.round(o.people ?? 1);
      let tip = (o.bill * o.tipPct) / 100;
      let total = o.bill + tip;
      if (o.roundUp) {
        total = Math.ceil(total / people) * people;
        tip = total - o.bill;
      }
      return {
        result: `Tip ${m(tip)}, total ${m(total)}${people > 1 ? ` - ${m(total / people)} each` : ''}`,
        stats: { Tip: m(tip), Total: m(total), ...(people > 1 ? { 'Each person pays': m(total / people), 'Tip per person': m(tip / people) } : {}) },
        steps: [`Tip = ${m(o.bill)} × ${o.tipPct}% = ${m((o.bill * o.tipPct) / 100)}`, ...(o.roundUp ? [`Rounded up so each share is a whole amount`] : []), `Total = ${m(total)}`],
        table: table(['Tip %', 'Tip', 'Total', 'Per person'], [5, 10, 12.5, 15, 20].map((p) => [`${p}%`, m((o.bill * p) / 100), m(o.bill * (1 + p / 100)), m((o.bill * (1 + p / 100)) / people)])),
        note: 'In India, restaurants cannot add a service charge automatically (CCPA guidelines, 2022) - tipping is your choice.',
      };
    }
  ),

  'split-bill-calculator': defineProcessor(
    z.object({ total: n(0, 1e9, 'the total'), people: optionalText(), extraPct: opt(0, 100), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 2);
      const entries = lines(o.people).map((line, k) => {
        const [name, w] = line.split(',').map((s) => s.trim());
        const weight = w === undefined || w === '' ? 1 : Number(w);
        if (!Number.isFinite(weight) || weight < 0) throw new ToolError(`Line ${k + 1}: write "name, share" (share is optional - 2 pays double)`, 'INVALID_LINE');
        return { name: name || `Person ${k + 1}`, weight };
      });
      if (entries.length < 2) throw new ToolError('Enter at least two people, one per line', 'MISSING_INPUT');
      const grand = o.total * (1 + (o.extraPct ?? 0) / 100);
      const shares = splitByWeights(grand, entries.map((e) => e.weight));
      return {
        result: `${m(grand)} split ${entries.length} ways`,
        stats: { 'Total to split': m(grand), ...Object.fromEntries(entries.map((e, i) => [e.name, m(shares[i])])) },
        steps: [`Total ${m(o.total)}${o.extraPct ? ` + ${o.extraPct}% tax/tip = ${m(grand)}` : ''}`, `Shares: ${entries.map((e) => e.weight).join(' + ')} = ${entries.reduce((s, e) => s + e.weight, 0)} parts of ${m(grand / entries.reduce((s, e) => s + e.weight, 0))}`],
        table: table(['Person', 'Share', 'Pays'], entries.map((e, i) => [e.name, f(e.weight, 2), m(shares[i])])),
        chart: { type: 'donut', items: entries.map((e, i) => ({ label: e.name, value: shares[i] })), format: 'money' },
      };
    }
  ),

  'wedding-budget-calculator': defineProcessor(
    z.object({ guests: n(0, 100000, 'the number of guests'), perPlate: n(0, 1e6, 'the cost per plate'), items: optionalText(), years: opt(0, 30), rate: opt(0, 30), inflation: opt(0, 30), saved: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const items = lines(o.items).map((line, k) => {
        const parts = line.split(',').map((s) => s.trim());
        const v = Number((parts[parts.length - 1] ?? '').replace(/[₹$,\s]/g, ''));
        if (parts.length < 2 || !Number.isFinite(v) || v < 0) throw new ToolError(`Line ${k + 1}: write "item, amount"`, 'INVALID_LINE');
        return [parts.slice(0, -1).join(','), v] as [string, number];
      });
      const w = weddingPlan({ items, guests: o.guests, perPlate: o.perPlate, years: o.years ?? 0, ratePct: o.rate ?? 10, inflationPct: o.inflation ?? 6, saved: o.saved ?? 0 });
      return {
        result: `Wedding budget ${m(w.today)}`,
        stats: { 'Total budget (today)': m(w.today), 'Per guest': m(w.perGuest), ...(o.years ? { [`Cost in ${o.years} years`]: m(w.future), 'Monthly saving needed': m(w.monthly) } : {}), Catering: m(o.guests * o.perPlate) },
        steps: [`Catering = ${f(o.guests, 0)} guests × ${m(o.perPlate)} = ${m(o.guests * o.perPlate)}`, `Total of all items = ${m(w.today)}`, ...(o.years ? [`At ${o.inflation ?? 6}% inflation it will cost ${m(w.future)} in ${o.years} years`, `Saving ${m(w.monthly)} a month at ${o.rate ?? 10}% covers the gap after your ${m(o.saved ?? 0)} saved`] : [])],
        table: table(['Item', 'Cost', 'Share'], w.items.map(([k, v]) => [k, m(v), `${f((v * 100) / w.today, 1)}%`])),
        chart: { type: 'donut', items: w.items.filter(([, v]) => v > 0).map(([k, v]) => ({ label: k, value: v })), format: 'money' },
      };
    }
  ),

  'love-calculator': defineProcessor(
    z.object({ name1: z.string().trim().min(1, 'Enter the first name'), name2: z.string().trim().min(1, 'Enter the second name') }),
    (o) => {
      const s = loveScore(o.name1, o.name2);
      const msg = s >= 90 ? 'A match made in heaven!' : s >= 75 ? 'Great chemistry.' : s >= 60 ? 'Good potential - give it time.' : 'Opposites attract... sometimes.';
      return {
        result: `${o.name1} ❤ ${o.name2}: ${s}%`,
        stats: { 'Love score': `${s}%`, Verdict: msg },
        steps: ['The two names are mixed into a number that is always the same for the same pair - in either order'],
        chart: { type: 'scale', value: s, min: 0, max: 100, valueLabel: `${s}%`, bands: [{ label: 'Friends', from: 0, to: 60, tone: 'info' }, { label: 'Spark', from: 60, to: 80, tone: 'warn' }, { label: 'Soulmates', from: 80, to: 100, tone: 'good' }] },
        note: 'Just for fun - it has no scientific basis whatsoever.',
      };
    }
  ),
};
