import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

const updateEntitySchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(['TRUST', 'COMPANY', 'PERSONAL']).optional(),
  abn: z.string().optional().nullable(),
  tfn: z.string().optional().nullable(),
  taxYearEnd: z.number().min(1).max(12).optional(),
  metadata: z.any().optional(),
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

    const hasAccess = await checkEntityAccess(session.user.id, id);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const entity = await prisma.entity.findUnique({
      where: { id },
      include: {
        childRelationships: {
          include: { childEntity: true },
        },
        parentRelationships: {
          include: { parentEntity: true },
        },
        _count: {
          select: {
            assets: true,
            positions: true,
            transactions: true,
          },
        },
      },
    });

    if (!entity) {
      return NextResponse.json({ error: 'Entity not found' }, { status: 404 });
    }

    return NextResponse.json({ entity });
  } catch (error) {
    console.error('Error fetching entity:', error);
    return NextResponse.json({ error: 'Failed to fetch entity' }, { status: 500 });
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

    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, id);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    const body = await request.json();
    const validated = updateEntitySchema.parse(body);

    const updateData: Prisma.EntityUpdateInput = {
      ...(validated.name && { name: validated.name }),
      ...(validated.type && { type: validated.type }),
      ...(validated.abn !== undefined && { abn: validated.abn }),
      ...(validated.tfn !== undefined && { tfn: validated.tfn }),
      ...(validated.taxYearEnd && { taxYearEnd: validated.taxYearEnd }),
      ...(validated.metadata !== undefined && { metadata: validated.metadata as Prisma.InputJsonValue }),
    };

    const entity = await prisma.entity.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ entity });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error updating entity:', error);
    return NextResponse.json({ error: 'Failed to update entity' }, { status: 500 });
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

    // Only ADMIN can delete entities
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Only admins can delete entities' }, { status: 403 });
    }

    const { id } = await params;

    await prisma.entity.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting entity:', error);
    return NextResponse.json({ error: 'Failed to delete entity' }, { status: 500 });
  }
}
