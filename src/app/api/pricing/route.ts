import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { z } from 'zod';
import { Prisma } from '@prisma/client';

const createPriceSchema = z.object({
  assetId: z.string().min(1, 'Asset is required'),
  date: z.string().transform((s) => new Date(s)),
  price: z.number().min(0, 'Price must be non-negative'),
  currency: z.string().optional().default('AUD'),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const assetId = searchParams.get('assetId');

    if (!assetId) {
      return NextResponse.json({ error: 'assetId required' }, { status: 400 });
    }

    // Check access to the asset's entity
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      select: { entityId: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const hasAccess = await checkEntityAccess(session.user.id, asset.entityId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const prices = await prisma.priceHistory.findMany({
      where: { assetId },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json({ prices });
  } catch (error) {
    console.error('Error fetching prices:', error);
    return NextResponse.json({ error: 'Failed to fetch prices' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validated = createPriceSchema.parse(body);

    // Check access to the asset's entity
    const asset = await prisma.asset.findUnique({
      where: { id: validated.assetId },
      select: { entityId: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, asset.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    // Upsert - update if price exists for this date, create if not
    const price = await prisma.priceHistory.upsert({
      where: {
        assetId_date: {
          assetId: validated.assetId,
          date: validated.date,
        },
      },
      update: {
        price: new Prisma.Decimal(validated.price),
        currency: validated.currency,
      },
      create: {
        assetId: validated.assetId,
        date: validated.date,
        price: new Prisma.Decimal(validated.price),
        currency: validated.currency,
        source: 'MANUAL',
      },
    });

    return NextResponse.json({ price }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error creating price:', error);
    return NextResponse.json({ error: 'Failed to create price' }, { status: 500 });
  }
}
