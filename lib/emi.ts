/** Fixed monthly instalment (EMI) for a loan: P × r × (1 + r)^n ÷ ((1 + r)^n − 1), with r the monthly rate */
export function emi(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (!r) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}
