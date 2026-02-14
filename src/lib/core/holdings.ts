/**
 * CORE HOLDINGS MANAGEMENT
 *
 * This file provides atomic operations for creating complete holdings.
 * A "holding" is the combination of:
 * - Asset (the instrument being held)
 * - Transaction (the initial BUY)
 * - Position (current quantity held)
 * - Parcel (cost lot for CGT tracking)
 * - PriceHistory (initial price for performance)
 *
 * Following Sharesight's model: you cannot have a holding without a trade.
 */

import prisma from '../prisma';
import { AssetType, Prisma } from '@prisma/client';
import { getFinancialYear, qualifiesForCGTDiscount, calculateCGT } from './cgt-utils';

// ==================== TYPES ====================

export interface CreateHoldingInput {
  entityId: string;
  asset: {
    name: string;
    code?: string;
    type: AssetType;
    currency?: string;
    metadata?: Record<string, unknown>;
  };
  purchase: {
    date: Date;
    quantity: number;
    price: number;
    fees?: number;
    notes?: string;
  };
}

export interface HoldingResult {
  asset: Prisma.AssetGetPayload<{ include: { entity: true } }>;
  transaction: Prisma.TransactionGetPayload<object>;
  position: Prisma.PositionGetPayload<{ include: { parcels: true } }>;
  parcel: Prisma.ParcelGetPayload<object>;
  priceHistory: Prisma.PriceHistoryGetPayload<object>;
}

// ==================== CREATE HOLDING ====================

/**
 * Creates a complete holding atomically.
 *
 * This is the primary function for adding new investments to a portfolio.
 * It ensures all related records are created in a single transaction,
 * preventing orphan assets or incomplete holdings.
 *
 * @param input - The holding details (asset info + purchase details)
 * @returns All created entities
 * @throws Error if validation fails or database operation fails
 */
export async function createHolding(input: CreateHoldingInput): Promise<HoldingResult> {
  // Validate inputs
  validateHoldingInput(input);

  return prisma.$transaction(async (tx) => {
    const { entityId, asset, purchase } = input;
    const { date, quantity, price, fees = 0, notes } = purchase;

    // 1. Create the Asset
    const createdAsset = await tx.asset.create({
      data: {
        name: asset.name,
        code: asset.code,
        type: asset.type,
        currency: asset.currency || 'AUD',
        entityId,
        metadata: asset.metadata as Prisma.InputJsonValue | undefined,
      },
      include: {
        entity: true,
      },
    });

    // 2. Create the BUY Transaction
    const transaction = await tx.transaction.create({
      data: {
        entityId,
        assetId: createdAsset.id,
        type: 'BUY',
        date,
        quantity: new Prisma.Decimal(quantity),
        price: new Prisma.Decimal(price),
        fees: new Prisma.Decimal(fees),
        notes,
      },
    });

    // 3. Create the Position
    const totalCost = quantity * price + fees;
    const position = await tx.position.create({
      data: {
        entityId,
        assetId: createdAsset.id,
        quantity: new Prisma.Decimal(quantity),
        averageCost: new Prisma.Decimal(totalCost / quantity),
      },
      include: {
        parcels: true,
      },
    });

    // 4. Create the Parcel (cost lot for FIFO CGT tracking)
    const parcel = await tx.parcel.create({
      data: {
        positionId: position.id,
        acquiredDate: date,
        quantity: new Prisma.Decimal(quantity),
        costBase: new Prisma.Decimal(totalCost),
        remainingQuantity: new Prisma.Decimal(quantity),
      },
    });

    // 5. Create PriceHistory entry (for performance calculations)
    const priceHistory = await tx.priceHistory.create({
      data: {
        assetId: createdAsset.id,
        date,
        price: new Prisma.Decimal(price),
        source: 'MANUAL',
      },
    });

    // Refetch position with parcels included
    const positionWithParcels = await tx.position.findUniqueOrThrow({
      where: { id: position.id },
      include: { parcels: true },
    });

    return {
      asset: createdAsset,
      transaction,
      position: positionWithParcels,
      parcel,
      priceHistory,
    };
  });
}

// ==================== ADD TO EXISTING HOLDING ====================

export interface AddToHoldingInput {
  entityId: string;
  assetId: string;
  purchase: {
    date: Date;
    quantity: number;
    price: number;
    fees?: number;
    notes?: string;
  };
}

/**
 * Adds additional shares/units to an existing holding.
 *
 * Creates a new BUY transaction, updates the position,
 * and creates a new parcel for the additional units.
 *
 * @param input - The purchase details for the existing asset
 * @returns The created transaction and updated position
 */
export async function addToHolding(input: AddToHoldingInput) {
  const { entityId, assetId, purchase } = input;
  const { date, quantity, price, fees = 0, notes } = purchase;

  // Validate
  if (quantity <= 0) {
    throw new Error('Quantity must be greater than 0');
  }
  if (price <= 0) {
    throw new Error('Price must be greater than 0');
  }

  return prisma.$transaction(async (tx) => {
    // Verify asset exists and belongs to entity
    const asset = await tx.asset.findFirst({
      where: { id: assetId, entityId },
    });

    if (!asset) {
      throw new Error('Asset not found or does not belong to this entity');
    }

    // Create the BUY Transaction
    const transaction = await tx.transaction.create({
      data: {
        entityId,
        assetId,
        type: 'BUY',
        date,
        quantity: new Prisma.Decimal(quantity),
        price: new Prisma.Decimal(price),
        fees: new Prisma.Decimal(fees),
        notes,
      },
    });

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
      // Create new position (shouldn't happen for existing holding, but handle it)
      position = await tx.position.create({
        data: {
          entityId,
          assetId,
          quantity: new Prisma.Decimal(quantity),
          averageCost: new Prisma.Decimal(totalCost / quantity),
        },
      });
    }

    // Create new parcel
    const parcel = await tx.parcel.create({
      data: {
        positionId: position.id,
        acquiredDate: date,
        quantity: new Prisma.Decimal(quantity),
        costBase: new Prisma.Decimal(totalCost),
        remainingQuantity: new Prisma.Decimal(quantity),
      },
    });

    // Update price history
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

    return {
      transaction,
      position,
      parcel,
    };
  });
}

// ==================== VALIDATION ====================

function validateHoldingInput(input: CreateHoldingInput): void {
  const { entityId, asset, purchase } = input;

  // Entity validation
  if (!entityId || entityId.trim() === '') {
    throw new Error('Entity ID is required');
  }

  // Asset validation
  if (!asset.name || asset.name.trim() === '') {
    throw new Error('Asset name is required');
  }

  if (!asset.type) {
    throw new Error('Asset type is required');
  }

  // For EQUITY type, code is strongly recommended
  if (asset.type === 'EQUITY' && !asset.code) {
    // Warning: not throwing, but could log
    console.warn('Creating EQUITY asset without ticker code');
  }

  // Purchase validation
  if (!purchase.date) {
    throw new Error('Purchase date is required');
  }

  if (purchase.date > new Date()) {
    throw new Error('Purchase date cannot be in the future');
  }

  if (purchase.quantity <= 0) {
    throw new Error('Quantity must be greater than 0');
  }

  if (purchase.price <= 0) {
    throw new Error('Price must be greater than 0');
  }

  if (purchase.fees !== undefined && purchase.fees < 0) {
    throw new Error('Fees cannot be negative');
  }
}

// ==================== GET HOLDING SUMMARY ====================

export interface HoldingSummary {
  assetId: string;
  assetName: string;
  assetCode: string | null;
  assetType: AssetType;
  currency: string;
  quantity: number;
  averageCost: number;
  totalCostBase: number;
  currentPrice: number | null;
  marketValue: number | null;
  unrealizedGain: number | null;
  unrealizedGainPercent: number | null;
  firstPurchaseDate: Date | null;
  parcelCount: number;
}

/**
 * Gets a summary of a holding including current value and unrealized gains.
 */
export async function getHoldingSummary(
  entityId: string,
  assetId: string
): Promise<HoldingSummary | null> {
  const position = await prisma.position.findUnique({
    where: {
      entityId_assetId: { entityId, assetId },
    },
    include: {
      asset: {
        include: {
          priceHistory: {
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
      },
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  if (!position) {
    return null;
  }

  const quantity = Number(position.quantity);
  const averageCost = Number(position.averageCost);
  const currentPrice = position.asset.priceHistory[0]
    ? Number(position.asset.priceHistory[0].price)
    : null;

  // Calculate total cost base from active parcels
  const totalCostBase = position.parcels.reduce((sum, parcel) => {
    const costPerUnit = Number(parcel.costBase) / Number(parcel.quantity);
    return sum + costPerUnit * Number(parcel.remainingQuantity);
  }, 0);

  // Calculate market value and unrealized gain
  const marketValue = currentPrice !== null ? quantity * currentPrice : null;
  const unrealizedGain = marketValue !== null ? marketValue - totalCostBase : null;
  const unrealizedGainPercent =
    unrealizedGain !== null && totalCostBase > 0
      ? (unrealizedGain / totalCostBase) * 100
      : null;

  // Find first purchase date
  const firstPurchaseDate =
    position.parcels.length > 0 ? position.parcels[0].acquiredDate : null;

  return {
    assetId: position.asset.id,
    assetName: position.asset.name,
    assetCode: position.asset.code,
    assetType: position.asset.type,
    currency: position.asset.currency,
    quantity,
    averageCost,
    totalCostBase,
    currentPrice,
    marketValue,
    unrealizedGain,
    unrealizedGainPercent,
    firstPurchaseDate,
    parcelCount: position.parcels.length,
  };
}
