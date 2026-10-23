import { CatalogCategory, checkbox, field, select, when } from './types';
import { loanMoreOptions } from './loan-options';

/**
 * Calculators category: new everyday calculators (module "calc"), each with a full guide, examples and FAQs.
 * The older calculators (age, BMI, profit, interest, GPA...) are defined in fun.ts and moved here in index.ts.
 */

const m = 'calc';
const browserOnly = 'Calculations run in your browser - nothing you enter is sent anywhere.';
const calc = { module: m, noTextInput: true, runLabel: 'Calculate', hideText: true };

export const calculatorsCatalog: CatalogCategory = {
  category: 'calculators',
  tools: [
    // Percentage
    {
      name: 'Percentage Calculator',
      slug: 'percentage-calculator',
      shortDesc: 'Percent of a number, percentage change, increase, decrease and difference',
      longDesc:
        'Answer every everyday percentage question: what is 15% of 80, 30 is what percent of 120, the percentage change from 80 to 100, a price increased or decreased by a percentage, and the percentage difference between two numbers - with the formula shown.',
      type: 'FUN',
      featured: true,
      processorConfig: {
        ...calc,
        options: [
          select('mode', 'Calculate', [
            ['of', 'What is X% of Y?'],
            ['whatPercent', 'X is what % of Y?'],
            ['change', 'Percentage change from X to Y'],
            ['increase', 'Increase a number by X%'],
            ['decrease', 'Decrease a number by X%'],
            ['difference', 'Percentage difference between two numbers'],
          ]),
          when(field('percent', 'Percentage (%)', 'number', { default: 15 }), 'mode', 'of', 'increase', 'decrease'),
          when(field('value', 'Number', 'number', { default: 80 }), 'mode', 'of', 'increase', 'decrease'),
          when(field('part', 'Part (X)', 'number'), 'mode', 'whatPercent'),
          when(field('total', 'Whole (Y)', 'number'), 'mode', 'whatPercent'),
          when(field('from', 'From (old value)', 'number'), 'mode', 'change'),
          when(field('to', 'To (new value)', 'number'), 'mode', 'change'),
          when(field('a', 'First number', 'number'), 'mode', 'difference'),
          when(field('b', 'Second number', 'number'), 'mode', 'difference'),
        ],
      },
      guide: {
        howItWorks: [
          '"Percent" means "per hundred", so X% of Y is X ÷ 100 × Y: 15% of 80 = 0.15 × 80 = 12.',
          'X is what percent of Y divides the part by the whole and multiplies by 100: 30 ÷ 120 × 100 = 25%.',
          'Percentage change compares the new value with the old one: (new − old) ÷ old × 100. Going from 80 to 100 is a 25% increase.',
          'Percentage difference compares two values with no "before" and "after", using their average: |A − B| ÷ ((A + B) ÷ 2) × 100.',
          'Every answer shows the formula used, so you can check it or repeat it by hand.',
        ],
        requirements: ['Two numbers, depending on the question. Decimals and negative numbers are allowed.'],
        tips: [
          'A 50% increase followed by a 50% decrease does not take you back: 100 → 150 → 75.',
          'Percentage points are not percentages: a rate going from 4% to 5% is a 1 percentage point rise, but a 25% increase.',
          'To reverse a percentage increase, divide - do not subtract: a price of 120 after a 20% rise was 120 ÷ 1.2 = 100, not 96.',
        ],
        limitations: ['A percentage change from 0 is undefined, so it cannot be calculated.'],
        privacy: browserOnly,
        examples: [
          { label: '15% of 80', input: { mode: 'of', percent: 15, value: 80 } },
          { label: '30 is what % of 120?', input: { mode: 'whatPercent', part: 30, total: 120 } },
          { label: 'Change 80 → 100', input: { mode: 'change', from: 80, to: 100 } },
          { label: '200 minus 15%', input: { mode: 'decrease', value: 200, percent: 15 } },
        ],
      },
      faqs: [
        { q: 'How do I calculate a percentage of a number?', a: 'Divide the percentage by 100 and multiply by the number. 20% of 150 = 0.20 × 150 = 30.' },
        { q: 'How do I work out a percentage increase?', a: 'Subtract the old value from the new one, divide by the old value and multiply by 100. From 50 to 65: (65 − 50) ÷ 50 × 100 = 30% increase.' },
        { q: 'What is the difference between percentage change and percentage difference?', a: 'Change has a direction - from an old value to a new one - and divides by the old value. Difference just compares two values and divides by their average, so it is the same whichever way round you enter them.' },
        { q: 'How do I find the original number before a percentage was added?', a: 'Divide by (1 + the percentage). If 120 includes a 20% markup, the original was 120 ÷ 1.20 = 100.' },
      ],
    },

    // Average
    {
      name: 'Average Calculator',
      slug: 'average-calculator',
      shortDesc: 'Mean, median, mode, range, standard deviation and weighted average',
      longDesc:
        'Paste a list of numbers to get the average (mean), median, mode, range, minimum, maximum, sum, count, standard deviation and geometric mean. Switch to weighted average for grades, prices or scores that count differently.',
      type: 'FUN',
      processorConfig: {
        module: m,
        compactInput: true,
        runLabel: 'Calculate',
        hideText: true,
        inputLabel: 'Numbers',
        placeholder: '12, 15, 18, 20, 22\n(separate with commas, spaces or new lines)',
        options: [checkbox('weighted', 'Weighted average (one "value, weight" pair per line)')],
      },
      guide: {
        howItWorks: [
          'Every number in your text is found - commas, spaces, semicolons and new lines all work as separators.',
          'Mean = sum ÷ count. Median is the middle value once sorted (the average of the two middle values for an even count). Mode is the most frequent value.',
          'Standard deviation measures spread: "sample" (dividing by n − 1) is right for a sample of a bigger group; "population" (dividing by n) for a complete set.',
          'Weighted average multiplies each value by its weight, adds them up and divides by the total weight - so a value with weight 3 counts three times as much.',
        ],
        requirements: ['A list of numbers. For a weighted average, one value and its weight per line, such as "85, 3".'],
        tips: [
          'Use the median for things like salaries or house prices, where a few very large values pull the mean up.',
          'For course grades, use the weighted average with credits or percentage weights.',
          'The geometric mean is the right average for growth rates and ratios (it is shown when all numbers are positive).',
        ],
        limitations: ['Up to 100,000 numbers at a time.', 'Text such as "1,000" is read as two numbers (1 and 000) - write large numbers without thousands separators.'],
        privacy: browserOnly,
        examples: [
          { label: 'Test scores', input: { text: '72, 85, 90, 66, 85, 94, 78' } },
          { label: 'House prices (median)', input: { text: '210000 225000 240000 260000 1500000' } },
          { label: 'Weighted grades', input: { text: '88, 30\n92, 30\n75, 40', weighted: true } },
        ],
      },
      faqs: [
        { q: 'How do I calculate an average?', a: 'Add all the numbers and divide by how many there are. The average of 4, 8 and 12 is (4 + 8 + 12) ÷ 3 = 8.' },
        { q: 'What is the difference between mean, median and mode?', a: 'The mean is the arithmetic average, the median is the middle value when sorted, and the mode is the most common value. In 1, 2, 2, 3, 12 the mean is 4, the median 2 and the mode 2.' },
        { q: 'How do I calculate a weighted average?', a: 'Multiply each value by its weight, add the results, and divide by the sum of the weights. Exam 90 (weight 60%) and coursework 70 (40%): (90 × 60 + 70 × 40) ÷ 100 = 82.' },
        { q: 'Which standard deviation should I use?', a: 'Sample standard deviation when your numbers are a sample from a larger group (most surveys and experiments); population when you have every value in the group.' },
      ],
    },

    // Discount
    {
      name: 'Discount Calculator',
      slug: 'discount-calculator',
      shortDesc: 'Sale price, savings, stacked discounts, original price and discount %',
      longDesc:
        'Find the price after a discount and how much you save - including a second discount on top, tax and quantity. Or work backwards: the original price from a sale price, or the discount percentage between two prices.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('mode', 'Find', [['price', 'Price after discount'], ['original', 'Original price (from sale price)'], ['percent', 'Discount % (from two prices)']]),
          when(field('price', 'Original price', 'number', { min: 0, default: 120 }), 'mode', 'price', 'percent'),
          when(field('discount', 'Discount (%)', 'number', { min: 0, max: 100, default: 25 }), 'mode', 'price', 'original'),
          when(field('extraDiscount', 'Extra discount on top (%) - optional', 'number', { min: 0, max: 100 }), 'mode', 'price'),
          when(field('salePrice', 'Sale price', 'number', { min: 0 }), 'mode', 'original', 'percent'),
          when(field('tax', 'Sales tax / VAT (%) - optional', 'number', { min: 0 }), 'mode', 'price'),
          when(field('quantity', 'Quantity', 'number', { min: 1, default: 1 }), 'mode', 'price'),
        ],
      },
      guide: {
        howItWorks: [
          'Sale price = original price × (1 − discount ÷ 100). 25% off 120 is 120 × 0.75 = 90.',
          'An extra discount applies to the already-reduced price, so 20% + 10% off is 28% off in total, not 30%. The tool shows the true combined discount.',
          'Tax is added after the discount, on the total for all items.',
          'Working backwards: original = sale price ÷ (1 − discount ÷ 100), and discount % = (original − sale) ÷ original × 100.',
        ],
        requirements: ['The price and the discount, or two prices to compare.'],
        tips: [
          '"Buy one, get one 50% off" is a 25% discount on two items.',
          'Compare deals by the final price per item, not the size of the discount.',
          'Stores usually apply coupons after other discounts - check the order if both are percentages.',
        ],
        privacy: browserOnly,
        examples: [
          { label: '25% off 120', input: { mode: 'price', price: 120, discount: 25 } },
          { label: '20% + extra 10% off', input: { mode: 'price', price: 200, discount: 20, extraDiscount: 10 } },
          { label: 'Original from sale price', input: { mode: 'original', salePrice: 75, discount: 25 } },
          { label: 'What % off?', input: { mode: 'percent', price: 80, salePrice: 60 } },
        ],
      },
      faqs: [
        { q: 'How do I calculate a discount?', a: 'Multiply the price by the discount percentage and divide by 100 to get the saving, then subtract it. 30% off 50: 50 × 30 ÷ 100 = 15 saved, so you pay 35.' },
        { q: 'Is 20% off plus 10% off the same as 30% off?', a: 'No. The 10% is taken off the price after the first discount, so the total is 28%. On 100: 100 → 80 → 72.' },
        { q: 'How do I find the original price before a discount?', a: 'Divide the sale price by (1 − discount ÷ 100). A 60 item at 25% off was 60 ÷ 0.75 = 80.' },
      ],
    },

    // Sales tax
    {
      name: 'Sales Tax Calculator',
      slug: 'sales-tax-calculator',
      shortDesc: 'Add or remove sales tax / VAT, or find the tax rate',
      longDesc: 'Add sales tax or VAT to a price, remove it from a total that already includes tax, or find the tax rate from the before-tax and after-tax amounts. Works with any rate - US state and city sales tax, UK and EU VAT, and more.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('mode', 'Calculate', [['add', 'Add tax to a price'], ['remove', 'Remove tax from a total'], ['rate', 'Find the tax rate']]),
          when(field('amount', 'Price before tax', 'number', { min: 0, default: 100 }), 'mode', 'add', 'rate'),
          when(field('amount', 'Total including tax', 'number', { min: 0 }), 'mode', 'remove'),
          when(field('rate', 'Tax rate (%)', 'number', { min: 0, max: 100, default: 8.25 }), 'mode', 'add', 'remove'),
          when(field('gross', 'Total including tax', 'number', { min: 0 }), 'mode', 'rate'),
        ],
      },
      guide: {
        howItWorks: [
          'Adding tax: total = price × (1 + rate ÷ 100). 100 at 8.25% is 108.25.',
          'Removing tax: price = total ÷ (1 + rate ÷ 100). Note this is not the same as subtracting 8.25% of the total.',
          'Finding the rate: (total − price) ÷ price × 100.',
        ],
        requirements: ['An amount and a tax rate - or the amounts before and after tax.'],
        tips: [
          'US sales tax is set by the state plus county and city, so the combined rate depends on where you buy - check your local rate.',
          'UK VAT is 20% (5% reduced rate); most EU countries charge between 17% and 27%.',
          'To remove 20% VAT quickly, divide by 1.2 - not multiply by 0.8.',
        ],
        limitations: ['Rates are not looked up for you - enter the rate that applies to your purchase.'],
        privacy: browserOnly,
        examples: [
          { label: 'Add 8.25% tax', input: { mode: 'add', amount: 100, rate: 8.25 } },
          { label: 'Remove 20% VAT', input: { mode: 'remove', amount: 120, rate: 20 } },
          { label: 'Find the rate', input: { mode: 'rate', amount: 50, gross: 54 } },
        ],
      },
      faqs: [
        { q: 'How do I calculate sales tax?', a: 'Multiply the price by the tax rate ÷ 100 and add it on. 40 at 7%: 40 × 0.07 = 2.80 tax, 42.80 in total.' },
        { q: 'How do I remove tax from a total?', a: 'Divide the total by (1 + rate ÷ 100). A 107 total at 7% tax was 107 ÷ 1.07 = 100 before tax.' },
        { q: 'What is the difference between sales tax and VAT?', a: 'Both are taxes on purchases. Sales tax (as in the US) is charged once, at the final sale. VAT is charged at each stage of production, with businesses reclaiming what they paid - but for a shopper the price works the same way.' },
      ],
    },

    // GST
    {
      name: 'GST Calculator',
      slug: 'gst-calculator',
      shortDesc: 'Add or remove GST with CGST, SGST and IGST split (India)',
      longDesc:
        'Calculate GST for India: add GST to a price or remove it from an inclusive amount, at 5%, 18%, 40% or any rate, with the CGST + SGST split for sales within a state or IGST for sales between states. A custom rate also works for GST in Australia, New Zealand, Canada and elsewhere.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('mode', 'Calculate', [['add', 'Add GST (price excludes GST)'], ['remove', 'Remove GST (price includes GST)']]),
          field('amount', 'Amount', 'number', { min: 0, default: 1000 }),
          select(
            'rate',
            'GST rate',
            [
              ['5', '5% (merit rate)'],
              ['18', '18% (standard rate)'],
              ['40', '40% (special rate)'],
              ['0', '0% (exempt)'],
              ['0.25', '0.25% (rough diamonds)'],
              ['3', '3% (gold, silver)'],
              ['12', '12% (old rate)'],
              ['28', '28% (old rate)'],
              ['custom', 'Other rate...'],
            ],
            '18'
          ),
          when(field('customRate', 'GST rate (%)', 'number', { min: 0, max: 100 }), 'rate', 'custom'),
          select('supply', 'Type of sale', [['intra', 'Within the same state (CGST + SGST)'], ['inter', 'Between states / imports (IGST)'], ['none', 'Not in India (no split)']]),
        ],
      },
      guide: {
        howItWorks: [
          'Adding GST: GST = amount × rate ÷ 100, and the total is amount + GST. ₹1,000 at 18% is ₹180 GST, ₹1,180 in total.',
          'Removing GST from an inclusive price: taxable value = amount ÷ (1 + rate ÷ 100). ₹1,180 including 18% GST is ₹1,000 + ₹180.',
          'Within a state, GST is split equally into Central GST (CGST) and State GST (SGST, or UTGST in union territories) - 9% + 9% for 18%. Between states, the whole amount is Integrated GST (IGST).',
        ],
        requirements: ['An amount, the GST rate for the goods or service, and whether the sale is within one state or between states.'],
        tips: [
          'Since 22 September 2025, most goods and services fall under two main slabs - 5% and 18% - with 40% for a short list of luxury and "sin" goods. The 12% and 28% options are for checking older invoices.',
          'The place of supply decides CGST + SGST or IGST: same state as the supplier means CGST + SGST.',
          'For Australia (10%), New Zealand (15%) or Canada (5% GST), choose "Other rate" and "Not in India" to see plain amounts without the CGST/SGST split.',
        ],
        limitations: ['Rates for specific goods and services change - check the official GST rate schedule (CBIC) for your item. Compensation cess and TDS/TCS are not included.'],
        privacy: browserOnly,
        examples: [
          { label: 'Add 18% GST to ₹1,000', input: { mode: 'add', amount: 1000, rate: '18' } },
          { label: 'Remove 5% from ₹2,100', input: { mode: 'remove', amount: 2100, rate: '5' } },
          { label: 'Inter-state (IGST)', input: { mode: 'add', amount: 25000, rate: '18', supply: 'inter' } },
          { label: 'Australia 10%', input: { mode: 'add', amount: 250, rate: 'custom', customRate: 10, supply: 'none' } },
        ],
      },
      faqs: [
        { q: 'How do I calculate GST?', a: 'Multiply the amount by the GST rate ÷ 100. For ₹5,000 at 18%: 5,000 × 0.18 = ₹900 GST, so the total is ₹5,900.' },
        { q: 'How do I remove GST from an inclusive amount?', a: 'Divide by (1 + rate ÷ 100). ₹5,900 including 18% GST: 5,900 ÷ 1.18 = ₹5,000 taxable value, and ₹900 is GST.' },
        { q: 'What is the difference between CGST, SGST and IGST?', a: 'For a sale within one state, GST is shared equally between the Centre (CGST) and the state (SGST). For a sale from one state to another, or an import, the Centre collects it all as IGST and passes the state share on.' },
        { q: 'What are the current GST rates?', a: 'From 22 September 2025 the main slabs are 5% and 18%, with a 40% rate for a small set of luxury and sin goods, plus special rates such as 3% for gold and 0.25% for rough diamonds. Always confirm the rate for your specific item.' },
      ],
    },

    // Loan / EMI
    {
      name: 'Loan EMI Calculator',
      slug: 'loan-emi-calculator',
      shortDesc: 'Monthly loan payment (EMI), total interest and repayment schedule',
      longDesc:
        'Work out the monthly payment (EMI) for a home, car, personal or education loan, the total interest you will pay over the term, and a year-by-year or month-by-month amortization schedule showing how much goes to principal and interest.',
      type: 'FUN',
      featured: true,
      processorConfig: {
        ...calc,
        options: [
          field('principal', 'Loan amount', 'number', { min: 1, default: 500000 }),
          field('rate', 'Interest rate (% per year)', 'number', { min: 0, max: 100, default: 9 }),
          field('tenure', 'Loan term', 'number', { min: 1, default: 5 }),
          select('tenureUnit', 'Term in', [['years', 'Years'], ['months', 'Months']]),
          select('schedule', 'Schedule', [['yearly', 'Year by year'], ['monthly', 'Month by month']]),
          ...loanMoreOptions(),
        ],
      },
      guide: {
        howItWorks: [
          'The EMI (equated monthly instalment) uses the standard amortizing loan formula: EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan, r the monthly rate (annual rate ÷ 12 ÷ 100) and n the number of months.',
          'Each month, interest is charged on the balance still owed; the rest of the EMI pays down the principal. Early payments are mostly interest, later ones mostly principal.',
          'The schedule follows the balance month by month until it reaches zero, and adds up the interest you pay in total.',
          'Under "Add prepayments and a start date", enter your first EMI date to see the payoff date, and extra payments (monthly, yearly or one-time) to see how much sooner the loan ends and the interest you save. The balance chart compares the loan with and without them.',
        ],
        requirements: ['The loan amount, the yearly interest rate, and how long you will take to repay it.'],
        tips: [
          'A longer term lowers the EMI but raises the total interest a lot - compare 15 and 30 years for a home loan.',
          'Even a small rate cut matters on big loans: try 8.5% against 9% on the same amount.',
          'Paying a little extra early on reduces the principal fastest, because that is when interest is highest.',
        ],
        limitations: [
          'Assumes a fixed rate for the whole term. Floating-rate loans change when the rate does.',
          'Processing fees, insurance and taxes are not included - ask your lender for the APR or total cost.',
        ],
        privacy: browserOnly,
        examples: [
          { label: 'Car loan 5L, 9%, 5 years', input: { principal: 500000, rate: 9, tenure: 5 } },
          { label: 'Home loan 25L, 8.5%, 20 years', input: { principal: 2500000, rate: 8.5, tenure: 20 } },
          { label: 'Personal loan 10,000 @ 12%, 24 months', input: { principal: 10000, rate: 12, tenure: 24, tenureUnit: 'months', schedule: 'monthly' } },
          { label: '50L home loan + 5,000 extra a month', input: { principal: 5000000, rate: 8.5, tenure: 20, more: true, extraMonthly: 5000 } },
        ],
      },
      faqs: [
        { q: 'What is EMI?', a: 'Equated Monthly Instalment: the fixed amount you pay each month on a loan. Each payment covers that month\'s interest and repays part of the loan, so the loan is fully paid off at the end of the term.' },
        { q: 'How is EMI calculated?', a: 'EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), with P the loan amount, r the monthly interest rate and n the number of months. For 1,00,000 at 10% a year for 12 months, the EMI is about 8,792.' },
        { q: 'How can I reduce my EMI?', a: 'Choose a longer term, make a bigger down payment to borrow less, or negotiate a lower interest rate. A longer term increases the total interest, though.' },
        { q: 'Does prepaying a loan help?', a: 'Yes. Extra payments go straight to the principal, which reduces future interest and can shorten the loan. Check whether your lender charges a prepayment fee.' },
        { q: 'When will my loan be paid off?', a: 'Tick "Add prepayments and a start date" and enter the date of your first EMI - the calculator shows the month of your last EMI, and how much earlier it comes if you prepay.' },
      ],
    },

    // PayPal & Stripe fees
    {
      name: 'PayPal & Stripe Fee Calculator',
      slug: 'paypal-stripe-fee-calculator',
      shortDesc: 'How much you receive after PayPal or Stripe fees - or what to charge',
      longDesc:
        'See how much of a payment you keep after PayPal, Stripe and other card processing fees, or how much to charge so you receive an exact amount. Compare typical PayPal and Stripe rates side by side, or enter your own percentage and fixed fee.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          field('amount', 'Amount', 'number', { min: 0, default: 100 }),
          select('mode', 'I want to know', [['receive', 'How much I receive from this payment'], ['charge', 'How much to charge to receive this amount']]),
          select('preset', 'Fee', [
            ['paypal-us', 'PayPal US checkout - 3.49% + 0.49'],
            ['paypal-intl', 'PayPal international - 4.99% + 0.49'],
            ['paypal-friends', 'PayPal friends & family by card - 2.9% + 0.30'],
            ['stripe-us', 'Stripe US cards - 2.9% + 0.30'],
            ['stripe-intl', 'Stripe international cards - 4.4% + 0.30'],
            ['stripe-eu', 'Stripe EEA cards - 1.5% + 0.25'],
            ['custom', 'Custom rate...'],
          ]),
          when(field('percent', 'Percentage fee (%)', 'number', { min: 0, max: 99 }), 'preset', 'custom'),
          when(field('fixed', 'Fixed fee per payment', 'number', { min: 0 }), 'preset', 'custom'),
        ],
      },
      guide: {
        howItWorks: [
          'Card processors usually charge a percentage of the payment plus a fixed fee: fee = amount × percent ÷ 100 + fixed fee.',
          'To receive an exact amount, the tool solves the fee formula backwards: charge = (amount you want + fixed fee) ÷ (1 − percent ÷ 100). Simply adding the fee on top is not enough, because the fee is also charged on the extra.',
          'The table compares the typical published rates of PayPal and Stripe for the same amount, so you can see which costs less.',
        ],
        requirements: ['The payment amount. For other providers or negotiated rates, choose Custom and enter the percentage and fixed fee.'],
        tips: [
          'International payments and currency conversion add extra fees with both PayPal and Stripe (often 1-1.5% each).',
          'Fixed fees hurt small payments most: on a 5.00 payment, 0.49 is almost 10%.',
          'Many sellers set prices slightly higher, or bundle small orders, to cover processing fees.',
        ],
        limitations: [
          'Fees are typical published rates in USD (EUR for Stripe EEA) and change from time to time; they vary by country, payment method, volume and account type. Check PayPal\'s and Stripe\'s current pricing pages for your exact rate.',
          'Currency conversion, dispute, payout and chargeback fees are not included.',
        ],
        privacy: browserOnly,
        examples: [
          { label: 'PayPal on 100', input: { amount: 100, preset: 'paypal-us' } },
          { label: 'Stripe on 49.99', input: { amount: 49.99, preset: 'stripe-us' } },
          { label: 'Charge to receive 500', input: { amount: 500, mode: 'charge', preset: 'paypal-us' } },
          { label: 'Custom 2.5% + 0.20', input: { amount: 250, preset: 'custom', percent: 2.5, fixed: 0.2 } },
        ],
      },
      faqs: [
        { q: 'How much does PayPal take from 100?', a: 'With the typical US checkout rate of 3.49% + 0.49, the fee on 100 is 3.98, so you receive 96.02. International payments cost more.' },
        { q: 'What are Stripe\'s fees?', a: 'In the US, Stripe\'s standard rate for domestic cards is 2.9% + 30¢ per successful charge, with extra for international cards and currency conversion. Rates differ by country - in Europe, standard EEA cards are 1.5% + €0.25.' },
        { q: 'How do I charge a customer so I receive the full amount?', a: 'Use "How much to charge": the tool calculates (amount + fixed fee) ÷ (1 − percentage). To receive 100 with 2.9% + 0.30, charge 103.30. Check that passing fees on is allowed where you sell.' },
        { q: 'Are PayPal fees the same everywhere?', a: 'No. They depend on your country, the buyer\'s country, the type of transaction and your account. Use Custom to enter the rate shown in your PayPal account.' },
      ],
    },

    // Hours
    {
      name: 'Hours Calculator',
      slug: 'hours-calculator',
      shortDesc: 'Hours between two times, timesheet totals and pay',
      longDesc:
        'Work out the hours and minutes between two times - including overnight shifts and unpaid breaks - in hours and minutes and decimal hours. Add up a whole week\'s timesheet and calculate pay at an hourly rate.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('mode', 'Calculate', [['between', 'Hours between two times'], ['timesheet', 'Add up a timesheet (several shifts)']]),
          when(field('start', 'Start time', 'time', { default: '09:00' }), 'mode', 'between'),
          when(field('end', 'End time', 'time', { default: '17:30' }), 'mode', 'between'),
          when(field('breakMinutes', 'Unpaid break (minutes)', 'number', { min: 0, default: 30 }), 'mode', 'between'),
          when(field('shifts', 'Shifts - one per line: start - end, break minutes', 'textarea', { placeholder: 'Mon 09:00 - 17:30, 30\nTue 08:45 - 17:00, 45\nWed 22:00 - 06:00' }), 'mode', 'timesheet'),
          field('rate', 'Hourly pay rate (optional)', 'number', { min: 0 }),
        ],
      },
      guide: {
        howItWorks: [
          'The start time is subtracted from the end time. If the end is earlier than the start, the shift is taken to run past midnight (22:00 to 06:00 is 8 hours).',
          'The unpaid break is subtracted, and the result is shown both as hours and minutes (7h 45m) and as decimal hours (7.75) - the format payroll systems use.',
          'In timesheet mode, each line is one shift. A label like "Mon" before the times is kept, and a number after a comma is the break in minutes.',
          'With an hourly rate, pay = decimal hours × rate.',
        ],
        requirements: ['Start and end times, in 24-hour (17:30) or 12-hour (5:30 pm) format.'],
        tips: [
          'To convert minutes to decimal hours, divide by 60: 45 minutes = 0.75 hours, 20 minutes ≈ 0.33.',
          'Paste a column of shifts from a spreadsheet into timesheet mode to total a week or a month.',
          'Overtime rules differ by country and contract - multiply overtime hours by the higher rate separately.',
        ],
        limitations: ['A single shift can be at most 24 hours.', 'Daylight-saving clock changes during a shift are not adjusted for.'],
        privacy: browserOnly,
        examples: [
          { label: '9:00 - 17:30, 30 min break', input: { mode: 'between', start: '09:00', end: '17:30', breakMinutes: 30 } },
          { label: 'Night shift', input: { mode: 'between', start: '22:00', end: '06:30', breakMinutes: 0 } },
          { label: 'Weekly timesheet + pay', input: { mode: 'timesheet', shifts: 'Mon 09:00 - 17:30, 30\nTue 08:45 - 17:00, 45\nWed 09:00 - 13:00\nThu 12:00 - 20:15, 30\nFri 09:00 - 17:00, 60', rate: 18.5 } },
        ],
      },
      faqs: [
        { q: 'How do I calculate hours worked?', a: 'Subtract the start time from the end time, then subtract any unpaid break. 08:30 to 17:00 with a 30-minute break is 8 hours.' },
        { q: 'How do I convert hours and minutes to decimal?', a: 'Divide the minutes by 60 and add them to the hours. 7 hours 45 minutes = 7 + 45 ÷ 60 = 7.75 hours.' },
        { q: 'How are overnight shifts calculated?', a: 'When the end time is earlier than the start, the shift crosses midnight, so 24 hours is added: 22:00 to 06:00 is 8 hours.' },
      ],
    },

    // Calories / TDEE
    {
      name: 'Calorie Calculator',
      slug: 'calorie-calculator',
      shortDesc: 'Daily calories (TDEE and BMR) to maintain, lose or gain weight',
      longDesc:
        'Estimate how many calories you burn a day (TDEE) and your basal metabolic rate (BMR) from your age, sex, height, weight and activity level, with daily calorie targets for losing, maintaining or gaining weight. Metric or imperial units.',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('sex', 'Sex', [['female', 'Female'], ['male', 'Male']]),
          field('age', 'Age (years)', 'number', { min: 15, max: 80, default: 30 }),
          select('units', 'Units', [['metric', 'Metric (cm, kg)'], ['imperial', 'Imperial (ft/in, lb)']]),
          when(field('heightCm', 'Height (cm)', 'number', { min: 120, max: 230, default: 165 }), 'units', 'metric'),
          when(field('weightKg', 'Weight (kg)', 'number', { min: 30, max: 300, default: 65 }), 'units', 'metric'),
          when(field('heightFt', 'Height (feet)', 'number', { min: 4, max: 7, default: 5 }), 'units', 'imperial'),
          when(field('heightIn', 'Height (inches)', 'number', { min: 0, max: 11.9, default: 6 }), 'units', 'imperial'),
          when(field('weightLb', 'Weight (lb)', 'number', { min: 66, max: 660, default: 145 }), 'units', 'imperial'),
          select(
            'activity',
            'Activity level',
            [
              ['1.2', 'Sedentary - little or no exercise'],
              ['1.375', 'Light - exercise 1-3 days a week'],
              ['1.55', 'Moderate - exercise 3-5 days a week'],
              ['1.725', 'Active - hard exercise 6-7 days a week'],
              ['1.9', 'Very active - physical job or training twice a day'],
            ],
            '1.375'
          ),
        ],
      },
      guide: {
        howItWorks: [
          'Your basal metabolic rate (BMR) - the energy your body uses at complete rest - is estimated with the Mifflin-St Jeor equation, which research has found to be the most accurate of the common formulas: 10 × weight (kg) + 6.25 × height (cm) − 5 × age, + 5 for men or − 161 for women.',
          'BMR is multiplied by an activity factor (1.2 to 1.9) to give your total daily energy expenditure (TDEE): the calories you burn on a typical day.',
          'About 7,700 kcal equals 1 kg of body fat (3,500 kcal per pound), so eating 500 kcal a day below TDEE loses roughly 0.5 kg (1 lb) a week. The table shows targets for each goal.',
        ],
        requirements: ['Your age (15-80), sex, height, weight and a realistic activity level.'],
        tips: [
          'Most people overestimate their activity level - if in doubt, pick the lower one.',
          'Treat the result as a starting point: track your weight for 2-3 weeks and adjust by 100-200 kcal if it moves faster or slower than planned.',
          'Losing about 0.5-1% of body weight a week is sustainable for most people.',
          'Eating enough protein (about 1.6 g per kg of body weight) helps keep muscle while losing fat.',
        ],
        limitations: [
          'Formulas estimate averages; individuals vary by around 10% because of muscle mass, genetics and health conditions.',
          'Not suitable for children, pregnancy, breastfeeding or medical conditions - ask a doctor or registered dietitian.',
          'Targets below about 1,200 kcal (women) or 1,500 kcal (men) a day are flagged: very low intakes should be medically supervised.',
        ],
        privacy: 'Your details are used only in your browser to do the calculation. Nothing is stored or sent anywhere.',
        examples: [
          { label: 'Woman, 30, moderate', input: { sex: 'female', age: 30, units: 'metric', heightCm: 165, weightKg: 62, activity: '1.55' } },
          { label: 'Man, 40, sedentary (imperial)', input: { sex: 'male', age: 40, units: 'imperial', heightFt: 5, heightIn: 10, weightLb: 190, activity: '1.2' } },
          { label: 'Active 25-year-old man', input: { sex: 'male', age: 25, units: 'metric', heightCm: 180, weightKg: 78, activity: '1.725' } },
        ],
      },
      faqs: [
        { q: 'How many calories should I eat a day?', a: 'To maintain your weight, about your TDEE - typically 1,800-2,400 kcal for women and 2,200-3,000 for men, depending on size and activity. Enter your details for a personal estimate.' },
        { q: 'What is the difference between BMR and TDEE?', a: 'BMR is what your body burns at complete rest just to stay alive. TDEE adds everything else - walking, work, exercise and digestion - so it is the number to use for eating targets.' },
        { q: 'How many calories should I cut to lose weight?', a: 'A deficit of about 500 kcal a day loses roughly 0.5 kg (1 lb) a week. Larger deficits work faster but are harder to sustain and can cost muscle.' },
        { q: 'How accurate is this calculator?', a: 'The Mifflin-St Jeor equation is usually within about 10% for healthy adults. Use the result as a starting point and adjust based on how your weight actually changes.' },
      ],
    },

    // CPM
    {
      name: 'CPM Calculator',
      slug: 'cpm-calculator',
      shortDesc: 'Cost per thousand impressions, campaign cost or impressions - plus CTR and CPC',
      longDesc:
        'Calculate CPM (cost per 1,000 ad impressions) from your ad spend and impressions, or solve for the campaign cost or the number of impressions you will get. Add clicks to see click-through rate (CTR) and cost per click (CPC).',
      type: 'FUN',
      processorConfig: {
        ...calc,
        options: [
          select('solve', 'Calculate', [['cpm', 'CPM (from cost and impressions)'], ['cost', 'Campaign cost (from CPM and impressions)'], ['impressions', 'Impressions (from cost and CPM)']]),
          when(field('cost', 'Total cost', 'number', { min: 0, default: 500 }), 'solve', 'cpm', 'impressions'),
          when(field('impressions', 'Impressions', 'number', { min: 0, default: 100000 }), 'solve', 'cpm', 'cost'),
          when(field('cpm', 'CPM (cost per 1,000 impressions)', 'number', { min: 0 }), 'solve', 'cost', 'impressions'),
          field('clicks', 'Clicks (optional)', 'number', { min: 0 }),
        ],
      },
      guide: {
        howItWorks: [
          'CPM ("cost per mille", mille being Latin for thousand) = total cost ÷ impressions × 1,000.',
          'Rearranged, cost = CPM × impressions ÷ 1,000, and impressions = cost ÷ CPM × 1,000.',
          'With clicks, click-through rate (CTR) = clicks ÷ impressions × 100 and cost per click (CPC) = cost ÷ clicks.',
        ],
        requirements: ['Two of the three values: cost, impressions and CPM.'],
        tips: [
          'Use CPM to compare the cost of reach across platforms; use CPC or cost per conversion to compare results.',
          'A low CPM is not a good deal if hardly anyone clicks - always look at CTR too.',
          'Publishers can use the same formula for earnings: RPM = revenue ÷ page views × 1,000.',
        ],
        privacy: browserOnly,
        examples: [
          { label: '500 for 100,000 views', input: { solve: 'cpm', cost: 500, impressions: 100000 } },
          { label: 'Budget for 250k at CPM 12', input: { solve: 'cost', cpm: 12, impressions: 250000 } },
          { label: 'Reach for 1,000 at CPM 8 + clicks', input: { solve: 'impressions', cost: 1000, cpm: 8, clicks: 250 } },
        ],
      },
      faqs: [
        { q: 'What is CPM in advertising?', a: 'Cost per mille: what an advertiser pays for 1,000 ad impressions (views). A 10 CPM means 1,000 impressions cost 10.' },
        { q: 'How do I calculate CPM?', a: 'Divide the total cost by the number of impressions and multiply by 1,000. 300 spent on 60,000 impressions: 300 ÷ 60,000 × 1,000 = 5 CPM.' },
        { q: 'What is the difference between CPM, CPC and CPA?', a: 'CPM is the price per 1,000 views, CPC the price per click, and CPA the price per action (a sale or sign-up). They measure cost at different stages of the funnel.' },
        { q: 'What is a good CPM?', a: 'It varies widely by platform, country, audience and season - from under 2 for broad display ads to over 30 for narrowly targeted audiences. Compare against your own past campaigns and industry benchmarks.' },
      ],
    },
  ],
};

/** Calculators defined in fun.ts that belong in this category */
export const MOVED_CALCULATORS = ['age-calculator', 'between-dates-calculator', 'bmi-calculator', 'profit-calculator', 'interest-calculator', 'gpa-calculator', 'scientific-calculator'];
