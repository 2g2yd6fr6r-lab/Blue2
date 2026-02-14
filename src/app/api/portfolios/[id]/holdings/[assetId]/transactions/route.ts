import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { createTransaction } from '@/lib/transactions';
import { z } from 'zod';

const createTransactionSchema = z.object({
  type: z.enum(['BUY', 'SELL', 'DIVIDEND', 'INTEREST', 'EXPENSE', 'CAPITAL_RETURN']),
  date: z.string().transform((s) => new Date(s)),
  quantity: z.number().positive('Quantity must be positive'),
  price: z.number().min(0, 'Price must be non-negative'),
  fees: z.number().min(0).optional().default(0),
  notes: z.string().optional(),
  parcelId: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: portfolioId, assetId } = await params;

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

    // Verify asset exists
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const body = await request.json();
    const validated = createTransactionSchema.parse(body);

    // Create the transaction using existing logic
    const transaction = await createTransaction({
      entityId: portfolioId,
      assetId,
      type: validated.type,
      date: validated.date,
      quantity: validated.quantity,
      price: validated.price,
      fees: validated.fees,
      notes: validated.notes,
      parcelId: validated.parcelId,
    });

    // Fetch the complete transaction data
    const fullTransaction = await prisma.transaction.findUnique({
      where: { id: transaction.id },
      include: {
        entity: true,
        asset: true,
        cgtEvent: true,
        parcel: true,
      },
    });

    return NextResponse.json({ transaction: fullTransaction }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error creating transaction:', error);
    return NextResponse.json({ error: 'Failed to create transaction' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: portfolioId, assetId } = await params;

    // Fetch transactions for this holding
    const transactions = await prisma.transaction.findMany({
      where: {
        entityId: portfolioId,
        assetId,
      },
      include: {
        cgtEvent: true,
        parcel: true,
      },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
  }
}
