/**
 * Safe math expression evaluator for the scientific calculator (no eval).
 * Grammar (lowest to highest precedence):
 *   expr   = term (('+' | '-') term)*
 *   term   = unary (('*' | '/' | '%' | implicit) unary)*
 *   unary  = ('-' | '+') unary | power
 *   power  = postfix ('^' unary)?          right-associative
 *   postfix= primary '!'*
 *   primary= number | constant | func '(' expr ')' | '(' expr ')'
 */

export type AngleMode = 'deg' | 'rad';

const FUNCTIONS: Record<string, (x: number, mode: AngleMode) => number> = {
  sin: (x, m) => Math.sin(toRad(x, m)),
  cos: (x, m) => Math.cos(toRad(x, m)),
  tan: (x, m) => {
    // tan(90°) is undefined, not a huge number
    if (m === 'deg' && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) throw new Error('Undefined');
    return Math.tan(toRad(x, m));
  },
  asin: (x, m) => fromRad(Math.asin(x), m),
  acos: (x, m) => fromRad(Math.acos(x), m),
  atan: (x, m) => fromRad(Math.atan(x), m),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  exp: (x) => Math.exp(x),
  abs: (x) => Math.abs(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E };

function toRad(x: number, mode: AngleMode) {
  return mode === 'deg' ? (x * Math.PI) / 180 : x;
}
function fromRad(x: number, mode: AngleMode) {
  return mode === 'deg' ? (x * 180) / Math.PI : x;
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) throw new Error('Factorial needs a whole number');
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

type Token = { type: 'num'; value: number } | { type: 'id'; value: string } | { type: 'op'; value: string };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  const s = input.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt');
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[\d.]/.test(c)) {
      const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i)!;
      if (!m) throw new Error(`Unexpected "${c}"`);
      tokens.push({ type: 'num', value: parseFloat(m[0]) });
      i += m[0].length;
    } else if (/[a-zπ]/i.test(c)) {
      const m = s.slice(i).match(/^([a-z]+|π)/i)!;
      tokens.push({ type: 'id', value: m[0].toLowerCase() });
      i += m[0].length;
    } else if ('+-*/^%()!'.includes(c)) {
      tokens.push({ type: 'op', value: c });
      i++;
    } else {
      throw new Error(`Unexpected "${c}"`);
    }
  }
  return tokens;
}

export function evaluate(input: string, mode: AngleMode = 'deg', ans = 0): number {
  const tokens = tokenize(input);
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (v: string) => peek()?.type === 'op' && peek()!.value === v;

  function expr(): number {
    let v = term();
    while (isOp('+') || isOp('-')) {
      const op = tokens[pos++].value;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  function startsPrimary(t: Token | undefined) {
    return !!t && (t.type === 'num' || t.type === 'id' || (t.type === 'op' && t.value === '('));
  }

  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp('*') || isOp('/') || isOp('%')) {
        const op = tokens[pos++].value;
        const r = unary();
        if (op === '*') v *= r;
        else if (op === '/') {
          if (r === 0) throw new Error('Cannot divide by zero');
          v /= r;
        } else v %= r;
      } else if (startsPrimary(peek())) {
        // Implicit multiplication: 2pi, 3(4), 2sin(30)
        v *= unary();
      } else return v;
    }
  }

  function unary(): number {
    if (isOp('-')) {
      pos++;
      return -unary();
    }
    if (isOp('+')) {
      pos++;
      return unary();
    }
    return power();
  }

  function power(): number {
    const base = postfix();
    if (isOp('^')) {
      pos++;
      return base ** unary();
    }
    return base;
  }

  function postfix(): number {
    let v = primary();
    while (isOp('!')) {
      pos++;
      v = factorial(v);
    }
    return v;
  }

  function primary(): number {
    const t = tokens[pos++];
    if (!t) throw new Error('Incomplete expression');
    if (t.type === 'num') return t.value;
    if (t.type === 'op' && t.value === '(') {
      const v = expr();
      if (!isOp(')')) throw new Error('Missing )');
      pos++;
      return v;
    }
    if (t.type === 'id') {
      if (t.value === 'ans') return ans;
      if (t.value in CONSTANTS) return CONSTANTS[t.value];
      if (t.value in FUNCTIONS) {
        if (!isOp('(')) {
          // Allow "sqrt 9" / "sin 30" style
          return FUNCTIONS[t.value](postfix(), mode);
        }
        pos++;
        const arg = expr();
        if (!isOp(')')) throw new Error('Missing )');
        pos++;
        return FUNCTIONS[t.value](arg, mode);
      }
      throw new Error(`Unknown name "${t.value}"`);
    }
    throw new Error(`Unexpected "${t.value}"`);
  }

  if (!tokens.length) throw new Error('Enter an expression');
  const result = expr();
  if (pos < tokens.length) throw new Error(`Unexpected "${tokens[pos].value}"`);
  if (Number.isNaN(result)) throw new Error('Undefined');
  return result;
}

/** Format a result without floating-point noise (0.1+0.2 -> 0.3) */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '-∞' : 'Error';
  if (Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-9 && n !== 0)) return n.toExponential(10).replace(/\.?0+e/, 'e');
  return String(parseFloat(n.toPrecision(14)));
}
