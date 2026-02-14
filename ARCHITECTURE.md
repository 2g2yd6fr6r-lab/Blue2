# Project Blue - Architecture Documentation

## Overview

Project Blue is a portfolio management system for Australian family offices. It tracks investments across multiple entities (Trusts, Companies, Personal portfolios) with Capital Gains Tax (CGT) tracking and FIFO parcel management.

---

## Compartmentalization Strategy

The codebase is organized into protection zones to:
1. Protect critical business logic from accidental changes
2. Enable working with smaller context windows
3. Clearly define modification rules for each area

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              ZONE MAP                                    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  🔴 ZONE 1: CORE (src/lib/core/)                                       │
│     Protection: MAXIMUM - Tests required before/after changes           │
│     Files: transactions.ts, cgt.ts, cgt-utils.ts                       │
│     Purpose: FIFO selling, CGT calculations, Australian tax rules      │
│                                                                         │
│  🟠 ZONE 2: SERVICES (src/lib/services/)                               │
│     Protection: MODERATE - Review required                              │
│     Files: auth.ts, analytics.ts, asset-calculations.ts                │
│     Purpose: Auth, permissions, portfolio analytics                     │
│                                                                         │
│  🟡 ZONE 3: API (src/app/api/**)                                       │
│     Protection: LOW - Thin wrappers only                                │
│     Purpose: Validation + delegation to Zone 1/2                        │
│                                                                         │
│  🟢 ZONE 4: UI (src/components/**, src/app/dashboard/**)               │
│     Protection: NONE - Freely modifiable                                │
│     Purpose: React components, pages, layouts                           │
│                                                                         │
│  ⬜ ZONE 5: SCHEMA (prisma/schema.prisma)                              │
│     Protection: MAXIMUM - Affects entire system                         │
│     Purpose: Database structure                                         │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Directory Structure

```
src/
├── lib/
│   ├── core/                      # 🔴 ZONE 1: Critical Business Logic
│   │   ├── README.md              # Protection rules and documentation
│   │   ├── transactions.ts        # BUY/SELL, FIFO, parcels, reversals
│   │   ├── cgt.ts                 # CGT summaries, unrealized gains
│   │   ├── cgt-utils.ts           # Core CGT helpers (pure functions)
│   │   └── index.ts               # Barrel exports
│   │
│   ├── services/                  # 🟠 ZONE 2: Business Services
│   │   ├── README.md              # Service documentation
│   │   ├── auth.ts                # NextAuth, permissions
│   │   ├── analytics.ts           # Portfolio analytics
│   │   ├── asset-calculations.ts  # Return calculations
│   │   └── index.ts               # Barrel exports
│   │
│   ├── prisma.ts                  # Database client (shared)
│   └── utils.ts                   # Formatting utilities
│
├── app/
│   ├── api/                       # 🟡 ZONE 3: API Routes
│   └── dashboard/                 # 🟢 ZONE 4: UI Pages
│
├── components/                    # 🟢 ZONE 4: UI Components
│
└── types/                         # TypeScript definitions

prisma/
└── schema.prisma                  # ⬜ ZONE 5: Database Schema
```

---

## Core Data Flow

### Transaction → Parcel → Position → CGT Event

```
                                    ┌─────────────────┐
                                    │   USER ACTION   │
                                    │   (BUY/SELL)    │
                                    └────────┬────────┘
                                             │
                                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        POST /api/transactions                            │
│  1. Authenticate user                                                    │
│  2. Validate input (Zod schema)                                         │
│  3. Check entity write access                                            │
│  4. Call createTransaction()                                             │
└────────────────────────────────────────────┬────────────────────────────┘
                                             │
                                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    createTransaction() [transactions.ts]                 │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    Prisma Transaction                            │   │
│  │  (All operations are atomic - rollback on any failure)           │   │
│  │                                                                  │   │
│  │  1. Create Transaction record                                    │   │
│  │                                                                  │   │
│  │  2. If BUY:                                                      │   │
│  │     ├── Find or create Position                                  │   │
│  │     ├── Calculate weighted average cost                          │   │
│  │     └── Create Parcel (remainingQuantity = quantity)             │   │
│  │                                                                  │   │
│  │  3. If SELL:                                                     │   │
│  │     ├── Load Position with Parcels (FIFO order)                  │   │
│  │     ├── Deduct from oldest parcels first                         │   │
│  │     ├── Track oldest acquired date (for CGT discount)            │   │
│  │     ├── Update/delete Position                                   │   │
│  │     └── Create CGTEvent                                          │   │
│  │                                                                  │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## FIFO Algorithm (First In, First Out)

When selling assets, the oldest parcels are sold first for CGT compliance.

```
Example: User holds 100 shares across 3 parcels, sells 75 shares

BEFORE SELL:
┌─────────────────────────────────────────────────────────────────────────┐
│ Parcel 1 (oldest)    │ Parcel 2           │ Parcel 3 (newest)          │
│ Acquired: 2022-01-15 │ Acquired: 2023-03-20│ Acquired: 2024-06-01      │
│ Quantity: 30         │ Quantity: 40        │ Quantity: 30              │
│ Remaining: 30        │ Remaining: 40       │ Remaining: 30             │
│ Cost: $3,000         │ Cost: $4,400        │ Cost: $3,600              │
└─────────────────────────────────────────────────────────────────────────┘

SELL 75 SHARES (FIFO):
1. Sell 30 from Parcel 1 (fully consumed) → CGT discount eligible (>12 months)
2. Sell 40 from Parcel 2 (fully consumed) → CGT discount eligible (>12 months)
3. Sell 5 from Parcel 3 (partial)         → NO discount (<12 months)

AFTER SELL:
┌─────────────────────────────────────────────────────────────────────────┐
│ Parcel 1             │ Parcel 2           │ Parcel 3                   │
│ Remaining: 0         │ Remaining: 0       │ Remaining: 25              │
│ (kept for history)   │ (kept for history) │ Cost: $3,600               │
└─────────────────────────────────────────────────────────────────────────┘

Position.quantity: 25 (was 100)
CGT Event created with:
- costBase: (30 × $100) + (40 × $110) + (5 × $120) = $8,000
- proceeds: 75 × $150 = $11,250
- capitalGain: $3,250
- Discount applied for Parcel 1 & 2 portions
```

---

## CGT Calculation Rules

### Australian Tax Rules Implemented

```typescript
// 1. Financial Year (July 1 - June 30)
getFinancialYear(new Date('2024-07-15')) // → "2024-25"
getFinancialYear(new Date('2024-03-15')) // → "2023-24"

// 2. CGT Discount Eligibility (held > 365 days)
qualifiesForCGTDiscount(acquired, sold) // → boolean

// 3. CGT Calculation with Entity Type
calculateCGT(proceeds, costBase, discountEligible, entityType)
// Returns: { capitalGain, discountAmount, taxableGain }
```

### Discount Rules

| Entity Type | Held > 12 months | Discount |
|-------------|------------------|----------|
| PERSONAL    | Yes              | 50%      |
| TRUST       | Yes              | 50%      |
| COMPANY     | Yes              | 0% (never) |
| Any         | No               | 0%       |
| Loss        | Any              | 0%       |

---

## Database Schema (Key Models)

```
┌──────────────────┐       ┌──────────────────┐       ┌──────────────────┐
│      Entity      │       │      Asset       │       │    Position      │
├──────────────────┤       ├──────────────────┤       ├──────────────────┤
│ id               │───┐   │ id               │───┐   │ id               │
│ name             │   │   │ name             │   │   │ entityId    ────────┐
│ type (TRUST/     │   │   │ code (ticker)    │   │   │ assetId     ────────┤
│   COMPANY/       │   │   │ type (EQUITY/    │   │   │ quantity         │  │
│   PERSONAL)      │   │   │   BOND/PROPERTY) │   │   │ averageCost      │  │
│ abn              │   │   │ entityId    ─────────┤   └──────────────────┘  │
│ tfn              │   │   │ currency         │   │            │            │
└──────────────────┘   │   └──────────────────┘   │            │            │
         │             │            │             │            ▼            │
         │             │            │             │   ┌──────────────────┐  │
         │             │            │             │   │      Parcel      │  │
         │             │            │             │   ├──────────────────┤  │
         │             │            │             │   │ id               │  │
         │             │            │             │   │ positionId  ─────┘  │
         │             │            │             │   │ acquiredDate     │  │
         │             │            │             │   │ quantity         │  │
         │             │            │             │   │ costBase         │  │
         │             │            │             │   │ remainingQuantity│  │
         │             │            │             │   └──────────────────┘  │
         │             │            │             │                         │
         ▼             ▼            ▼             ▼                         │
┌──────────────────────────────────────────────────────────────────────────┐│
│                           Transaction                                     ││
├──────────────────────────────────────────────────────────────────────────┤│
│ id               │ entityId      │ assetId       │ type (BUY/SELL/       ││
│ date             │ quantity      │ price         │   DIVIDEND/INTEREST/  │◄┘
│ fees             │ notes         │ parcelId      │   CAPITAL_RETURN)     │
└──────────────────────────────────────────────────────────────────────────┘
         │
         │ (on SELL only)
         ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                            CGTEvent                                       │
├──────────────────────────────────────────────────────────────────────────┤
│ id               │ entityId      │ assetId       │ transactionId         │
│ eventDate        │ eventType     │ proceeds      │ costBase              │
│ capitalGain      │ discountApplied│ discountAmount│ financialYear        │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Permission Model

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Role Hierarchy                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│    ADMIN ─────────────────────────────────────────────────────────────► │
│      │    Full access to ALL entities                                   │
│      │    Can manage users                                              │
│      │                                                                  │
│      ▼                                                                  │
│    EDITOR ────────────────────────────────────────────────────────────► │
│      │    Read/write to ASSIGNED entities only                         │
│      │    Cannot manage users                                          │
│      │                                                                  │
│      ▼                                                                  │
│    VIEWER ────────────────────────────────────────────────────────────► │
│          Read-only to ASSIGNED entities only                           │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘

Entity Permission:
┌────────────────────────────┐
│ userId + entityId (unique) │
│ accessLevel: FULL | VIEW   │
└────────────────────────────┘
```

---

## API Route Pattern

All API routes follow this pattern:

```typescript
// POST /api/transactions/route.ts

export async function POST(req: Request) {
  // 1. AUTHENTICATE
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 2. VALIDATE INPUT
  const body = await req.json();
  const validated = CreateTransactionSchema.parse(body);

  // 3. CHECK PERMISSIONS
  const hasAccess = await checkEntityWriteAccess(session.user.id, validated.entityId);
  if (!hasAccess) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // 4. DELEGATE TO CORE
  const result = await createTransaction(validated);

  // 5. RETURN RESPONSE
  return NextResponse.json(result);
}
```

---

## Context Window Strategy

When working on specific areas, load only the relevant files:

| Task | Files to Load | ~Lines |
|------|---------------|--------|
| **CGT bug fix** | `core/cgt.ts`, `core/cgt-utils.ts`, `core/transactions.ts:194-217` | ~350 |
| **New analytics report** | `services/analytics.ts`, `core/cgt.ts` | ~440 |
| **Auth change** | `services/auth.ts` | ~180 |
| **UI component** | Just the component file | ~100-300 |
| **New transaction type** | `core/transactions.ts`, `prisma/schema.prisma` | ~900 |
| **API endpoint** | Route file + relevant core/service | ~200 |

---

## Import Patterns

### From Core (Zone 1)
```typescript
// Option 1: Barrel import
import { createTransaction, calculateCGT } from '@/lib/core';

// Option 2: Direct import (for explicit dependencies)
import { calculateCGT } from '@/lib/core/cgt-utils';
```

### From Services (Zone 2)
```typescript
import { checkEntityAccess, getAssetAllocation } from '@/lib/services';
```

### From Utils (Shared)
```typescript
// Formatting + re-exported CGT helpers
import { formatCurrency, getFinancialYear } from '@/lib/utils';
```

---

## Known Edge Cases

### 1. Transaction Reversal with Liquidated Position

**Location:** `core/transactions.ts:504-508`

**Problem:** When reversing a SELL that fully liquidated a position (quantity went to 0), the position no longer exists, making it impossible to restore parcel quantities.

**Current Behavior:** Throws error requiring manual BUY recreation.

**Future Fix:** Store sell metadata to reconstruct position state.

### 2. Capital Return Below Zero

**Location:** `core/transactions.ts:265`

**Problem:** Capital returns that exceed cost base could theoretically create negative cost base.

**Current Behavior:** `Math.max(0, newCostBase)` prevents negative values.

**Note:** This is correct behavior per ATO rules.

---

## Testing Requirements

### Zone 1 (Core) - REQUIRED

Every change to `core/` must have:

1. **Unit tests** for modified functions
2. **Integration tests** for full flows
3. **Edge case coverage:**
   - Partial parcel sales
   - Multi-parcel sales
   - Position liquidation
   - Transaction reversals
   - CGT discount boundaries (exactly 365 days)

### Zone 2 (Services) - RECOMMENDED

- Permission tests (deny scenarios)
- Analytics with empty/large datasets
- Return calculations with edge values

---

## Changelog

When modifying protected zones, document changes:

```markdown
## [Date] - Description

### Changed
- `core/transactions.ts`: Updated FIFO algorithm to handle [specific case]

### Added
- `core/__tests__/transactions.test.ts`: Added tests for [feature]

### Business Rules Affected
- None / List any changed rules
```

---

## Quick Reference

### File Locations

| What | Where |
|------|-------|
| FIFO selling | `src/lib/core/transactions.ts:153-175` |
| CGT discount check | `src/lib/core/cgt-utils.ts:37-40` |
| Financial year calc | `src/lib/core/cgt-utils.ts:19-27` |
| Permission check | `src/lib/services/auth.ts:96-118` |
| Database schema | `prisma/schema.prisma` |

### Key Functions

| Function | File | Purpose |
|----------|------|---------|
| `createTransaction()` | core/transactions.ts | Entry point for all transactions |
| `handleSellTransaction()` | core/transactions.ts | FIFO + CGT event creation |
| `calculateCGT()` | core/cgt-utils.ts | CGT with discount logic |
| `checkEntityWriteAccess()` | services/auth.ts | Permission validation |
| `getAssetAllocation()` | services/analytics.ts | Portfolio breakdown |
