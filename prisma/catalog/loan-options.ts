import { checkbox, field, when } from './types';

/**
 * Extra fields for every loan EMI page, folded away behind tick boxes so the basic form stays short:
 * the first EMI date (for the payoff date) and prepayments; on home loans, the other costs of owning a home.
 */
export function loanMoreOptions(o: { homeCosts?: boolean } = {}) {
  const money = (key: string, label: string) => field(key, label, 'number', { default: '', prefix: 'currency' });
  return [
    checkbox('more', 'Add prepayments and a start date'),
    when(field('startDate', 'First EMI date', 'date', { default: 'today+30' }), 'more', true),
    when(money('extraMonthly', 'Extra payment every month'), 'more', true),
    when(money('extraYearly', 'Extra payment once a year'), 'more', true),
    when(money('oneTime', 'One-time prepayment'), 'more', true),
    when(field('oneTimeMonth', 'Paid along with EMI number', 'number', { default: 12 }), 'more', true),
    ...(o.homeCosts
      ? [
          checkbox('costs', 'Include property tax, insurance and maintenance'),
          when(money('propertyTax', 'Property tax a year'), 'costs', true),
          when(money('insurance', 'Home insurance a year'), 'costs', true),
          when(money('maintenance', 'Maintenance / society charges a month'), 'costs', true),
        ]
      : []),
  ];
}
