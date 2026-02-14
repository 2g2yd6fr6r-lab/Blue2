# Asset Register Architecture

## Executive Summary

This document defines the architecture for the Asset Register - the core functionality of Project Blue. Following Sharesight's model, **you cannot have a holding without a trade**. The holding IS defined by the initial purchase transaction.

---

## Current State vs Target State

### Current Problems

| Issue | Impact | Priority |
|-------|--------|----------|
| Asset can exist without holdings | Orphan assets in portfolio | HIGH |
| Initial trade is "optional" | Breaks portfolio integrity | HIGH |
| BUY doesn't update PriceHistory | Performance calcs wrong | HIGH |
| No validation for minimum fields | Incomplete data | MEDIUM |
| Performance calculated on-demand only | Potential perf issues | LOW |

### Target State (Sharesight Model)

```
┌─────────────────────────────────────────────────────────────────┐
│                    ADD NEW HOLDING FLOW                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Step 1: Asset Selection/Creation                               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Search: [____CBA.AX____] or Create Custom              │   │
│  │                                                         │   │
│  │  Name:        [Commonwealth Bank of Australia    ]      │   │
│  │  Code/Ticker: [CBA.AX                            ]      │   │
│  │  Type:        [EQUITY ▼]                                │   │
│  │  Currency:    [AUD ▼]                                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Step 2: Initial Purchase (REQUIRED)                            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Trade Date*:    [2024-01-15    ] 📅                    │   │
│  │  Quantity*:      [1000          ] shares                │   │
│  │  Unit Price*:    [112.50        ] AUD                   │   │
│  │  Brokerage:      [9.95          ] AUD                   │   │
│  │  ─────────────────────────────────────────────          │   │
│  │  Total Cost:     $112,509.95                            │   │
│  └─────────────────────────────────────────────────────────┘   │
│                         * Required fields                        │
│                                                                 │
│                    [Cancel]  [Add Holding]                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Model

### Entity Relationship Diagram

```
┌──────────────────┐
│      Entity      │  (Trust/Company/Personal)
│  (Portfolio)     │
└────────┬─────────┘
         │ 1
         │
         │ *
┌────────▼─────────┐      1        ┌─────────────────┐
│      Asset       │◄──────────────│   PriceHistory  │
│  (Instrument)    │               │   (Daily/Manual)│
└────────┬─────────┘               └─────────────────┘
         │ 1                              ▲
         │                                │
         │ 1                              │ Updated on BUY
┌────────▼─────────┐                      │
│     Position     │──────────────────────┘
│  (Current Hold)  │
└────────┬─────────┘
         │ 1
         │
         │ *
┌────────▼─────────┐
│      Parcel      │  (FIFO Cost Lots)
│  (Tax Lot)       │
└────────┬─────────┘
         │ 1
         │
         │ *
┌────────▼─────────┐      1        ┌─────────────────┐
│   Transaction    │───────────────│    CGTEvent     │
│  (BUY/SELL/DIV)  │               │  (on SELL only) │
└──────────────────┘               └─────────────────┘
```

### Key Invariants

1. **Asset must have at least one Position** (if actively held)
2. **Position must have at least one Parcel**
3. **Parcel is created by a BUY Transaction**
4. **BUY Transaction must update PriceHistory**
5. **CGTEvent is auto-created on SELL**

---

## Required Fields by Asset Type

### EQUITY (Shares, ETFs, etc.)

| Field | Required | Validation |
|-------|----------|------------|
| name | YES | Non-empty string |
| code | YES | Non-empty (ticker) |
| type | YES | = 'EQUITY' |
| currency | YES | ISO currency code |
| entityId | YES | Valid entity |
| **tradeDate** | YES | Valid date, not future |
| **quantity** | YES | > 0 |
| **unitPrice** | YES | > 0 |
| brokerage | NO | >= 0 |

### PROPERTY

| Field | Required | Validation |
|-------|----------|------------|
| name | YES | Non-empty string |
| type | YES | = 'PROPERTY' |
| currency | YES | Default AUD |
| entityId | YES | Valid entity |
| **purchaseDate** | YES | Valid date |
| **purchasePrice** | YES | > 0 |
| **quantity** | NO | Default = 1 |
| stampDuty | NO | >= 0 |
| legalFees | NO | >= 0 |

### CASH

| Field | Required | Validation |
|-------|----------|------------|
| name | YES | Account name |
| type | YES | = 'CASH' |
| currency | YES | ISO currency |
| entityId | YES | Valid entity |
| **openingBalance** | YES | >= 0 |
| **openingDate** | YES | Valid date |

### PRIVATE_EQUITY / OTHER

| Field | Required | Validation |
|-------|----------|------------|
| name | YES | Non-empty string |
| type | YES | Valid type |
| currency | YES | ISO currency |
| entityId | YES | Valid entity |
| **acquisitionDate** | YES | Valid date |
| **quantity** | YES | > 0 |
| **costBase** | YES | > 0 |

---

## API Contracts

### POST /api/holdings (NEW - Replaces optional asset+trade)

**Request:**
```typescript
interface CreateHoldingRequest {
  // Asset details
  asset: {
    name: string;           // Required
    code?: string;          // Required for EQUITY
    type: AssetType;        // Required
    currency: string;       // Required (default: AUD)
    metadata?: {
      description?: string;
      country?: string;
    };
  };

  // Initial purchase (REQUIRED)
  purchase: {
    date: string;           // Required: ISO date
    quantity: number;       // Required: > 0
    price: number;          // Required: > 0
    fees?: number;          // Optional: >= 0
    notes?: string;         // Optional
  };

  // Entity to add holding to
  entityId: string;         // Required
}
```

**Response:**
```typescript
interface CreateHoldingResponse {
  asset: Asset;
  transaction: Transaction;
  position: Position;
  parcel: Parcel;
  priceHistory: PriceHistory;  // NEW: Initial price recorded
}
```

**Side Effects (Atomic Transaction):**
1. Create Asset record
2. Create Transaction (type: BUY)
3. Create/Update Position
4. Create Parcel
5. **Create PriceHistory entry** (NEW!)

### POST /api/assets (Keep for admin/import use)

Keep existing endpoint but mark as "advanced" - for importing assets without immediate trades.

---

## Core Function Changes

### createTransaction() Enhancement

**File:** `src/lib/core/transactions.ts`

```typescript
// ADD: Update PriceHistory when creating BUY transaction
async function handleBuyTransaction(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number
) {
  // ... existing position/parcel logic ...

  // NEW: Record the purchase price in PriceHistory
  await tx.priceHistory.upsert({
    where: {
      assetId_date: { assetId, date }
    },
    update: {
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
    create: {
      assetId,
      date,
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
  });
}
```

### New: createHolding() Function

**File:** `src/lib/core/holdings.ts` (NEW)

```typescript
interface CreateHoldingInput {
  entityId: string;
  asset: {
    name: string;
    code?: string;
    type: AssetType;
    currency?: string;
    metadata?: Record<string, unknown>;
  };
  purchase: {
    date: Date;
    quantity: number;
    price: number;
    fees?: number;
    notes?: string;
  };
}

export async function createHolding(input: CreateHoldingInput) {
  return prisma.$transaction(async (tx) => {
    // 1. Create the Asset
    const asset = await tx.asset.create({
      data: {
        name: input.asset.name,
        code: input.asset.code,
        type: input.asset.type,
        currency: input.asset.currency || 'AUD',
        entityId: input.entityId,
        metadata: input.asset.metadata,
      },
    });

    // 2. Create BUY transaction (which creates Position + Parcel)
    const transaction = await createTransactionTx(tx, {
      entityId: input.entityId,
      assetId: asset.id,
      type: 'BUY',
      date: input.purchase.date,
      quantity: input.purchase.quantity,
      price: input.purchase.price,
      fees: input.purchase.fees || 0,
      notes: input.purchase.notes,
    });

    // 3. Get the created position and parcel
    const position = await tx.position.findUnique({
      where: { entityId_assetId: { entityId: input.entityId, assetId: asset.id } },
      include: { parcels: true },
    });

    // 4. Get the price history entry
    const priceHistory = await tx.priceHistory.findFirst({
      where: { assetId: asset.id },
      orderBy: { date: 'desc' },
    });

    return {
      asset,
      transaction,
      position,
      parcel: position?.parcels[0],
      priceHistory,
    };
  });
}
```

---

## Form Validation

### Updated asset-form.tsx

```typescript
// Validation: Initial trade is REQUIRED for new holdings
const holdingSchema = z.object({
  // Asset fields
  name: z.string().min(1, 'Name is required'),
  code: z.string().optional(),
  type: z.enum(['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER']),
  currency: z.string().default('AUD'),
  entityId: z.string().min(1, 'Portfolio is required'),

  // Purchase fields - REQUIRED
  tradeDate: z.string().min(1, 'Trade date is required'),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().positive('Price must be greater than 0'),
  brokerage: z.number().min(0).optional(),
  notes: z.string().optional(),
});

// Conditional validation by asset type
function getValidationSchema(assetType: AssetType) {
  const base = holdingSchema;

  if (assetType === 'EQUITY') {
    return base.extend({
      code: z.string().min(1, 'Ticker code is required for equities'),
    });
  }

  return base;
}
```

---

## Database Linkages Diagram

```
When user clicks "Add Holding":

┌─────────────────────────────────────────────────────────────────┐
│                    ATOMIC TRANSACTION                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. INSERT Asset                                                │
│     └─► id = 'asset_123'                                       │
│                                                                 │
│  2. INSERT Transaction (BUY)                                    │
│     └─► id = 'txn_456', assetId = 'asset_123'                  │
│                                                                 │
│  3. UPSERT Position                                            │
│     └─► entityId + assetId = unique                            │
│     └─► quantity = 1000, averageCost = 112.51                  │
│                                                                 │
│  4. INSERT Parcel                                              │
│     └─► positionId = 'pos_789'                                 │
│     └─► acquiredDate, quantity, costBase, remainingQuantity    │
│                                                                 │
│  5. UPSERT PriceHistory  ◄─── NEW!                             │
│     └─► assetId + date = unique                                │
│     └─► price = 112.50, source = 'MANUAL'                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Result: Complete holding with all linkages in place
```

---

## Migration Path

### Phase 1: Add PriceHistory Update (Non-breaking)
1. Update `handleBuyTransaction()` to upsert PriceHistory
2. No form changes required
3. Backwards compatible

### Phase 2: Require Initial Trade (Breaking for create flow)
1. Update `asset-form.tsx` to make initial trade required
2. Change "Optional" label to remove it entirely
3. Add validation errors for missing trade data
4. Update API to reject assets without initial trade

### Phase 3: New Holdings API (New endpoint)
1. Create `POST /api/holdings` endpoint
2. Create `createHolding()` core function
3. Return comprehensive response with all created entities
4. Keep `/api/assets` for advanced/import use cases

### Phase 4: Cleanup
1. Add migration script to identify orphan assets (assets with no positions)
2. Provide UI to either delete orphans or add initial trades
3. Update documentation

---

## Testing Requirements

### Unit Tests for Core Functions

```typescript
// src/__tests__/core/holdings.test.ts

describe('createHolding', () => {
  it('creates asset, transaction, position, parcel, and price history atomically', async () => {
    const result = await createHolding({
      entityId: 'entity_1',
      asset: { name: 'CBA', code: 'CBA.AX', type: 'EQUITY' },
      purchase: { date: new Date(), quantity: 100, price: 112.50, fees: 9.95 }
    });

    expect(result.asset).toBeDefined();
    expect(result.transaction.type).toBe('BUY');
    expect(result.position.quantity).toBe(100);
    expect(result.parcel.costBase).toBe(100 * 112.50 + 9.95);
    expect(result.priceHistory.price).toBe(112.50);
  });

  it('rejects holding creation without required purchase data', async () => {
    await expect(createHolding({
      entityId: 'entity_1',
      asset: { name: 'Test', type: 'EQUITY' },
      purchase: { date: new Date(), quantity: 0, price: 100 } // Invalid quantity
    })).rejects.toThrow('Quantity must be greater than 0');
  });

  it('rolls back all changes on failure', async () => {
    // Simulate failure mid-transaction
    // Verify no partial data remains
  });
});
```

### Integration Tests

```typescript
// src/__tests__/api/holdings.test.ts

describe('POST /api/holdings', () => {
  it('returns 400 if quantity missing', async () => {
    const response = await fetch('/api/holdings', {
      method: 'POST',
      body: JSON.stringify({
        entityId: 'entity_1',
        asset: { name: 'Test', type: 'EQUITY' },
        purchase: { date: '2024-01-01', price: 100 } // Missing quantity
      })
    });
    expect(response.status).toBe(400);
  });

  it('returns 400 if price is zero', async () => {
    const response = await fetch('/api/holdings', {
      method: 'POST',
      body: JSON.stringify({
        entityId: 'entity_1',
        asset: { name: 'Test', type: 'EQUITY' },
        purchase: { date: '2024-01-01', quantity: 100, price: 0 }
      })
    });
    expect(response.status).toBe(400);
  });

  it('creates complete holding with all linkages', async () => {
    const response = await fetch('/api/holdings', {
      method: 'POST',
      body: JSON.stringify({
        entityId: 'entity_1',
        asset: { name: 'CBA', code: 'CBA.AX', type: 'EQUITY' },
        purchase: { date: '2024-01-15', quantity: 1000, price: 112.50, fees: 9.95 }
      })
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.asset).toBeDefined();
    expect(data.transaction).toBeDefined();
    expect(data.position).toBeDefined();
    expect(data.parcel).toBeDefined();
    expect(data.priceHistory).toBeDefined();
  });
});
```

---

## Summary

The key architectural change is moving from "create asset, optionally add trade" to "add holding = asset + trade together". This ensures:

1. **Data Integrity**: No orphan assets in the portfolio
2. **Proper Linkages**: Price history always populated
3. **Accurate Performance**: Calculations always have initial price
4. **Sharesight Parity**: Matches industry-standard workflow
5. **Clear Semantics**: "Holding" means you actually hold something

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/lib/core/transactions.ts` | Add PriceHistory upsert to handleBuyTransaction |
| `src/lib/core/holdings.ts` | NEW: createHolding function |
| `src/lib/core/index.ts` | Export new holdings module |
| `src/app/api/holdings/route.ts` | NEW: Holdings API endpoint |
| `src/components/forms/asset-form.tsx` | Make initial trade required |
| `src/__tests__/core/holdings.test.ts` | NEW: Unit tests |
| `src/__tests__/api/holdings.test.ts` | NEW: API tests |
