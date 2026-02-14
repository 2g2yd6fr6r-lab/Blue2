import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityWriteAccess, getUserEntities } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { createTransaction } from '@/lib/transactions';
import { TransactionType, Prisma } from '@prisma/client';
import { z } from 'zod';

const createTransactionSchema = z.object({
  entityId: z.string().min(1, 'Entity is required'),
  assetId: z.string().min(1, 'Asset is required'),
  type: z.enum(['BUY', 'SELL', 'TRANSFER', 'DIVIDEND', 'INTEREST', 'EXPENSE', 'CAPITAL_RETURN']),
  date: z.string().transform((s) => new Date(s)),
  quantity: z.number().positive('Quantity must be positive'),
  price: z.number().min(0, 'Price must be non-negative'),
  fees: z.number().min(0).optional().default(0),
  notes: z.string().optional(),
  parcelId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entityId = searchParams.get('entityId');
    const assetId = searchParams.get('assetId');
    const type = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') || '50');

    // Get accessible entities
    const entities = await getUserEntities(session.user.id);
    const entityIds = entities.map((e) => e.id);

    // Build where clause
    const where: Prisma.TransactionWhereInput = {
      entityId: entityId && entityIds.includes(entityId) ? entityId : { in: entityIds },
    };

    if (assetId) where.assetId = assetId;
    if (type) where.type = type as TransactionType;

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        entity: true,
        asset: true,
        cgtEvent: true,
      },
      orderBy: { date: 'desc' },
      take: limit,
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validated = createTransactionSchema.parse(body);

    // Check write access to the entity
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, validated.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    // Verify asset belongs to entity or user has access
    const asset = await prisma.asset.findUnique({
      where: { id: validated.assetId },
      select: { entityId: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const transaction = await createTransaction({
      entityId: validated.entityId,
      assetId: validated.assetId,
      type: validated.type,
      date: validated.date,
      quantity: validated.quantity,
      price: validated.price,
      fees: validated.fees,
      notes: validated.notes,
      parcelId: validated.parcelId,
    });

    const fullTransaction = await prisma.transaction.findUnique({
      where: { id: transaction.id },
      include: {
        entity: true,
        asset: true,
        cgtEvent: true,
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
