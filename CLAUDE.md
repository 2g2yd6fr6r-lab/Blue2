# Project Blue - Family Office Portfolio Tracker

## What is this?
A web-based investment portfolio management system for Australian family offices. Tracks investments across multiple entities (Trusts, Companies, Personal portfolios) with Capital Gains Tax (CGT) tracking and multi-entity support.

## Tech Stack
- **Frontend/Backend:** Next.js 14 (App Router), React 18, TypeScript
- **Database:** PostgreSQL with Prisma ORM
- **UI:** TailwindCSS, shadcn/ui components
- **Auth:** NextAuth.js (credentials-based)
- **Testing:** Jest + React Testing Library

## Key Commands
```bash
npm run dev      # Start dev server (needs PostgreSQL running)
npm run build    # Production build
npm test         # Run tests
npx prisma studio # View/edit database
```

## Architecture Overview

**See `ARCHITECTURE.md` for detailed documentation.**

The codebase is organized into protection zones:

```
src/lib/
├── core/           # 🔴 ZONE 1: CRITICAL (tests required)
│   ├── holdings.ts       # Atomic holding creation (asset+trade+position+parcel+price)
│   ├── transactions.ts   # FIFO selling, parcel management
│   ├── cgt.ts            # CGT calculations, summaries
│   ├── cgt-utils.ts      # Core tax helpers
│   └── README.md         # Protection rules
│
├── services/       # 🟠 ZONE 2: PROTECTED (review required)
│   ├── auth.ts           # Permissions, NextAuth
│   ├── analytics.ts      # Portfolio metrics
│   ├── asset-calculations.ts
│   └── README.md         # Service guidelines
│
├── utils.ts        # Formatting helpers (safe to modify)
└── prisma.ts       # Database client
```

## Zone Protection Rules

### 🔴 ZONE 1: Core (`src/lib/core/`)
**MAXIMUM PROTECTION** - Tests required before AND after changes

Files: `transactions.ts`, `cgt.ts`, `cgt-utils.ts`

These implement Australian tax law and FIFO parcel tracking. Changes here can break:
- Tax calculations (legal compliance)
- Position tracking
- CGT event generation

**Before modifying:**
1. Read the file's README.md
2. Run existing tests
3. Write tests for your changes FIRST
4. Understand downstream effects

### 🟠 ZONE 2: Services (`src/lib/services/`)
**MODERATE PROTECTION** - Review required

Files: `auth.ts`, `analytics.ts`, `asset-calculations.ts`

**auth.ts** - Security sensitive, changes affect access control
**analytics.ts** - Accuracy matters for dashboards/reports
**asset-calculations.ts** - Return calculations must be correct

### 🟢 ZONE 3-4: API & UI
**LOW/NO PROTECTION** - Freely modifiable

API routes should be thin wrappers calling Zone 1/2.
UI components can be changed without affecting business logic.

## Critical Business Rules

**DO NOT BREAK THESE:**

| Rule | Location | Description |
|------|----------|-------------|
| Holding = Asset + Trade | `core/holdings.ts` | Cannot create holding without initial purchase |
| BUY updates PriceHistory | `core/transactions.ts:137-150` | Every BUY records price for performance calcs |
| FIFO Selling | `core/transactions.ts:153` | Oldest parcels sold first |
| CGT Discount | `core/cgt-utils.ts:37-40` | 50% if held >365 days |
| No Company Discount | `core/cgt-utils.ts:69` | Companies never get CGT discount |
| Aus Financial Year | `core/cgt-utils.ts:19-27` | July 1 - June 30 |
| Role Hierarchy | `services/auth.ts` | ADMIN > EDITOR > VIEWER |

## Database Schema Highlights
- **Entity types:** TRUST, COMPANY, PERSONAL
- **Asset types:** EQUITY, BOND, PROPERTY, CASH, LOAN, PRIVATE_EQUITY, OTHER
- **Transaction types:** BUY, SELL, TRANSFER, DIVIDEND, INTEREST, EXPENSE, CAPITAL_RETURN

## Testing
- Tests are in `src/__tests__/`
- `utils.test.ts` covers CGT calculations and formatting
- **Need more tests for:** `core/transactions.ts`, `core/cgt.ts`

## Known Issues / TODOs

### Edge Case: Transaction Reversal
**Location:** `core/transactions.ts:504-508`

When reversing a SELL that fully liquidated a position, throws error because position no longer exists. Requires manual BUY recreation.

### Other TODOs
- [ ] Add comprehensive tests for `core/transactions.ts`
- [ ] Add comprehensive tests for `core/cgt.ts`
- [ ] Add tests for `core/holdings.ts` (createHolding, addToHolding)
- [ ] Replace `any` types with specific types
- [ ] Gradually migrate old imports to use `@/lib/core` and `@/lib/services`

## Recent Changes (Feb 2026)

### Asset Register Architecture Overhaul
Following Sharesight's model: **you cannot have a holding without a trade**.

**Changes made:**
1. `core/transactions.ts` - BUY transactions now upsert PriceHistory automatically
2. `core/holdings.ts` - NEW: Atomic holding creation (createHolding, addToHolding)
3. `api/holdings/route.ts` - NEW: POST endpoint for creating holdings
4. `components/forms/asset-form.tsx` - Initial trade now REQUIRED, uses /api/holdings

**Data flow:**
```
POST /api/holdings → createHolding()
  → Asset + Transaction + Position + Parcel + PriceHistory (atomic)
```

**See:** `docs/ASSET_REGISTER_ARCHITECTURE.md` for full details

## Import Patterns

**New code should use:**
```typescript
// Core business logic
import { createHolding, createTransaction, calculateCGT } from '@/lib/core';

// Services
import { checkEntityAccess, getAssetAllocation } from '@/lib/services';

// Utilities
import { formatCurrency, cn } from '@/lib/utils';
```

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/holdings` | POST | Create new holding (asset + initial purchase) - **PRIMARY** |
| `/api/assets` | POST | Create asset only (admin/import use) |
| `/api/assets/[id]` | PUT | Update existing asset details |
| `/api/transactions` | POST | Add transaction to existing holding |

**Legacy imports still work** (re-exported for compatibility):
```typescript
import { createTransaction } from '@/lib/transactions';  // Works but deprecated
import { authOptions } from '@/lib/auth';                // Works but deprecated
```
