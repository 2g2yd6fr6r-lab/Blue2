import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { createTransaction } from '@/lib/core';

const initialTradeSchema = z.object({
  date: z.string(),
  quantity: z.number().positive(),
  price: z.number().positive(),
  fees: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const createAssetSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().optional(),
  type: z.enum(['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER']),
  currency: z.string().default('AUD'),
  entityId: z.string().min(1, 'Entity is required'),
  metadata: z.any().optional(),
  initialTrade: initialTradeSchema.optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entityId = searchParams.get('entityId');

    // Build query
    let whereClause: { entityId?: string } = {};

    if (entityId) {
      const hasAccess = await checkEntityAccess(session.user.id, entityId);
      if (!hasAccess) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }
      whereClause.entityId = entityId;
    } else {
      // Get all assets from accessible entities
      const entities = await prisma.entityPermission.findMany({
        where: { userId: session.user.id },
        select: { entityId: true },
      });

      // If admin, get all
      if (session.user.role === 'ADMIN') {
        whereClause = {};
      } else {
        const entityIds = entities.map((e) => e.entityId);
        const assets = await prisma.asset.findMany({
          where: { entityId: { in: entityIds } },
          include: {
            entity: true,
            priceHistory: {
              orderBy: { date: 'desc' },
              take: 1,
            },
          },
          orderBy: { name: 'asc' },
        });
        return NextResponse.json({ assets });
      }
    }

    const assets = await prisma.asset.findMany({
      where: whereClause,
      include: {
        entity: true,
        priceHistory: {
          orderBy: { date: 'desc' },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ assets });
  } catch (error) {
    console.error('Error fetching assets:', error);
    return NextResponse.json({ error: 'Failed to fetch assets' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validated = createAssetSchema.parse(body);

    // Check write access to the entity
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, validated.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    const asset = await prisma.asset.create({
      data: {
        name: validated.name,
        code: validated.code,
        type: validated.type,
        currency: validated.currency,
        entityId: validated.entityId,
        metadata: validated.metadata as Prisma.InputJsonValue | undefined,
      },
      include: {
        entity: true,
      },
    });

    // Create initial trade if provided
    if (validated.initialTrade) {
      const { date, quantity, price, fees, notes } = validated.initialTrade;
      await createTransaction({
        entityId: validated.entityId,
        assetId: asset.id,
        type: 'BUY',
        date: new Date(date),
        quantity,
        price,
        fees: fees || 0,
        notes,
      });
    }

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error creating asset:', error);
    return NextResponse.json({ error: 'Failed to create asset' }, { status: 500 });
  }
}
