import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';
import {
  getTransaction,
  updateTransaction,
  deleteTransaction,
  canDeleteTransaction,
} from '@/lib/transactions';
import { z } from 'zod';

const updateTransactionSchema = z.object({
  date: z.string().transform((s) => new Date(s)).optional(),
  quantity: z.number().positive('Quantity must be positive').optional(),
  price: z.number().min(0, 'Price must be non-negative').optional(),
  fees: z.number().min(0).optional(),
  notes: z.string().optional().nullable(),
});

// GET /api/transactions/[id] - Get single transaction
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

    const transaction = await getTransaction(id);
    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Check access to the entity
    const hasAccess = await checkEntityAccess(session.user.id, transaction.entityId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Check if this transaction can be deleted
    const deleteCheck = await canDeleteTransaction(id);

    return NextResponse.json({
      transaction,
      canDelete: deleteCheck.allowed,
      deleteBlockedReason: deleteCheck.reason,
    });
  } catch (error) {
    console.error('Error fetching transaction:', error);
    return NextResponse.json({ error: 'Failed to fetch transaction' }, { status: 500 });
  }
}

// PUT /api/transactions/[id] - Update transaction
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

    // Get the transaction first to check access
    const existing = await prisma.transaction.findUnique({
      where: { id },
      select: { entityId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Check write access to the entity
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, existing.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    const body = await request.json();
    const validated = updateTransactionSchema.parse(body);

    const transaction = await updateTransaction(id, {
      date: validated.date,
      quantity: validated.quantity,
      price: validated.price,
      fees: validated.fees,
      notes: validated.notes ?? undefined,
    });

    // Fetch the full transaction with relations
    const fullTransaction = await getTransaction(id);

    return NextResponse.json({ transaction: fullTransaction });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error updating transaction:', error);
    return NextResponse.json({ error: 'Failed to update transaction' }, { status: 500 });
  }
}

// DELETE /api/transactions/[id] - Delete transaction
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

    // Get the transaction first to check access
    const existing = await prisma.transaction.findUnique({
      where: { id },
      select: { entityId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Check write access to the entity
    const hasWriteAccess = await checkEntityWriteAccess(session.user.id, existing.entityId);
    if (!hasWriteAccess) {
      return NextResponse.json({ error: 'Write access denied' }, { status: 403 });
    }

    // Check if deletion is allowed
    const canDelete = await canDeleteTransaction(id);
    if (!canDelete.allowed) {
      return NextResponse.json({ error: canDelete.reason || 'Cannot delete this transaction' }, { status: 400 });
    }

    await deleteTransaction(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error deleting transaction:', error);
    return NextResponse.json({ error: 'Failed to delete transaction' }, { status: 500 });
  }
}
