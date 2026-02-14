# ZONE 2: BUSINESS SERVICES

## PROTECTION LEVEL: MODERATE

This directory contains business services that build on top of core logic. These files handle authentication, permissions, analytics, and performance calculations.

## FILES

| File | Purpose | Lines |
|------|---------|-------|
| `auth.ts` | NextAuth config, permission checking, password hashing | ~180 |
| `analytics.ts` | Portfolio performance, asset allocation, transaction summaries | ~270 |
| `asset-calculations.ts` | Return calculations, CAGR, dividend returns | ~150 |
| `index.ts` | Barrel exports | - |

## RULES FOR MODIFICATION

### auth.ts - SECURITY SENSITIVE
- Changes affect who can access/modify data
- Test permission checks thoroughly
- Never expose password hashes
- Review role hierarchy changes carefully

### analytics.ts - ACCURACY SENSITIVE
- Calculations appear in dashboards and reports
- Verify calculations match expected business logic
- Test with realistic portfolio data

### asset-calculations.ts - CALCULATION ACCURACY
- Return calculations must be mathematically correct
- CAGR formula must handle edge cases (< 1 year, exactly 1 year)
- Test with known expected results

## DEPENDENCIES

```
auth.ts
├── imports: ../prisma.ts, bcryptjs, next-auth
└── called by: All API routes, middleware

analytics.ts
├── imports: ../prisma.ts
└── called by: Dashboard pages, reports

asset-calculations.ts
├── imports: none (pure functions)
└── called by: Asset detail pages, holding cards
```

## PERMISSION MODEL

```
Role Hierarchy:
ADMIN > EDITOR > VIEWER

ADMIN:
- Access to ALL entities
- Can create/modify any data
- Can manage users

EDITOR:
- Access to assigned entities only
- Can create/modify assigned entities
- Cannot manage users

VIEWER:
- Access to assigned entities only
- Read-only access
- Cannot modify data
```

## TESTING REQUIREMENTS

### auth.ts
- Test permission denied scenarios
- Test role hierarchy enforcement
- Test entity isolation (users can't see others' entities)

### analytics.ts
- Test with empty portfolios
- Test with multiple entities
- Verify percentage calculations

### asset-calculations.ts
- Test annualization with < 1 year holdings
- Test with zero cost base
- Test with negative returns
