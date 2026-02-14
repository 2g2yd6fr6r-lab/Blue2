# Family Office Portfolio Tracker

A web-based portfolio tracker for Australian family offices with multi-entity support, manual pricing, CGT tracking, and role-based access.

## Features

- **Multi-Entity Support**: Track investments across Trusts, Companies, and Personal portfolios
- **Flexible Asset Types**: Equities, Bonds, Property, Cash, Loans, Private Equity, and more
- **Inter-Entity Loans**: Track loans between related entities with interest rates
- **CGT Tracking**: Parcel-based cost tracking with 12-month discount calculation
- **Australian Financial Year**: Built for AU tax reporting (July 1 - June 30)
- **Manual Price Entry**: Enter and track prices manually
- **Role-Based Access**: Admin, Editor, and Viewer roles with entity-level permissions
- **Analytics & Reports**: Portfolio performance, asset allocation, and CGT summaries

## Tech Stack

- **Frontend/Backend**: Next.js 14 (App Router, TypeScript)
- **Database**: PostgreSQL
- **ORM**: Prisma
- **UI**: TailwindCSS + shadcn/ui
- **Auth**: NextAuth.js with credentials provider
- **Charts**: Recharts

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database (Neon, Supabase, or local)

### Installation

1. Clone the repository and install dependencies:

```bash
npm install
```

2. Set up your environment variables:

```bash
cp .env.example .env
```

Edit `.env` and add your database connection string:

```
DATABASE_URL="postgresql://user:password@host:5432/portfolio_tracker?sslmode=require"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"
```

3. Generate Prisma client and push schema to database:

```bash
npm run db:generate
npm run db:push
```

4. Start the development server:

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

### First User

The first user to register will automatically be assigned the ADMIN role.

## Database Setup (Neon)

1. Create an account at [neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string and add it to your `.env` file as `DATABASE_URL`
4. Run `npm run db:push` to create the tables

## Project Structure

```
/project-blue
├── prisma/
│   └── schema.prisma       # Database schema
├── src/
│   ├── app/
│   │   ├── (auth)/         # Login/Register pages
│   │   ├── (dashboard)/    # Main app pages
│   │   └── api/            # API routes
│   ├── components/
│   │   ├── ui/             # shadcn/ui components
│   │   ├── forms/          # Form components
│   │   └── charts/         # Chart components
│   ├── lib/
│   │   ├── prisma.ts       # Prisma client
│   │   ├── auth.ts         # Auth utilities
│   │   ├── cgt.ts          # CGT calculations
│   │   ├── analytics.ts    # Analytics functions
│   │   ├── transactions.ts # Transaction logic
│   │   └── utils.ts        # Utility functions
│   └── types/
└── package.json
```

## Roles & Permissions

| Role   | Description |
|--------|-------------|
| ADMIN  | Full access to all entities and features. Can manage users and delete entities. |
| EDITOR | Can create and edit entities, assets, and transactions. Cannot delete entities or manage users. |
| VIEWER | Read-only access to entities they have permission for. Cannot create or modify data. |

## CGT Tracking

The system automatically tracks CGT when selling assets:

- Creates parcels on purchase with acquisition date and cost base
- Uses FIFO (First In, First Out) by default when selling
- Calculates 12-month CGT discount eligibility
- Applies 50% discount for individuals and trusts (not companies)
- Groups events by Australian financial year

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema changes to database
- `npm run db:studio` - Open Prisma Studio

## License

MIT
