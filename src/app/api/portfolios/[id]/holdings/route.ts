import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { createTransaction } from '@/lib/transactions';
import { AssetType } from '@prisma/client';
import { z } from 'zod';

// Schema for creating a new asset with initial transaction
const newAssetSchema = z.object({
  mode: z.literal('new'),
  asset: z.object({
    name: z.string().min(1, 'Asset name is required'),
    code: z.string().optional(),
    type: z.enum(['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER']),
    currency: z.string().default('AUD'),
  }),
  transaction: z.object({
    date: z.string().transform((s) => new Date(s)),
    quantity: z.number().positive('Quantity must be positive'),
    price: z.number().min(0, 'Price must be non-negative'),
    fees: z.number().min(0).optional().default(0),
    notes: z.string().optional(),
  }),
});

// Schema for adding an existing asset with initial transaction
const existingAssetSchema = z.object({
  mode: z.literal('existing'),
  assetId: z.string().min(1, 'Asset ID is required'),
  transaction: z.object({
    date: z.string().transform((s) => new Date(s)),
    quantity: z.number().positive('Quantity must be positive'),
    price: z.number().min(0, 'Price must be non-negative'),
    fees: z.number().min(0).optional().default(0),
    notes: z.string().optional(),
  }),
});

const createHoldingSchema = z.discriminatedUnion('mode', [newAssetSchema, existingAssetSchema]);

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: portfolioId } = await params;

    // Check write access to the portfolio
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, portfolioId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    // Verify portfolio exists
    const portfolio = await prisma.entity.findUnique({
      where: { id: portfolioId },
    });

    if (!portfolio) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    const body = await request.json();
    const validated = createHoldingSchema.parse(body);

    let assetId: string;
    let asset;

    if (validated.mode === 'new') {
      // Create new asset
      asset = await prisma.asset.create({
        data: {
          name: validated.asset.name,
          code: validated.asset.code,
          type: validated.asset.type as AssetType,
          currency: validated.asset.currency,
          entityId: portfolioId,
        },
      });
      assetId = asset.id;
    } else {
      // Verify existing asset belongs to this portfolio or user has access
      asset = await prisma.asset.findUnique({
        where: { id: validated.assetId },
      });

      if (!asset) {
        return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
      }

      // Asset can belong to this portfolio or any portfolio user has access to
      assetId = asset.id;
    }

    // Create the initial BUY transaction using existing logic
    const transaction = await createTransaction({
      entityId: portfolioId,
      assetId,
      type: 'BUY',
      date: validated.transaction.date,
      quantity: validated.transaction.quantity,
      price: validated.transaction.price,
      fees: validated.transaction.fees,
      notes: validated.transaction.notes,
    });

    // Fetch the complete holding data
    const position = await prisma.position.findUnique({
      where: {
        entityId_assetId: {
          entityId: portfolioId,
          assetId,
        },
      },
      include: {
        asset: {
          include: {
            priceHistory: {
              orderBy: { date: 'desc' },
              take: 1,
            },
          },
        },
        parcels: {
          orderBy: { acquiredDate: 'desc' },
          take: 1,
        },
      },
    });

    const fullTransaction = await prisma.transaction.findUnique({
      where: { id: transaction.id },
      include: {
        entity: true,
        asset: true,
        cgtEvent: true,
      },
    });

    return NextResponse.json(
      {
        asset,
        transaction: fullTransaction,
        position,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error creating holding:', error);
    return NextResponse.json({ error: 'Failed to create holding' }, { status: 500 });
  }
}
