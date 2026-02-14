import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityWriteAccess } from '@/lib/auth';
import { createHolding } from '@/lib/core';
import { z } from 'zod';

const createHoldingSchema = z.object({
  entityId: z.string().min(1, 'Entity ID is required'),
  asset: z.object({
    name: z.string().min(1, 'Asset name is required'),
    code: z.string().optional(),
    type: z.enum(['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER']),
    currency: z.string().default('AUD'),
    metadata: z.record(z.unknown()).optional(),
  }),
  purchase: z.object({
    date: z.string().min(1, 'Purchase date is required'),
    quantity: z.number().positive('Quantity must be greater than 0'),
    price: z.number().positive('Price must be greater than 0'),
    fees: z.number().min(0, 'Fees cannot be negative').optional(),
    notes: z.string().optional(),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validated = createHoldingSchema.parse(body);

    // Check write access to the entity
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, validated.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    // Create the holding atomically
    const result = await createHolding({
      entityId: validated.entityId,
      asset: {
        name: validated.asset.name,
        code: validated.asset.code,
        type: validated.asset.type,
        currency: validated.asset.currency,
        metadata: validated.asset.metadata,
      },
      purchase: {
        date: new Date(validated.purchase.date),
        quantity: validated.purchase.quantity,
        price: validated.purchase.price,
        fees: validated.purchase.fees,
        notes: validated.purchase.notes,
      },
    });

    return NextResponse.json(
      {
        asset: result.asset,
        transaction: result.transaction,
        position: result.position,
        parcel: result.parcel,
        priceHistory: result.priceHistory,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      // Handle validation errors from createHolding
      if (
        error.message.includes('required') ||
        error.message.includes('must be') ||
        error.message.includes('cannot be')
      ) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    console.error('Error creating holding:', error);
    return NextResponse.json(
      { error: 'Failed to create holding' },
      { status: 500 }
    );
  }
}
