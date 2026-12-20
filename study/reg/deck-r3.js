// R3 · Entity Taxation — reworded study cards (original phrasing, same meaning).
export default String.raw`
## C Corporation Overview

Q: Can corporations deduct bad debts?
A:
- Accrual-basis taxpayers:
  - must use the specific charge-off (direct write-off) method, not the allowance method;
  - deduct a debt when it becomes worthless.
- Cash-basis taxpayers:
  - get no deduction, because the amount was never included in income;
  - exception: a deposited check that bounced after being counted as income.

Q: How is a corporation's business interest expense deduction limited?
A:
- The deduction can't exceed: (1) business interest income + (2) 30% of adjusted taxable income (ATI) + (3) floor plan financing interest.
- Disallowed interest carries forward indefinitely.
- Exempt if average gross receipts for the prior three years are $32 million or less (2026).

Q: How do corporations deduct charitable contributions?
A:
Two limits apply — a 1% floor and a 10% ceiling:
- 1% floor: contributions equal to the first 1% of ATI aren't deductible.
- 10% ceiling: total contributions are deductible only up to 10% of ATI. Since the first 1% is lost, the most that can be deducted is 9% of ATI.

ATI here = taxable income before deducting:
- charitable contributions
- the dividends-received deduction
- any capital loss carryback

Q: How are a corporation's disallowed charitable contributions carried forward?
A:
- If contributions exceeded the 10% ceiling: amounts disallowed by both the 1% floor and the 10% ceiling carry forward up to five years.
- If contributions did not exceed the 10% ceiling: the amount lost to the 1% floor does not carry forward.

Q: When can a corporation deduct life insurance premiums it pays?
A:
Premiums on key-employee policies are not deductible when the corporation is a direct or indirect beneficiary.
If the insured employees choose the beneficiaries, the corporation deducts the premiums as an employee benefit.

Q: What are the three tiers of the dividends-received deduction?
A:
!| Ownership | DRD |
| Under 20% | 50% of dividends, limited to 50% of taxable income |
| 20% to under 80% | 65% of dividends, limited to 65% of taxable income |
| 80% or more (affiliated) | 100% |

Q: How much in organizational and start-up costs can a corporation deduct in the year incurred?
A:
- Up to $5,000 of start-up costs and, separately, up to $5,000 of organizational costs can be expensed right away.
- Each $5,000 allowance shrinks dollar-for-dollar once that category's costs exceed $50,000.
- The rest is amortized straight-line over 15 years (180 months), starting the month business begins.

## Differences Between Book and Tax

Q: Name some trade or business expenses that aren't deductible.
A:
- Bad debts under the allowance method (only direct write-off is allowed)
- Business entertainment
- Business meals (generally 50% disallowed)
- Political contributions
- Pay above $1 million per year for each of the top five officers
- Federal income taxes
- Fines and penalties

Q: What are temporary book/tax differences, and what are some examples?
A:
Items that total the same over time but hit book income and taxable income in different periods.
Income examples:
- Installment sales
- Rents and royalties received in advance

Expense examples:
- Bad debt expense
- Warranty expense
- Depreciation
- Start-up and organizational costs
- Accrued bonuses and vacation pay

Q: What are permanent book/tax differences, and what are some examples?
A:
Items that are:
- counted for book purposes but never for tax; or
- counted for tax purposes but never for book.

Examples:
- State and municipal bond interest (not taxable)
- Key-employee life insurance proceeds (not taxable)
- Premiums on key-employee life insurance (not deductible)
- Fines, penalties, and political contributions (not deductible)
- Entertainment (not deductible)
- Business interest expense
- Meals (generally 50% not deductible)
- Federal income taxes

## C Corporation Tax Computations and Credits

Q: What is the accumulated earnings tax?
A:
A penalty tax on earnings kept beyond what the business reasonably needs.
A corporation may accumulate $250,000 (or whatever its business reasonably needs) without penalty; for personal service corporations the safe amount is $150,000.
The tax is a flat 20% of the unreasonable accumulation.

Q: What is a personal holding company?
A:
A corporation that meets both tests:
- Ownership: five or fewer individuals own over 50% of the stock's value at any point in the last half of the year; and
- Income: at least 60% of adjusted ordinary gross income is personal holding company income.

It owes an extra 20% tax on undistributed personal holding company income.

Q: What income counts as personal holding company income?
A:
- Net rents (when under 50% of ordinary gross income)
- Taxable interest
- Royalties (except mineral, oil, gas, or copyright royalties)
- Dividends from unrelated domestic corporations

## Calculating Loss Limitations for C Corporations

Q: What are the general NOL carryforward rules?
A:
- NOLs from before 2018: carry forward 20 years.
- NOLs from 2018 on: carry forward indefinitely.
- Post-2017 NOLs carried into tax years after 2020 can offset only 80% of taxable income (computed after using any pre-2018 NOLs).

Q: How does a corporation treat capital gains and losses?
A:
- All of the year's capital gains and losses are netted; short- vs. long-term doesn't matter.
- Net capital gain: taxed at the regular corporate rate.
- Net capital loss:
  - carries back 3 years, forward 5 years;
  - can offset only net capital gains in those years.

## S Corporation Overview

Q: What does it take to qualify as an S corporation?
A:
- A domestic corporation
- Only one class of stock (voting differences in common stock are allowed)
- No more than 100 shareholders
- Only eligible shareholders:
  - individuals (but not nonresident aliens)
  - estates
  - certain trusts
  - certain qualified retirement plans (not IRAs)
  - Section 501(c)(3) charities

Q: What are the rules for electing S corporation status?
A:
- Every shareholder must consent.
- Filed by March 15 of Year 1: effective January 1 of Year 1.
- Filed after March 15 of Year 1: effective January 1 of Year 2.

Q: Which tax year must an S corporation use?
A:
A calendar year, unless it shows a valid business purpose for a fiscal year.

Q: What ends S corporation status?
A:
- Shareholders owning a majority of the stock agree to revoke it.
- The corporation stops meeting one or more eligibility requirements.
- Passive income exceeds 25% of gross receipts for three years in a row while the corporation has C corporation earnings and profits at the end of each of those years.

Q: Which items are separately stated on an S corporation's Schedule K?
A:
Examples:
- Rental real estate income or loss
- Portfolio income (interest, dividends, royalties, and all capital gains and losses)
- Net Section 1231 gain or loss
- Charitable contributions
- Section 179 expense

Q: How is a shareholder's basis in S corporation stock computed?
A:
Initial basis (contributions)
+ Additional contributions
+ Income and gain items (ordinary business income, separately stated income/gains, tax-exempt income)
− Distributions to shareholders
− Nondeductible expenses
− Loss and deduction items (ordinary business loss, separately stated losses/deductions)
= Ending stock basis

Q: Explain the tax basis limitation for S corporation shareholders.
A:
- Shareholders can deduct passed-through losses only up to their tax basis.
- Tax basis = stock basis + loans the shareholder made directly to the S corporation.
- Losses above tax basis are suspended and carried forward indefinitely until basis is restored in a later year.

Q: What is an S corporation's accumulated adjustments account (AAA)?
A:
The earnings (retained earnings) built up while the corporation has been an S corporation.
Distributions can't push AAA below zero, but losses and deductions can make it negative.

Q: What increases and decreases AAA?
A:
- Increases:
  - ordinary business income
  - separately stated taxable income and gains
- Decreases:
  - ordinary business losses
  - separately stated losses and deductions
  - nondeductible expenses (other than those tied to tax-exempt income)
  - distributions (but not below zero)

## Partnership Overview

Q: How are partnership income and losses reported to partners?
A:
On each partner's Schedule K-1, including:
1. Ordinary business income or loss
2. Guaranteed payments
3. Net rental real estate income or loss
4. Interest income
5. Dividend income
6. Capital gains and losses
7. Net Section 1231 gain or loss
8. Charitable contributions
9. Section 179 expense
10. Investment interest expense
11. Partners' health insurance premiums
12. Partners' retirement plan contributions
13. Tax credits

Q: How are a partner's guaranteed payments taxed?
A:
The partnership deducts them, and they flow through to partners on Schedule K-1 as part of ordinary business expenses.
The receiving partner isn't an employee, so the payment is self-employment income on the partner's own return.

Q: How is a partner's basis in a partnership interest computed?
A:
Beginning capital account (contributions minus liabilities other partners assume)
+ Partner's share of all income and gains (ordinary, separately stated, tax-exempt)
− Partner's share of all losses and deductions (ordinary, separately stated, nondeductible) and distributions
= Ending capital account
+ Partner's share of partnership liabilities
= Ending tax basis in the partnership interest

Q: How is a single-member LLC taxed?
A:
It's a disregarded entity — taxed like a sole proprietorship — unless it elects corporate treatment.

Q: By default, how is a two-member LLC taxed if it hasn't elected corporate status?
A:
As a partnership.

Q: How are LLCs taxed in general?
A:
Two or more owners: taxed as a partnership unless it elects to be a corporation.
One owner: treated as a sole proprietorship if the owner is an individual; folded into the owner's taxable income if the owner is a C corporation.

## Tax-Exempt Organization Overview

Q: Which four kinds of Section 501(c)(3) organizations are public charities rather than Section 509 private foundations?
A:
- Publicly supported churches, schools/colleges/universities, and hospitals or qualified medical research organizations
- Other broadly, publicly supported organizations with limited investment and unrelated business income
- Not-for-profits that support public charities
- Organizations that test products for public safety

Q: For what purposes must a Section 501(c)(3) organization be organized and operated?
A:
Exclusively for one or more of these:
- Religious
- Charitable
- Scientific
- Testing for public safety
- Literary
- Educational
- Promoting national or international amateur sports competition
- Preventing cruelty to children or animals

## State and Local Tax Issues

Q: What usually goes into the apportionment factor used to divide income among states?
A:
The share of the corporation's property, payroll, and sales located in the state.
`;
