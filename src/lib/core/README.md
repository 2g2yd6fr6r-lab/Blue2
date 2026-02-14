# ZONE 1: CORE BUSINESS LOGIC

## PROTECTION LEVEL: MAXIMUM

This directory contains the critical business logic for Project Blue. These files implement Australian tax law, FIFO parcel tracking, and CGT calculations.

## FILES

| File | Purpose | Lines |
|------|---------|-------|
| `transactions.ts` | BUY/SELL flows, FIFO algorithm, parcel management, reversals | ~820 |
| `cgt.ts` | CGT summaries, unrealized gains, financial year calculations | ~170 |
| `cgt-utils.ts` | Core CGT helpers: discount eligibility, FY calculation, tax computation | ~50 |
| `index.ts` | Barrel exports | - |

## RULES FOR MODIFICATION

### Before ANY Change:
1. **Read and understand** the existing code fully
2. **Run existing tests**: `npm test -- --testPathPattern=core`
3. **Understand downstream effects** - these functions are used by API routes and services

### During Changes:
4. **Write tests FIRST** for the change you're making
5. **Preserve business rules** documented below
6. **Use Prisma transactions** for any multi-step database operations

### After Changes:
7. **Run full test suite**: `npm test`
8. **Document changes** in CHANGELOG.md
9. **Review CGT calculations** - errors here mean incorrect tax reporting

## CRITICAL BUSINESS RULES (DO NOT BREAK)

### FIFO Selling (transactions.ts)
```
Parcels are sold in order of acquiredDate ASC (oldest first)
- Line 125: orderBy: { acquiredDate: 'asc' }
- Each parcel tracks remainingQuantity independently
- Multiple parcels may be used for a single sale
```

### CGT Discount Eligibility (cgt-utils.ts)
```
Asset held > 365 days = 50% discount on capital gains
- ONLY for TRUST and PERSONAL entities
- COMPANY entities NEVER get discount
- Losses (negative gains) are NOT discounted
```

### Australian Financial Year (cgt-utils.ts)
```
FY runs July 1 to June 30
- July-December = current year to next year (e.g., Jul 2024 = "2024-25")
- January-June = previous year to current year (e.g., Jan 2024 = "2023-24")
```

### Position Management (transactions.ts)
```
- Position.quantity = sum of all parcel.remainingQuantity
- Position.averageCost = weighted average from parcels
- Position is DELETED when quantity reaches 0
```

### Parcel Cost Base (transactions.ts)
```
- costBase = (quantity * price) + fees at time of purchase
- Capital returns REDUCE costBase proportionally
- Cost per unit = costBase / quantity (NOT remainingQuantity)
```

## DEPENDENCIES

```
transactions.ts
├── imports: cgt-utils.ts (getFinancialYear, qualifiesForCGTDiscount, calculateCGT)
├── imports: ../prisma.ts
└── called by: /api/transactions/**, /api/portfolios/**/holdings/**

cgt.ts
├── imports: cgt-utils.ts (getFinancialYear)
├── imports: ../prisma.ts
└── called by: /api/reports/**, dashboard pages

cgt-utils.ts
├── imports: none (pure functions)
└── called by: transactions.ts, cgt.ts, ../utils.ts (re-exports)
```

## TESTING REQUIREMENTS

All changes to this directory require:

1. **Unit tests** for the specific function modified
2. **Integration tests** for the full flow (BUY → SELL → CGT)
3. **Edge case tests**:
   - Selling partial parcels
   - Selling across multiple parcels
   - Position liquidation (quantity → 0)
   - Reversing transactions
   - Capital returns on multiple parcels

## KNOWN EDGE CASES

### Transaction Reversal (transactions.ts:504-508)
When reversing a SELL that fully liquidated a position, the system throws an error because the position no longer exists. Manual recreation of BUY transactions is required.

```typescript
// Line 504-508
} else {
  throw new Error('Cannot reverse sell: position was fully liquidated. Recreate the buy transactions first.');
}
```

## CONTACT

If you're unsure about a change to this code, it's better to ask than to break tax calculations.
