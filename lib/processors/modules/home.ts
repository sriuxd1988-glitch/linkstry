import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import {
  BRICKS,
  CABLE_SIZES,
  CFT_PER_M3,
  COLOURS,
  CONCRETE_MIXES,
  HP_PER_KW,
  MULTIPLIER,
  PS_PER_KW,
  SQFT_PER_M2,
  TOLERANCE,
  acLoad,
  brickwork,
  cans,
  concreteMaterials,
  dewPointC,
  downloadSeconds,
  formatOhms,
  heatIndexC,
  heatRisk,
  kwFromTorque,
  minCableSize,
  paint,
  resistorBands,
  resistorValue,
  shoeSizes,
  stairs,
  tiles,
  torqueFromKw,
  tyre,
  voltageDrop,
  windChillC,
  type Climate,
} from '@/lib/home-math';

/**
 * Home, construction, electrical, vehicle and everyday calculators (Batch N5). Browser-side.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = 0, max = 1e12) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const f = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const FT = 0.3048;
const toM = (unit: string, v: number) => (unit === 'ft' ? v * FT : v);
const ESTIMATE = 'Quantities are estimates for planning and ordering - your engineer or contractor should confirm them for the actual work.';

export const processors: ProcessorMap = {
  // ---------- Construction ----------
  'concrete-calculator': defineProcessor(
    z.object({ shape: z.enum(['slab', 'column', 'round', 'volume']).optional().default('slab'), unit: z.enum(['m', 'ft']).optional().default('m'), length: opt(0), width: opt(0), depth: opt(0), diameter: opt(0), count: opt(1, 10000), volume: opt(0), mix: z.enum(['M10', 'M15', 'M20', 'M25']).optional().default('M20'), wastePct: opt(0, 50), currency: currencyField, cementPrice: opt(0) }),
    (o) => {
      const count = Math.round(o.count ?? 1);
      let wet: number;
      if (o.shape === 'volume') {
        if (!o.volume) throw new ToolError('Enter the volume of concrete', 'MISSING_INPUT');
        wet = o.unit === 'ft' ? o.volume / CFT_PER_M3 : o.volume;
      } else if (o.shape === 'round') {
        if (!o.diameter || !o.depth) throw new ToolError('Enter the column diameter and height', 'MISSING_INPUT');
        wet = Math.PI * (toM(o.unit, o.diameter) / 2) ** 2 * toM(o.unit, o.depth) * count;
      } else {
        if (!o.length || !o.width || !o.depth) throw new ToolError(`Enter the length, width and ${o.shape === 'slab' ? 'thickness' : 'height'}`, 'MISSING_INPUT');
        wet = toM(o.unit, o.length) * toM(o.unit, o.width) * toM(o.unit, o.depth) * count;
      }
      const c = concreteMaterials(wet, o.mix, o.wastePct ?? 5);
      const m = formatMoney;
      return {
        result: `${f(c.wet, 3)} m³ of concrete: ${Math.ceil(c.bags)} bags of cement`,
        stats: { 'Cement bags (50 kg) to buy': `${Math.ceil(c.bags)} bags`, 'Concrete volume': `${f(c.wet, 3)} m³ (${f(c.wet * CFT_PER_M3, 1)} cft)`, Cement: `${f(c.bags, 2)} bags (${f(c.cementKg, 0)} kg)`, Sand: `${f(c.sandM3, 3)} m³ (${f(c.sandM3 * CFT_PER_M3, 1)} cft)`, 'Aggregate (20 mm)': `${f(c.aggregateM3, 3)} m³ (${f(c.aggregateM3 * CFT_PER_M3, 1)} cft)`, Water: `about ${f(c.waterL, 0)} litres`, ...(o.cementPrice ? { 'Cement cost': m(Math.ceil(c.bags) * o.cementPrice, o.currency as Currency, 0) } : {}) },
        steps: [`Wet volume = ${f(c.wet, 4)} m³`, `Dry volume = wet × 1.54${o.wastePct ? ` × (1 + ${o.wastePct}% wastage)` : ''} = ${f(c.dry, 4)} m³`, `${CONCRETE_MIXES[o.mix].label}: parts add up to ${CONCRETE_MIXES[o.mix].ratio.reduce((a, b) => a + b, 0)}`, `Cement = ${f(c.dry, 4)} × ${CONCRETE_MIXES[o.mix].ratio[0]} ÷ ${CONCRETE_MIXES[o.mix].ratio.reduce((a, b) => a + b, 0)} × 1,440 kg/m³ = ${f(c.cementKg, 1)} kg = ${f(c.bags, 2)} bags`],
        table: table(['Mix', 'Cement bags', 'Sand (cft)', 'Aggregate (cft)'], Object.keys(CONCRETE_MIXES).map((k) => {
          const x = concreteMaterials(wet, k, o.wastePct ?? 5);
          return [CONCRETE_MIXES[k].label, f(x.bags, 1), f(x.sandM3 * CFT_PER_M3, 1), f(x.aggregateM3 * CFT_PER_M3, 1)];
        })),
        chart: { type: 'donut', items: [{ label: 'Cement', value: (c.dry * CONCRETE_MIXES[o.mix].ratio[0]) / CONCRETE_MIXES[o.mix].ratio.reduce((a, b) => a + b, 0) }, { label: 'Sand', value: c.sandM3 }, { label: 'Aggregate', value: c.aggregateM3 }], format: 'number' },
        note: `Nominal mixes by volume. Ready-mix concrete is ordered by the m³. ${ESTIMATE}`,
      };
    }
  ),

  'brick-calculator': defineProcessor(
    z.object({ length: n(0.1, 1000, 'the wall length'), height: n(0.1, 100, 'the wall height'), thickness: z.enum(['230', '115', '200', '100']).optional().default('230'), openings: opt(0), brick: z.enum(['modular', 'traditional', 'fly-ash', 'aac-600']).optional().default('traditional'), mortar: z.enum(['1:6', '1:5', '1:4']).optional().default('1:6'), wastePct: opt(0, 30), price: opt(0), currency: currencyField }),
    (o) => {
      const [mc, ms] = o.mortar.split(':').map(Number) as [number, number];
      const b = brickwork({ lengthM: o.length, heightM: o.height, thicknessM: Number(o.thickness) / 1000, openingsM2: o.openings ?? 0, brick: o.brick, jointMm: 10, mortar: [mc, ms], wastePct: o.wastePct ?? 5 });
      if (!b.wall) throw new ToolError('Openings are larger than the wall', 'INVALID_INPUT');
      const count = Math.ceil(b.bricks - 1e-9);
      return {
        result: `About ${count.toLocaleString('en-IN')} ${o.brick === 'aac-600' ? 'blocks' : 'bricks'}`,
        stats: { [o.brick === 'aac-600' ? 'Blocks needed' : 'Bricks needed']: count.toLocaleString('en-IN'), 'Wall volume': `${f(b.wall, 3)} m³ (${f(b.wall * CFT_PER_M3, 1)} cft)`, 'Per m³ of wall': f(b.perM3, 0), 'Cement for mortar': `${f(b.bags, 1)} bags`, 'Sand for mortar': `${f(b.sandM3, 3)} m³ (${f(b.sandM3 * CFT_PER_M3, 1)} cft)`, ...(o.price ? { 'Brick cost': formatMoney(count * o.price, o.currency as Currency, 0) } : {}) },
        steps: [`Wall = (${o.length} × ${o.height} − openings ${o.openings ?? 0}) × ${Number(o.thickness) / 1000} m = ${f(b.wall, 3)} m³`, `Each brick with 10 mm joints takes ${BRICKS[o.brick].mm.map((d) => d + 10).join(' × ')} mm → ${f(b.perM3, 1)} per m³`, `${f(b.wall, 3)} × ${f(b.perM3, 1)}${o.wastePct ?? 5 ? ` + ${o.wastePct ?? 5}% breakage` : ''} = ${count}`, `Mortar ${o.mortar} = the wall volume not filled by bricks, × 1.33 for dry volume`],
        note: ESTIMATE,
      };
    }
  ),

  'tile-calculator': defineProcessor(
    z.object({ unit: z.enum(['ft', 'm']).optional().default('ft'), length: n(0.1, 10000, 'the length'), width: n(0.1, 10000, 'the width'), tile: z.enum(['600x600', '800x800', '600x1200', '1200x1200', '300x300', '300x600', '610x610', 'custom']).optional().default('600x600'), tileW: opt(10, 3000), tileH: opt(10, 3000), gap: opt(0, 20), wastePct: opt(0, 50), perBox: opt(1, 100), boxPrice: opt(0), currency: currencyField }),
    (o) => {
      const [tw, th] = o.tile === 'custom' ? [o.tileW, o.tileH] : o.tile.split('x').map(Number);
      if (!tw || !th) throw new ToolError('Enter the tile size in mm', 'MISSING_INPUT');
      const area = toM(o.unit, o.length) * toM(o.unit, o.width);
      const t = tiles({ areaM2: area, tileMm: [tw, th], gapMm: o.gap ?? 2, wastePct: o.wastePct ?? 10, perBox: o.perBox });
      return {
        result: `${t.count} tiles${t.boxes ? ` (${t.boxes} boxes)` : ''}`,
        stats: { 'Tiles needed': `${t.count}`, ...(t.boxes ? { Boxes: `${t.boxes} boxes of ${o.perBox} tiles` } : {}), 'Floor area': `${f(area * SQFT_PER_M2, 1)} sq ft (${f(area, 2)} m²)`, 'Tiles without wastage': f(t.exact, 1), ...(o.boxPrice && t.boxes ? { 'Tile cost': formatMoney(t.boxes * o.boxPrice, o.currency as Currency, 0) } : {}) },
        steps: [`Area = ${o.length} × ${o.width} ${o.unit} = ${f(area, 3)} m²`, `One tile with a ${o.gap ?? 2} mm joint covers ${f(t.tileM2, 4)} m²`, `${f(area, 3)} ÷ ${f(t.tileM2, 4)} = ${f(t.exact, 1)}, + ${o.wastePct ?? 10}% for cutting and breakage = ${t.count}`],
        note: 'Allow 10% extra for straight layouts and 15% for diagonal or herringbone. Buy all tiles from the same batch so the shade matches.',
      };
    }
  ),

  'paint-calculator': defineProcessor(
    z.object({ length: n(1, 1000, 'the room length'), width: n(1, 1000, 'the room width'), height: n(1, 100, 'the wall height'), doors: opt(0, 50), windows: opt(0, 50), ceiling: bool(false), coats: opt(1, 5), coverage: opt(20, 500), primer: bool(true), pricePerLitre: opt(0), currency: currencyField }),
    (o) => {
      const walls = Math.max(0, 2 * (o.length + o.width) * o.height - (o.doors ?? 1) * 21 - (o.windows ?? 1) * 15);
      const ceiling = o.ceiling ? o.length * o.width : 0;
      const p = paint({ wallSqft: walls, ceilingSqft: ceiling, coats: o.coats ?? 2, sqftPerLitre: o.coverage ?? 120, primer: o.primer });
      const c = cans(p.litres);
      return {
        result: `About ${f(p.litres, 1)} litres of paint`,
        stats: { 'Paint needed': `${f(p.litres, 1)} litres`, 'Buy': Object.entries(c).sort((a, b) => Number(b[0]) - Number(a[0])).map(([s, k]) => `${k} × ${s} L`).join(' + '), ...(o.primer ? { Primer: `${f(p.primerL, 1)} litres` } : {}), 'Area to paint': `${f(p.area, 0)} sq ft (${f(p.area / SQFT_PER_M2, 1)} m²)`, ...(o.pricePerLitre ? { 'Paint cost': formatMoney(p.litres * o.pricePerLitre, o.currency as Currency, 0) } : {}) },
        steps: [`Walls = 2 × (${o.length} + ${o.width}) × ${o.height} − ${o.doors ?? 1} doors × 21 − ${o.windows ?? 1} windows × 15 = ${f(walls, 0)} sq ft`, ...(o.ceiling ? [`Ceiling = ${o.length} × ${o.width} = ${f(ceiling, 0)} sq ft`] : []), `Paint = ${f(p.area, 0)} sq ft × ${o.coats ?? 2} coats ÷ ${o.coverage ?? 120} sq ft per litre = ${f(p.litres, 2)} L`],
        note: 'Coverage is printed on the tin - textured or porous walls take more. Measurements are in feet; a standard door is about 21 sq ft and a window 15 sq ft.',
      };
    }
  ),

  'square-footage-calculator': defineProcessor(
    z.object({ rooms: optionalText(), unit: z.enum(['ft', 'm']).optional().default('ft'), rate: opt(0), currency: currencyField }),
    (o) => {
      const rows = o.rooms
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, k) => {
          const parts = line.split(',').map((s) => s.trim());
          const nums = parts.slice(-2).map(Number);
          if (parts.length < 3 || nums.some((v) => !Number.isFinite(v) || v <= 0)) throw new ToolError(`Line ${k + 1}: write "room, length, width"`, 'INVALID_LINE');
          const sqft = o.unit === 'ft' ? nums[0] * nums[1] : nums[0] * nums[1] * SQFT_PER_M2;
          return { name: parts.slice(0, -2).join(','), l: nums[0], w: nums[1], sqft };
        });
      if (!rows.length) throw new ToolError('Enter each room on its own line', 'MISSING_INPUT');
      const total = rows.reduce((s, r) => s + r.sqft, 0);
      return {
        result: `Total ${f(total, 1)} sq ft`,
        stats: { 'Total area': `${f(total, 1)} sq ft`, 'Square metres': `${f(total / SQFT_PER_M2, 2)} m²`, 'Square yards (gaj)': f(total / 9, 2), ...(o.rate ? { 'Total cost': formatMoney(total * o.rate, o.currency as Currency, 0) } : {}) },
        steps: ['Area of each room = length × width', `Total = ${rows.map((r) => f(r.sqft, 1)).join(' + ')} = ${f(total, 1)} sq ft`],
        table: table(['Room', 'Size', 'Area (sq ft)', ...(o.rate ? ['Cost'] : [])], rows.map((r) => [r.name, `${r.l} × ${r.w} ${o.unit}`, f(r.sqft, 1), ...(o.rate ? [formatMoney(r.sqft * o.rate, o.currency as Currency, 0)] : [])])),
        chart: { type: 'donut', items: rows.map((r) => ({ label: r.name, value: r.sqft })), format: 'number' },
        note: 'This is carpet area (inside the walls). Built-up area adds wall thickness (about 10-15% more); super built-up adds shared areas.',
      };
    }
  ),

  'stair-calculator': defineProcessor(
    z.object({ rise: n(300, 20000, 'the floor-to-floor height'), maxRiser: n(100, 250, 'the maximum riser'), tread: n(150, 450, 'the tread depth'), width: opt(500, 5000) }),
    (o) => {
      const s = stairs({ riseMm: o.rise, maxRiserMm: o.maxRiser, treadMm: o.tread, widthMm: o.width ?? 1000 });
      return {
        result: `${s.risers} steps of ${f(s.riser, 1)} mm`,
        stats: { 'Number of risers (steps)': String(s.risers), 'Riser height': `${f(s.riser, 1)} mm`, 'Number of treads': String(s.treads), 'Total going (run)': `${f(s.run / 1000, 2)} m`, 'Stair angle': `${f(s.angle, 1)}°`, 'Stringer length': `${f(s.stringer / 1000, 2)} m`, 'Comfort check (2R + T)': `${f(s.comfort, 0)} mm - ${s.comfortable ? 'comfortable (550-700)' : 'outside 550-700 mm'}` },
        steps: [`Risers = ${o.rise} ÷ ${o.maxRiser} rounded up = ${s.risers}`, `Each riser = ${o.rise} ÷ ${s.risers} = ${f(s.riser, 1)} mm`, `Treads = risers − 1 = ${s.treads}; run = ${s.treads} × ${o.tread} = ${f(s.run, 0)} mm`, `Angle = arctan(${o.rise} ÷ ${f(s.run, 0)}) = ${f(s.angle, 1)}°`],
        note: `India's National Building Code limits residential risers to 190 mm and needs treads of at least 250 mm; 30-38° is a comfortable angle.${s.steep ? ' This stair is steep - use a lower riser or a deeper tread.' : ''}`,
      };
    }
  ),

  'ac-tonnage-calculator': defineProcessor(
    z.object({ area: n(20, 5000, 'the room area'), height: opt(7, 20), climate: z.enum(['hot', 'mild', 'very-hot']).optional().default('hot'), sunny: bool(false), topFloor: bool(false), people: opt(1, 50), kitchen: bool(false) }),
    (o) => {
      const r = acLoad({ areaSqft: o.area, heightFt: o.height ?? 10, climate: o.climate as Climate, sunny: o.sunny, topFloor: o.topFloor, people: Math.round(o.people ?? 2), kitchen: o.kitchen });
      return {
        result: `A ${r.recommend}-ton AC suits this room`,
        stats: { 'Recommended AC size': `${r.recommend} ton`, 'Cooling load': `${f(r.btu, 0)} BTU/hour (${f(r.tons, 2)} ton)`, 'In kilowatts (cooling)': `${f(r.btu * 0.000293071, 2)} kW` },
        steps: [`Base load ${o.climate === 'very-hot' ? 100 : o.climate === 'hot' ? 80 : 60} BTU/h per sq ft × ${o.area} sq ft × ${o.height ?? 10} ft ÷ 10 ft`, ...(o.sunny ? ['+10% for a sunny or west-facing room'] : []), ...(o.topFloor ? ['+15% for a top floor under the roof'] : []), ...(Math.round(o.people ?? 2) > 2 ? [`+600 BTU/h for each person above two`] : []), ...(o.kitchen ? ['+4,000 BTU/h for a kitchen'] : []), `Total ${f(r.btu, 0)} BTU/h ÷ 12,000 = ${f(r.tons, 2)} ton`],
        table: table(['Room size', 'Typical AC'], [['Up to 100 sq ft', '0.75-1 ton'], ['100-150 sq ft', '1 ton'], ['150-200 sq ft', '1.5 ton'], ['200-275 sq ft', '2 ton'], ['275-350 sq ft', '2.5 ton']]),
        note: 'Inverter ACs with a 5-star BEE rating use the least power. An undersized AC runs flat out without cooling the room; a much oversized one wastes money and dehumidifies poorly.',
      };
    }
  ),

  // ---------- Electrical ----------
  'voltage-drop-calculator': defineProcessor(
    z.object({ amps: n(0.1, 5000, 'the current'), length: n(0.1, 10000, 'the cable length'), size: z.enum(CABLE_SIZES.map(String) as [string, ...string[]]).optional().default('2.5'), material: z.enum(['copper', 'aluminium']).optional().default('copper'), phase: z.enum(['single', 'three']).optional().default('single'), volts: opt(1, 100000), limit: opt(0.5, 20) }),
    (o) => {
      const volts = o.volts ?? (o.phase === 'single' ? 230 : 415);
      const limit = o.limit ?? 3;
      const v = voltageDrop({ amps: o.amps, lengthM: o.length, mm2: Number(o.size), material: o.material, phase: o.phase, volts });
      const min = minCableSize({ amps: o.amps, lengthM: o.length, material: o.material, phase: o.phase, volts, maxPct: limit });
      const ok = v.pct <= limit;
      return {
        result: `Voltage drop ${f(v.drop, 2)} V (${f(v.pct, 2)}%) - ${ok ? 'OK' : 'too high'}`,
        stats: { 'Voltage drop': `${f(v.drop, 2)} V (${f(v.pct, 2)}%)`, 'Voltage at the load': `${f(v.atLoad, 1)} V`, [`Within ${limit}%?`]: ok ? 'Yes' : 'No - use a thicker cable', [`Smallest cable within ${limit}%`]: min ? `${min} mm² ${o.material}` : 'Larger than 120 mm² - split the run' },
        steps: [`Vd = ${o.phase === 'single' ? '2' : '√3'} × length × current × ρ ÷ area`, `= ${o.phase === 'single' ? 2 : '1.732'} × ${o.length} × ${o.amps} × ${o.material === 'copper' ? 0.0172 : 0.0282} ÷ ${o.size} = ${f(v.drop, 3)} V`],
        table: table(['Cable (mm²)', 'Drop (V)', 'Drop (%)'], CABLE_SIZES.filter((s) => s >= 1 && s <= 50).map((s) => {
          const x = voltageDrop({ amps: o.amps, lengthM: o.length, mm2: s, material: o.material, phase: o.phase, volts });
          return [String(s), f(x.drop, 2), `${f(x.pct, 2)}%${x.pct <= limit ? '' : ' ✗'}`];
        })),
        note: 'Common limits: 3% for lighting and 5% for other circuits. Cables must also be rated for the current (and installation conditions) - check the manufacturer\'s current rating table. Have a licensed electrician design the circuit.',
      };
    }
  ),

  'resistor-color-code-calculator': defineProcessor(
    z.object({ mode: z.enum(['decode', 'encode']).optional().default('decode'), bands: z.enum(['4', '5']).optional().default('4'), b1: z.string().optional().default('brown'), b2: z.string().optional().default('black'), b3: z.string().optional().default('black'), mult: z.string().optional().default('red'), tol: z.string().optional().default('gold'), ohms: opt(0.01, 1e10) }),
    (o) => {
      const digits = o.bands === '5' ? 3 : 2;
      if (o.mode === 'encode') {
        if (!o.ohms) throw new ToolError('Enter a resistance in ohms', 'MISSING_INPUT');
        const r = resistorBands(o.ohms, digits);
        if (!r) throw new ToolError('That value cannot be shown with standard colour bands', 'INVALID_INPUT');
        return {
          result: `${formatOhms(r.value)}: ${[...r.bands, r.multiplier].join(', ')}`,
          stats: { Bands: [...r.bands, r.multiplier, 'gold (±5%)'].join(' - '), 'Value shown': formatOhms(r.value), ...(Math.abs(r.value - o.ohms) > 1e-9 * o.ohms ? { Note: `Rounded to ${digits} significant digits` } : {}) },
          steps: [`${digits} digit bands: ${r.bands.map((b) => `${b} = ${COLOURS.indexOf(b as (typeof COLOURS)[number])}`).join(', ')}`, `Multiplier ${r.multiplier} = ×${MULTIPLIER[r.multiplier]}`],
        };
      }
      const ds = digits === 3 ? [o.b1, o.b2, o.b3] : [o.b1, o.b2];
      const v = resistorValue(ds, o.mult);
      if (v === null) throw new ToolError('Digit bands can only be black to white', 'INVALID_INPUT');
      const tol = TOLERANCE[o.tol] ?? 20;
      return {
        result: `${formatOhms(v)} ±${tol}%`,
        stats: { Resistance: `${formatOhms(v)} ±${tol}%`, 'Exact ohms': `${Number(v.toPrecision(6)).toLocaleString('en-US')} Ω`, Range: `${formatOhms(v * (1 - tol / 100))} to ${formatOhms(v * (1 + tol / 100))}` },
        steps: [`Digits: ${ds.map((c) => `${c} = ${COLOURS.indexOf(c as (typeof COLOURS)[number])}`).join(', ')}`, `Multiplier ${o.mult} = ×${MULTIPLIER[o.mult]}`, `${ds.map((c) => COLOURS.indexOf(c as (typeof COLOURS)[number])).join('')} × ${MULTIPLIER[o.mult]} = ${formatOhms(v)}; tolerance ${o.tol} = ±${tol}%`],
        table: table(['Colour', 'Digit', 'Multiplier', 'Tolerance'], [...COLOURS, 'gold', 'silver'].map((c) => [c, COLOURS.includes(c as (typeof COLOURS)[number]) ? String(COLOURS.indexOf(c as (typeof COLOURS)[number])) : '-', `×${MULTIPLIER[c]}`, TOLERANCE[c] ? `±${TOLERANCE[c]}%` : '-'])),
      };
    }
  ),

  // ---------- Vehicles ----------
  'tyre-size-calculator': defineProcessor(
    z.object({ w1: n(100, 400, 'the width'), a1: n(20, 100, 'the aspect ratio'), r1: n(10, 26, 'the rim size'), w2: opt(100, 400), a2: opt(20, 100), r2: opt(10, 26), speed: opt(1, 300) }),
    (o) => {
      const a = tyre(o.w1, o.a1, o.r1);
      const compare = o.w2 && o.a2 && o.r2;
      const b = compare ? tyre(o.w2!, o.a2!, o.r2!) : null;
      const diff = b ? ((b.diameter - a.diameter) / a.diameter) * 100 : 0;
      const sp = o.speed ?? 60;
      return {
        result: b ? `${o.w2}/${o.a2} R${o.r2} is ${f(Math.abs(diff), 2)}% ${diff >= 0 ? 'larger' : 'smaller'}` : `${o.w1}/${o.a1} R${o.r1}: ${f(a.diameter, 1)} mm tall`,
        stats: { ...(b ? { 'Diameter difference': `${diff >= 0 ? '+' : '−'}${f(Math.abs(diff), 2)}%`, [`At ${sp} km/h on the speedometer, you actually go`]: `${f(sp * (1 + diff / 100), 1)} km/h` } : {}), 'Overall diameter': `${f(a.diameter, 1)} mm${b ? ` → ${f(b.diameter, 1)} mm` : ''}`, 'Sidewall height': `${f(a.sidewall, 1)} mm${b ? ` → ${f(b.sidewall, 1)} mm` : ''}`, Circumference: `${f(a.circumference, 0)} mm${b ? ` → ${f(b.circumference, 0)} mm` : ''}`, 'Revolutions per km': `${f(a.revsPerKm, 0)}${b ? ` → ${f(b.revsPerKm, 0)}` : ''}` },
        steps: [`Sidewall = width × aspect ÷ 100 = ${o.w1} × ${o.a1}% = ${f(a.sidewall, 2)} mm`, `Diameter = rim × 25.4 + 2 × sidewall = ${o.r1} × 25.4 + 2 × ${f(a.sidewall, 2)} = ${f(a.diameter, 1)} mm`],
        note: b ? (Math.abs(diff) <= 3 ? 'Within the usual ±3% limit - a safe replacement size, but check the load and speed rating and that it clears the wheel arch.' : 'More than 3% different - this can upset the speedometer, ABS and gearing. Ask a tyre dealer before switching.') : 'A size like 185/65 R15 means 185 mm wide, sidewall 65% of the width, for a 15-inch rim.',
      };
    }
  ),

  'horsepower-calculator': defineProcessor(
    z.object({ mode: z.enum(['power', 'torque']).optional().default('power'), torque: opt(0.01, 1e6), rpm: n(1, 30000, 'the engine speed (rpm)'), power: opt(0.01, 1e6), powerUnit: z.enum(['kw', 'ps', 'hp']).optional().default('ps') }),
    (o) => {
      if (o.mode === 'power') {
        if (!o.torque) throw new ToolError('Enter the torque in Nm', 'MISSING_INPUT');
        const kw = kwFromTorque(o.torque, o.rpm);
        return {
          result: `${f(kw * PS_PER_KW, 1)} PS (${f(kw, 1)} kW) at ${o.rpm} rpm`,
          stats: { 'Power (PS / metric hp)': f(kw * PS_PER_KW, 1), 'Power (kW)': f(kw, 2), 'Power (hp, mechanical)': f(kw * HP_PER_KW, 1) },
          steps: [`kW = torque (Nm) × rpm ÷ 9,549 = ${o.torque} × ${o.rpm} ÷ 9,549 = ${f(kw, 2)} kW`, `PS = kW × 1.3596; hp = kW × 1.3410`],
          note: 'Indian car brochures quote power in PS (metric horsepower) or bhp. Peak power and peak torque usually occur at different rpm.',
        };
      }
      if (!o.power) throw new ToolError('Enter the power', 'MISSING_INPUT');
      const kw = o.powerUnit === 'kw' ? o.power : o.powerUnit === 'ps' ? o.power / PS_PER_KW : o.power / HP_PER_KW;
      const nm = torqueFromKw(kw, o.rpm);
      return {
        result: `${f(nm, 1)} Nm at ${o.rpm} rpm`,
        stats: { Torque: `${f(nm, 1)} Nm`, 'In lb-ft': f(nm * 0.737562, 1), 'Power (kW)': f(kw, 2) },
        steps: [`Torque = kW × 9,549 ÷ rpm = ${f(kw, 2)} × 9,549 ÷ ${o.rpm} = ${f(nm, 1)} Nm`],
      };
    }
  ),

  // ---------- Everyday ----------
  'shoe-size-converter': defineProcessor(z.object({ system: z.enum(['uk', 'us-men', 'us-women', 'eu', 'cm']).optional().default('uk'), size: n(1, 60, 'the size') }), (o) => {
    const s = shoeSizes({ system: o.system, size: o.size });
    if (s.uk < 1 || s.uk > 16) throw new ToolError('This converter covers adult sizes (UK 1-16)', 'OUT_OF_RANGE');
    return {
      result: `UK/India ${s.uk} = US men ${s.usMen} = US women ${s.usWomen} = EU ${s.eu}`,
      stats: { 'UK / India': String(s.uk), 'US men': String(s.usMen), 'US women': String(s.usWomen), EU: String(s.eu), 'Foot length (approx.)': `${s.footCm} cm` },
      steps: ['UK size = 3 × shoe length (inches) − 25; EU = 1.5 × shoe length (cm)', 'US men = UK + 1; US women = UK + 2', 'The shoe is about 1.5 cm longer than the foot'],
      table: table(['UK / India', 'US men', 'US women', 'EU', 'Foot (cm)'], [5, 6, 7, 8, 9, 10, 11].map((uk) => {
        const x = shoeSizes({ system: 'uk', size: uk });
        return [x.uk, x.usMen, x.usWomen, x.eu, x.footCm];
      })),
      note: 'Brands vary by half a size or more - measure your foot in the evening and check the brand\'s own chart. Indian shoe sizes follow UK sizing.',
    };
  }),

  'heat-index-calculator': defineProcessor(z.object({ temp: n(-60, 60, 'the temperature'), unit: z.enum(['c', 'f']).optional().default('c'), humidity: n(1, 100, 'the humidity'), wind: opt(0, 200) }), (o) => {
    const c = o.unit === 'f' ? ((o.temp - 32) * 5) / 9 : o.temp;
    const show = (v: number) => (o.unit === 'f' ? `${f((v * 9) / 5 + 32, 1)} °F` : `${f(v, 1)} °C`);
    const dp = dewPointC(c, o.humidity);
    const cold = c <= 10 && (o.wind ?? 0) > 4.8;
    const feels = cold ? windChillC(c, o.wind!) : c >= 26.7 ? heatIndexC(c, o.humidity) : c;
    const comfort = dp < 10 ? 'Dry' : dp < 16 ? 'Comfortable' : dp < 18 ? 'Slightly humid' : dp < 21 ? 'Humid' : dp < 24 ? 'Very humid - uncomfortable' : 'Oppressive';
    return {
      result: `Feels like ${show(feels)}`,
      stats: { [cold ? 'Feels like (wind chill)' : 'Feels like (heat index)']: show(feels), 'Actual temperature': show(c), 'Dew point': `${show(dp)} - ${comfort}`, ...(cold ? {} : { 'Heat risk': heatRisk(feels) }) },
      steps: cold ? ['Wind chill = 13.12 + 0.6215T − 11.37V^0.16 + 0.3965TV^0.16'] : ['Heat index: the US National Weather Service formula, from temperature and humidity', `Dew point (Magnus formula) = ${show(dp)}`],
      chart: cold ? undefined : { type: 'scale', value: Math.max(20, Math.min(60, feels)), min: 20, max: 60, valueLabel: show(feels), bands: [{ label: 'OK', from: 20, to: 27, tone: 'good' }, { label: 'Caution', from: 27, to: 32, tone: 'info' }, { label: 'Extreme caution', from: 32, to: 41, tone: 'warn' }, { label: 'Danger', from: 41, to: 60, tone: 'bad' }] },
      note: 'In heatwaves, drink water often, avoid the midday sun (12-3 pm), wear light cotton clothes and check on elderly people and children. Heatstroke - confusion, hot dry skin, fainting - is an emergency.',
    };
  }),

  'download-time-calculator': defineProcessor(z.object({ size: n(0.000001, 1e9, 'the file size'), sizeUnit: z.enum(['MB', 'GB', 'TB', 'KB']).optional().default('GB'), speed: n(0.001, 1e6, 'the connection speed'), speedUnit: z.enum(['Mbps', 'Gbps', 'Kbps', 'MBps']).optional().default('Mbps'), overhead: opt(0, 90) }), (o) => {
    const mb = o.size * { KB: 0.001, MB: 1, GB: 1000, TB: 1e6 }[o.sizeUnit];
    const mbps = o.speed * { Kbps: 0.001, Mbps: 1, Gbps: 1000, MBps: 8 }[o.speedUnit];
    const secs = downloadSeconds(mb, mbps, o.overhead ?? 10);
    const hms = (s: number) => {
      const t = Math.round(s);
      const d = Math.floor(t / 86400);
      const h = Math.floor((t % 86400) / 3600);
      const m = Math.floor((t % 3600) / 60);
      return [d && `${d} d`, h && `${h} h`, m && `${m} min`, `${t % 60} s`].filter(Boolean).join(' ');
    };
    return {
      result: `About ${hms(secs)}`,
      stats: { 'Download time': hms(secs), 'Effective speed': `${f(mbps * (1 - (o.overhead ?? 10) / 100), 2)} Mbps (${f((mbps * (1 - (o.overhead ?? 10) / 100)) / 8, 2)} MB/s)`, 'File size': `${f(mb, 3)} MB (${f(mb * 8, 1)} megabits)` },
      steps: ['Speeds are in megabits; file sizes in megabytes - 1 byte = 8 bits', `Time = ${f(mb, 2)} MB × 8 ÷ (${f(mbps, 2)} Mbps × ${100 - (o.overhead ?? 10)}%) = ${f(secs, 1)} s`],
      table: table(['Connection', 'Time'], [[10, '10 Mbps'], [50, '50 Mbps'], [100, '100 Mbps'], [300, '300 Mbps'], [1000, '1 Gbps']].map(([s, l]) => [l as string, hms(downloadSeconds(mb, s as number, o.overhead ?? 10))])),
      note: 'Real downloads are slower when the server, Wi-Fi or other devices are the bottleneck. Run the Internet Speed Test to find your actual speed.',
    };
  }),
};
