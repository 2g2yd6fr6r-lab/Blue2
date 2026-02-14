import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

const updateAssetSchema = z.object({
  name: z.string().min(1).optional(),
  code: z.string().optional().nullable(),
  type: z.enum(['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER']).optional(),
  currency: z.string().optional(),
  isActive: z.boolean().optional(),
  metadata: z.any().optional(),
  entityId: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        entity: true,
        priceHistory: {
          orderBy: { date: 'desc' },
          take: 30,
        },
        positions: {
          include: { parcels: true },
        },
        interEntityLoan: true,
      },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const hasAccess = await checkEntityAccess(session.user.id, asset.entityId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    return NextResponse.json({ asset });
  } catch (error) {
    console.error('Error fetching asset:', error);
    return NextResponse.json({ error: 'Failed to fetch asset' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const asset = await prisma.asset.findUnique({
      where: { id },
      select: { entityId: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, asset.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    const body = await request.json();
    const validated = updateAssetSchema.parse(body);

    // If changing entity, verify user has write access to the new entity
    if (validated.entityId && validated.entityId !== asset.entityId) {
      const hasNewEntityAccess = await checkEntityWriteAccess(session.user.id, validated.entityId);
      if (!hasNewEntityAccess) {
        return NextResponse.json({ error: 'Write access denied to target portfolio' }, { status: 403 });
      }
    }

    const updateData: Prisma.AssetUpdateInput = {
      ...(validated.name && { name: validated.name }),
      ...(validated.code !== undefined && { code: validated.code }),
      ...(validated.type && { type: validated.type }),
      ...(validated.currency && { currency: validated.currency }),
      ...(validated.isActive !== undefined && { isActive: validated.isActive }),
      ...(validated.metadata !== undefined && { metadata: validated.metadata as Prisma.InputJsonValue }),
      ...(validated.entityId && { entity: { connect: { id: validated.entityId } } }),
    };

    const updatedAsset = await prisma.asset.update({
      where: { id },
      data: updateData,
      include: { entity: true },
    });

    return NextResponse.json({ asset: updatedAsset });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error updating asset:', error);
    return NextResponse.json({ error: 'Failed to update asset' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const asset = await prisma.asset.findUnique({
      where: { id },
      select: { entityId: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, asset.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    await prisma.asset.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting asset:', error);
    return NextResponse.json({ error: 'Failed to delete asset' }, { status: 500 });
  }
}
