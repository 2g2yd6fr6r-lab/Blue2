import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

const createEntitySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(['TRUST', 'COMPANY', 'PERSONAL']),
  abn: z.string().optional(),
  tfn: z.string().optional(),
  taxYearEnd: z.number().min(1).max(12).optional().default(6),
  metadata: z.any().optional(),
});

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const entities = await getUserEntities(session.user.id);

    return NextResponse.json({ entities });
  } catch (error) {
    console.error('Error fetching entities:', error);
    return NextResponse.json({ error: 'Failed to fetch entities' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only ADMIN and EDITOR can create entities
    if (session.user.role === 'VIEWER') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const validated = createEntitySchema.parse(body);

    const entity = await prisma.entity.create({
      data: {
        name: validated.name,
        type: validated.type,
        abn: validated.abn,
        tfn: validated.tfn,
        taxYearEnd: validated.taxYearEnd,
        metadata: validated.metadata as Prisma.InputJsonValue | undefined,
        // Give the creating user full access
        permissions: {
          create: {
            userId: session.user.id,
            accessLevel: 'FULL',
          },
        },
      },
    });

    return NextResponse.json({ entity }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error creating entity:', error);
    return NextResponse.json({ error: 'Failed to create entity' }, { status: 500 });
  }
}
