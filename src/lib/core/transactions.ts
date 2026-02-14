/**
 * CORE TRANSACTION PROCESSING
 *
 * This file handles all transaction lifecycle management:
 * - CREATE: BUY, SELL, DIVIDEND, INTEREST, CAPITAL_RETURN
 * - DELETE: With full state reversal
 * - UPDATE: Reverse and re-apply for position-affecting transactions
 *
 * CRITICAL: This implements FIFO (First In, First Out) parcel matching
 * for CGT compliance. Changes here affect tax calculations.
 */

import prisma from '../prisma';
import { TransactionType, Prisma } from '@prisma/client';
import { getFinancialYear, qualifiesForCGTDiscount, calculateCGT } from './cgt-utils';

// ==================== TYPES ====================

interface CreateTransactionInput {
  entityId: string;
  assetId: string;
  type: TransactionType;
  date: Date;
  quantity: number;
  price: number;
  fees?: number;
  notes?: string;
  parcelId?: string; // For SELL transactions - specific parcel to sell from
}

interface CanDeleteResult {
  allowed: boolean;
  reason?: string;
}

interface UpdateTransactionInput {
  date?: Date;
  quantity?: number;
  price?: number;
  fees?: number;
  notes?: string;
}

// ==================== CREATE TRANSACTION ====================

export async function createTransaction(input: CreateTransactionInput) {
  const { entityId, assetId, type, date, quantity, price, fees = 0, notes, parcelId } = input;

  return prisma.$transaction(async (tx) => {
    // Create the transaction
    const transaction = await tx.transaction.create({
      data: {
        entityId,
        assetId,
        type,
        date,
        quantity: new Prisma.Decimal(quantity),
        price: new Prisma.Decimal(price),
        fees: new Prisma.Decimal(fees),
        notes,
        parcelId,
      },
    });

    // Handle position and parcel updates based on transaction type
    if (type === 'BUY') {
      await handleBuyTransaction(tx, entityId, assetId, date, quantity, price, fees);
    } else if (type === 'SELL') {
      await handleSellTransaction(tx, transaction.id, entityId, assetId, date, quantity, price, fees, parcelId);
    } else if (type === 'DIVIDEND' || type === 'INTEREST') {
      // These don't affect positions, just record the transaction
    } else if (type === 'CAPITAL_RETURN') {
      await handleCapitalReturn(tx, entityId, assetId, date, quantity, price);
    }

    return transaction;
  });
}

// ==================== BUY TRANSACTION ====================

async function handleBuyTransaction(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number
) {
  // Find or create position
  let position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
  });

  const totalCost = quantity * price + fees;

  if (position) {
    // Update existing position with weighted average cost
    const existingQuantity = Number(position.quantity);
    const existingCost = Number(position.averageCost) * existingQuantity;
    const newTotalQuantity = existingQuantity + quantity;
    const newAverageCost = (existingCost + totalCost) / newTotalQuantity;

    position = await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(newTotalQuantity),
        averageCost: new Prisma.Decimal(newAverageCost),
      },
    });
  } else {
    // Create new position
    position = await tx.position.create({
      data: {
        entityId,
        assetId,
        quantity: new Prisma.Decimal(quantity),
        averageCost: new Prisma.Decimal(totalCost / quantity),
      },
    });
  }

  // Create CGT parcel for the purchase
  // Each parcel tracks its own cost base for FIFO selling
  await tx.parcel.create({
    data: {
      positionId: position.id,
      acquiredDate: date,
      quantity: new Prisma.Decimal(quantity),
      costBase: new Prisma.Decimal(totalCost),
      remainingQuantity: new Prisma.Decimal(quantity),
    },
  });

  // Record the purchase price in PriceHistory for performance calculations
  // Use upsert to handle multiple buys on the same day (keep the latest price)
  await tx.priceHistory.upsert({
    where: {
      assetId_date: { assetId, date },
    },
    update: {
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
    create: {
      assetId,
      date,
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
  });
}

// ==================== SELL TRANSACTION ====================

async function handleSellTransaction(
  tx: Prisma.TransactionClient,
  transactionId: string,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number,
  specificParcelId?: string
) {
  // Get position with all available parcels (FIFO order)
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' }, // FIFO: oldest first
      },
    },
  });

  if (!position) {
    throw new Error('No position found for this asset');
  }

  const entity = await tx.entity.findUnique({
    where: { id: entityId },
    select: { type: true },
  });

  if (!entity) {
    throw new Error('Entity not found');
  }

  let remainingToSell = quantity;
  const proceeds = quantity * price - fees;
  let totalCostBase = 0;
  let oldestAcquiredDate: Date | null = null;

  // If specific parcel specified, only use that one
  const parcelsToUse = specificParcelId
    ? position.parcels.filter((p) => p.id === specificParcelId)
    : position.parcels;

  // FIFO: Sell from oldest parcels first
  for (const parcel of parcelsToUse) {
    if (remainingToSell <= 0) break;

    const parcelRemaining = Number(parcel.remainingQuantity);
    const sellFromParcel = Math.min(remainingToSell, parcelRemaining);
    const parcelCostPerUnit = Number(parcel.costBase) / Number(parcel.quantity);
    const costBaseForSale = sellFromParcel * parcelCostPerUnit;

    totalCostBase += costBaseForSale;
    remainingToSell -= sellFromParcel;

    // Track oldest parcel used (for CGT discount eligibility)
    if (!oldestAcquiredDate || parcel.acquiredDate < oldestAcquiredDate) {
      oldestAcquiredDate = parcel.acquiredDate;
    }

    // Update parcel remaining quantity
    await tx.parcel.update({
      where: { id: parcel.id },
      data: {
        remainingQuantity: new Prisma.Decimal(parcelRemaining - sellFromParcel),
      },
    });
  }

  if (remainingToSell > 0) {
    throw new Error(`Insufficient holdings to sell ${quantity} units`);
  }

  // Update or delete position
  const newQuantity = Number(position.quantity) - quantity;
  if (newQuantity <= 0) {
    await tx.position.delete({ where: { id: position.id } });
  } else {
    await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(newQuantity),
      },
    });
  }

  // Calculate CGT
  const discountEligible = oldestAcquiredDate
    ? qualifiesForCGTDiscount(oldestAcquiredDate, date)
    : false;

  const cgtCalc = calculateCGT(proceeds, totalCostBase, discountEligible, entity.type);

  // Create CGT event
  await tx.cGTEvent.create({
    data: {
      entityId,
      assetId,
      transactionId,
      eventDate: date,
      eventType: cgtCalc.capitalGain >= 0 ? 'DISPOSAL' : 'LOSS',
      proceeds: new Prisma.Decimal(proceeds),
      costBase: new Prisma.Decimal(totalCostBase),
      capitalGain: new Prisma.Decimal(cgtCalc.capitalGain),
      discountApplied: discountEligible && cgtCalc.capitalGain > 0 && entity.type !== 'COMPANY',
      discountAmount: new Prisma.Decimal(cgtCalc.discountAmount),
      financialYear: getFinancialYear(date),
    },
  });
}

// ==================== CAPITAL RETURN ====================

async function handleCapitalReturn(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  _quantity: number,
  pricePerUnit: number
) {
  // Capital returns reduce the cost base of parcels proportionally
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  if (!position) {
    throw new Error('No position found for this asset');
  }

  // Calculate total remaining quantity across all parcels
  const totalRemaining = position.parcels.reduce(
    (sum, p) => sum + Number(p.remainingQuantity),
    0
  );

  // Distribute capital return proportionally across all parcels
  for (const parcel of position.parcels) {
    const parcelRemaining = Number(parcel.remainingQuantity);
    const adjustmentAmount = -(pricePerUnit * parcelRemaining); // Negative = reduces cost base

    await tx.parcelAdjustment.create({
      data: {
        parcelId: parcel.id,
        date,
        amount: new Prisma.Decimal(adjustmentAmount),
        reason: 'Capital return',
      },
    });

    // Update parcel cost base (minimum 0)
    const newCostBase = Math.max(0, Number(parcel.costBase) + adjustmentAmount);
    await tx.parcel.update({
      where: { id: parcel.id },
      data: {
        costBase: new Prisma.Decimal(newCostBase),
      },
    });
  }
}

// ==================== GET AVAILABLE PARCELS ====================

export async function getAvailableParcels(entityId: string, assetId: string) {
  const position = await prisma.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  return position?.parcels || [];
}

// ==================== CAN DELETE TRANSACTION ====================

export async function canDeleteTransaction(transactionId: string): Promise<CanDeleteResult> {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      cgtEvent: true,
    },
  });

  if (!transaction) {
    return { allowed: false, reason: 'Transaction not found' };
  }

  if (transaction.type === 'BUY') {
    // Find the parcel created by this buy transaction
    const position = await prisma.position.findUnique({
      where: {
        entityId_assetId: {
          entityId: transaction.entityId,
          assetId: transaction.assetId,
        },
      },
      include: {
        parcels: true,
      },
    });

    if (!position) {
      // Position might have been fully sold - allow deletion
      return { allowed: true };
    }

    const totalCost = Number(transaction.quantity) * Number(transaction.price) + Number(transaction.fees);
    const parcel = position.parcels.find(
      (p) =>
        p.acquiredDate.getTime() === transaction.date.getTime() &&
        Math.abs(Number(p.quantity) - Number(transaction.quantity)) < 0.0001 &&
        Math.abs(Number(p.costBase) - totalCost) < 0.01
    );

    if (parcel) {
      // Check if any shares from this parcel have been sold
      const soldQuantity = Number(parcel.quantity) - Number(parcel.remainingQuantity);
      if (soldQuantity > 0.0001) {
        return {
          allowed: false,
          reason: `Cannot delete: ${soldQuantity.toLocaleString()} shares from this purchase have been sold. Delete those sell transactions first.`,
        };
      }
    }
  }

  // SELL, DIVIDEND, INTEREST, CAPITAL_RETURN can always be deleted
  return { allowed: true };
}

// ==================== DELETE TRANSACTION ====================

export async function deleteTransaction(transactionId: string) {
  const canDelete = await canDeleteTransaction(transactionId);
  if (!canDelete.allowed) {
    throw new Error(canDelete.reason || 'Cannot delete this transaction');
  }

  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      cgtEvent: true,
    },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  return prisma.$transaction(async (tx) => {
    const { type, entityId, assetId, date, quantity, price, fees } = transaction;
    const qty = Number(quantity);
    const prc = Number(price);
    const fee = Number(fees);

    if (type === 'BUY') {
      await reverseBuyTransaction(tx, entityId, assetId, date, qty, prc, fee);
    } else if (type === 'SELL') {
      await reverseSellTransaction(tx, transactionId, entityId, assetId, qty);
    } else if (type === 'CAPITAL_RETURN') {
      await reverseCapitalReturn(tx, entityId, assetId, date, prc);
    }
    // DIVIDEND, INTEREST, EXPENSE don't have side effects to reverse

    // Delete the transaction (CGT event will cascade delete)
    await tx.transaction.delete({ where: { id: transactionId } });
  });
}

// ==================== REVERSE BUY TRANSACTION ====================

async function reverseBuyTransaction(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number
) {
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: true,
    },
  });

  if (!position) {
    return; // Nothing to reverse
  }

  const totalCost = quantity * price + fees;

  // Find and delete the matching parcel
  const parcel = position.parcels.find(
    (p) =>
      p.acquiredDate.getTime() === date.getTime() &&
      Math.abs(Number(p.quantity) - quantity) < 0.0001 &&
      Math.abs(Number(p.costBase) - totalCost) < 0.01
  );

  if (parcel) {
    await tx.parcel.delete({ where: { id: parcel.id } });
  }

  // Recalculate position from remaining parcels
  const remainingParcels = await tx.parcel.findMany({
    where: { positionId: position.id },
  });

  if (remainingParcels.length === 0) {
    // No more parcels, delete position
    await tx.position.delete({ where: { id: position.id } });
  } else {
    // Recalculate average cost from remaining parcels
    const totalQty = remainingParcels.reduce((sum, p) => sum + Number(p.remainingQuantity), 0);
    const totalCostBase = remainingParcels.reduce((sum, p) => {
      const costPerUnit = Number(p.costBase) / Number(p.quantity);
      return sum + Number(p.remainingQuantity) * costPerUnit;
    }, 0);

    await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(totalQty),
        averageCost: totalQty > 0 ? new Prisma.Decimal(totalCostBase / totalQty) : new Prisma.Decimal(0),
      },
    });
  }
}

// ==================== REVERSE SELL TRANSACTION ====================

async function reverseSellTransaction(
  tx: Prisma.TransactionClient,
  transactionId: string,
  entityId: string,
  assetId: string,
  quantity: number
) {
  // Delete CGT event first
  await tx.cGTEvent.deleteMany({ where: { transactionId } });

  // Find position and restore parcel quantities
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  if (position) {
    // Add quantity back to position
    await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(Number(position.quantity) + quantity),
      },
    });

    // Restore to oldest parcels (FIFO reversal)
    let remainingToRestore = quantity;
    for (const parcel of position.parcels) {
      if (remainingToRestore <= 0) break;

      const canRestore = Number(parcel.quantity) - Number(parcel.remainingQuantity);
      const restoreAmount = Math.min(remainingToRestore, canRestore);

      if (restoreAmount > 0) {
        await tx.parcel.update({
          where: { id: parcel.id },
          data: {
            remainingQuantity: new Prisma.Decimal(Number(parcel.remainingQuantity) + restoreAmount),
          },
        });
        remainingToRestore -= restoreAmount;
      }
    }
  } else {
    // EDGE CASE: Position was deleted when sold to zero
    // This requires manual recreation of buy transactions
    throw new Error('Cannot reverse sell: position was fully liquidated. Recreate the buy transactions first.');
  }
}

// ==================== REVERSE CAPITAL RETURN ====================

async function reverseCapitalReturn(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  pricePerUnit: number
) {
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        include: {
          adjustments: {
            where: {
              date,
              reason: 'Capital return',
            },
          },
        },
      },
    },
  });

  if (!position) return;

  // Reverse the adjustments
  for (const parcel of position.parcels) {
    for (const adjustment of parcel.adjustments) {
      // Restore cost base
      await tx.parcel.update({
        where: { id: parcel.id },
        data: {
          costBase: new Prisma.Decimal(Number(parcel.costBase) - Number(adjustment.amount)),
        },
      });

      // Delete the adjustment
      await tx.parcelAdjustment.delete({ where: { id: adjustment.id } });
    }
  }
}

// ==================== UPDATE TRANSACTION ====================

export async function updateTransaction(transactionId: string, updates: UpdateTransactionInput) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  // For BUY/SELL transactions, we need to reverse and re-apply
  if (transaction.type === 'BUY' || transaction.type === 'SELL') {
    return updatePositionAffectingTransaction(transactionId, updates);
  }

  // For other types (DIVIDEND, INTEREST, etc.), just update the record
  return prisma.transaction.update({
    where: { id: transactionId },
    data: {
      date: updates.date,
      quantity: updates.quantity !== undefined ? new Prisma.Decimal(updates.quantity) : undefined,
      price: updates.price !== undefined ? new Prisma.Decimal(updates.price) : undefined,
      fees: updates.fees !== undefined ? new Prisma.Decimal(updates.fees) : undefined,
      notes: updates.notes,
    },
  });
}

async function updatePositionAffectingTransaction(
  transactionId: string,
  updates: UpdateTransactionInput
) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  return prisma.$transaction(async (tx) => {
    const { type, entityId, assetId, date, quantity, price, fees } = transaction;
    const oldQty = Number(quantity);
    const oldPrice = Number(price);
    const oldFees = Number(fees);

    const newDate = updates.date || date;
    const newQty = updates.quantity ?? oldQty;
    const newPrice = updates.price ?? oldPrice;
    const newFees = updates.fees ?? oldFees;

    if (type === 'BUY') {
      // Reverse the old buy
      await reverseBuyTransaction(tx, entityId, assetId, date, oldQty, oldPrice, oldFees);
      // Apply the new buy
      await handleBuyTransactionTx(tx, entityId, assetId, newDate, newQty, newPrice, newFees);
    } else if (type === 'SELL') {
      // Reverse old sell, then re-apply with new values
      await reverseSellTransaction(tx, transactionId, entityId, assetId, oldQty);
      await handleSellTransactionTx(tx, transactionId, entityId, assetId, newDate, newQty, newPrice, newFees);
    }

    // Update the transaction record
    return tx.transaction.update({
      where: { id: transactionId },
      data: {
        date: newDate,
        quantity: new Prisma.Decimal(newQty),
        price: new Prisma.Decimal(newPrice),
        fees: new Prisma.Decimal(newFees),
        notes: updates.notes !== undefined ? updates.notes : transaction.notes,
      },
    });
  });
}

// ==================== TRANSACTION-AWARE HANDLERS ====================

async function handleBuyTransactionTx(
  tx: Prisma.TransactionClient,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number
) {
  let position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
  });

  const totalCost = quantity * price + fees;

  if (position) {
    const existingQuantity = Number(position.quantity);
    const existingCost = Number(position.averageCost) * existingQuantity;
    const newTotalQuantity = existingQuantity + quantity;
    const newAverageCost = (existingCost + totalCost) / newTotalQuantity;

    position = await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(newTotalQuantity),
        averageCost: new Prisma.Decimal(newAverageCost),
      },
    });
  } else {
    position = await tx.position.create({
      data: {
        entityId,
        assetId,
        quantity: new Prisma.Decimal(quantity),
        averageCost: new Prisma.Decimal(totalCost / quantity),
      },
    });
  }

  await tx.parcel.create({
    data: {
      positionId: position.id,
      acquiredDate: date,
      quantity: new Prisma.Decimal(quantity),
      costBase: new Prisma.Decimal(totalCost),
      remainingQuantity: new Prisma.Decimal(quantity),
    },
  });

  // Record the purchase price in PriceHistory for performance calculations
  await tx.priceHistory.upsert({
    where: {
      assetId_date: { assetId, date },
    },
    update: {
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
    create: {
      assetId,
      date,
      price: new Prisma.Decimal(price),
      source: 'MANUAL',
    },
  });
}

async function handleSellTransactionTx(
  tx: Prisma.TransactionClient,
  transactionId: string,
  entityId: string,
  assetId: string,
  date: Date,
  quantity: number,
  price: number,
  fees: number,
  specificParcelId?: string
) {
  const position = await tx.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  if (!position) {
    throw new Error('No position found for this asset');
  }

  const entity = await tx.entity.findUnique({
    where: { id: entityId },
    select: { type: true },
  });

  if (!entity) {
    throw new Error('Entity not found');
  }

  let remainingToSell = quantity;
  const proceeds = quantity * price - fees;
  let totalCostBase = 0;
  let oldestAcquiredDate: Date | null = null;

  const parcelsToUse = specificParcelId
    ? position.parcels.filter((p) => p.id === specificParcelId)
    : position.parcels;

  for (const parcel of parcelsToUse) {
    if (remainingToSell <= 0) break;

    const parcelRemaining = Number(parcel.remainingQuantity);
    const sellFromParcel = Math.min(remainingToSell, parcelRemaining);
    const parcelCostPerUnit = Number(parcel.costBase) / Number(parcel.quantity);
    const costBaseForSale = sellFromParcel * parcelCostPerUnit;

    totalCostBase += costBaseForSale;
    remainingToSell -= sellFromParcel;

    if (!oldestAcquiredDate || parcel.acquiredDate < oldestAcquiredDate) {
      oldestAcquiredDate = parcel.acquiredDate;
    }

    await tx.parcel.update({
      where: { id: parcel.id },
      data: {
        remainingQuantity: new Prisma.Decimal(parcelRemaining - sellFromParcel),
      },
    });
  }

  if (remainingToSell > 0) {
    throw new Error(`Insufficient holdings to sell ${quantity} units`);
  }

  const newQuantity = Number(position.quantity) - quantity;
  if (newQuantity <= 0) {
    await tx.position.delete({ where: { id: position.id } });
  } else {
    await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: new Prisma.Decimal(newQuantity),
      },
    });
  }

  const discountEligible = oldestAcquiredDate
    ? qualifiesForCGTDiscount(oldestAcquiredDate, date)
    : false;

  const cgtCalc = calculateCGT(proceeds, totalCostBase, discountEligible, entity.type);

  // Delete existing CGT event if any, then create new one
  await tx.cGTEvent.deleteMany({ where: { transactionId } });

  await tx.cGTEvent.create({
    data: {
      entityId,
      assetId,
      transactionId,
      eventDate: date,
      eventType: cgtCalc.capitalGain >= 0 ? 'DISPOSAL' : 'LOSS',
      proceeds: new Prisma.Decimal(proceeds),
      costBase: new Prisma.Decimal(totalCostBase),
      capitalGain: new Prisma.Decimal(cgtCalc.capitalGain),
      discountApplied: discountEligible && cgtCalc.capitalGain > 0 && entity.type !== 'COMPANY',
      discountAmount: new Prisma.Decimal(cgtCalc.discountAmount),
      financialYear: getFinancialYear(date),
    },
  });
}

// ==================== GET SINGLE TRANSACTION ====================

export async function getTransaction(transactionId: string) {
  return prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      entity: true,
      asset: true,
      parcel: true,
      cgtEvent: true,
    },
  });
}
