import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess } from '@/lib/auth';
import { getAvailableParcels } from '@/lib/transactions';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entityId = searchParams.get('entityId');
    const assetId = searchParams.get('assetId');

    if (!entityId || !assetId) {
      return NextResponse.json({ error: 'entityId and assetId required' }, { status: 400 });
    }

    const hasAccess = await checkEntityAccess(session.user.id, entityId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const parcels = await getAvailableParcels(entityId, assetId);

    return NextResponse.json({ parcels });
  } catch (error) {
    console.error('Error fetching parcels:', error);
    return NextResponse.json({ error: 'Failed to fetch parcels' }, { status: 500 });
  }
}
