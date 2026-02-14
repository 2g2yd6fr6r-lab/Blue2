import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: portfolioId, assetId } = await params;

    // Check access to the portfolio
    const hasAccess = await checkEntityAccess(session.user.id, portfolioId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Fetch asset with all related data
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: {
        priceHistory: {
          orderBy: { date: 'desc' },
          take: 1,
        },
        tags: {
          include: { tag: true },
        },
      },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    // Fetch position with parcels for this portfolio
    const position = await prisma.position.findUnique({
      where: {
        entityId_assetId: {
          entityId: portfolioId,
          assetId,
        },
      },
      include: {
        parcels: {
          include: {
            adjustments: {
              orderBy: { date: 'desc' },
            },
          },
          orderBy: { acquiredDate: 'asc' },
        },
      },
    });

    // Fetch transactions for this holding
    const transactions = await prisma.transaction.findMany({
      where: {
        entityId: portfolioId,
        assetId,
      },
      include: {
        cgtEvent: true,
        parcel: true,
      },
      orderBy: { date: 'desc' },
    });

    // Compute summary metrics
    const quantity = position ? Number(position.quantity) : 0;
    const avgCost = position ? Number(position.averageCost) : 0;
    const latestPrice = asset.priceHistory[0]?.price
      ? Number(asset.priceHistory[0].price)
      : avgCost;
    const marketValue = quantity * latestPrice;
    const costBasis = quantity * avgCost;
    const unrealizedGain = marketValue - costBasis;
    const unrealizedGainPercent = costBasis > 0 ? (unrealizedGain / costBasis) * 100 : 0;

    // Process parcels with remaining quantity > 0 for CGT display
    const activeParcels = position?.parcels.filter(
      (p) => Number(p.remainingQuantity) > 0
    ) || [];

    const cgtParcels = activeParcels.map((parcel) => {
      const costPerUnit = Number(parcel.costBase) / Number(parcel.quantity);
      const remaining = Number(parcel.remainingQuantity);
      const totalCostBase = costPerUnit * remaining;

      // Calculate adjusted cost base after any adjustments
      const adjustments = parcel.adjustments.reduce(
        (sum, adj) => sum + Number(adj.amount),
        0
      );
      const adjustedCostBase = totalCostBase + adjustments;

      return {
        id: parcel.id,
        acquiredDate: parcel.acquiredDate,
        quantity: Number(parcel.quantity),
        remainingQuantity: remaining,
        costBase: Number(parcel.costBase),
        costPerUnit,
        adjustedCostBase,
        adjustments: parcel.adjustments,
      };
    });

    return NextResponse.json({
      asset: {
        ...asset,
        tags: asset.tags.map((at) => at.tag),
      },
      position: position ? {
        id: position.id,
        quantity,
        averageCost: avgCost,
      } : null,
      summary: {
        quantity,
        avgCost,
        latestPrice,
        marketValue,
        costBasis,
        unrealizedGain,
        unrealizedGainPercent,
      },
      transactions,
      cgtParcels,
    });
  } catch (error) {
    console.error('Error fetching holding detail:', error);
    return NextResponse.json({ error: 'Failed to fetch holding' }, { status: 500 });
  }
}
