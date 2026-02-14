import type {
  User,
  Entity,
  EntityRelationship,
  EntityPermission,
  Asset,
  InterEntityLoan,
  Position,
  Parcel,
  ParcelAdjustment,
  Transaction,
  PriceHistory,
  CGTEvent,
  UserRole,
  EntityType,
  AssetType,
  TransactionType,
  AccessLevel,
  RelationshipType,
  PriceSource,
  CGTEventType,
} from '@prisma/client';

// Re-export Prisma types
export type {
  User,
  Entity,
  EntityRelationship,
  EntityPermission,
  Asset,
  InterEntityLoan,
  Position,
  Parcel,
  ParcelAdjustment,
  Transaction,
  PriceHistory,
  CGTEvent,
};

// Re-export enums
export {
  UserRole,
  EntityType,
  AssetType,
  TransactionType,
  AccessLevel,
  RelationshipType,
  PriceSource,
  CGTEventType,
} from '@prisma/client';

// Extended types with relations
export interface EntityWithRelations extends Entity {
  permissions?: EntityPermission[];
  assets?: Asset[];
  positions?: PositionWithAsset[];
  childRelationships?: EntityRelationship[];
  parentRelationships?: EntityRelationship[];
}

export interface AssetWithRelations extends Asset {
  entity?: Entity;
  positions?: Position[];
  priceHistory?: PriceHistory[];
  interEntityLoan?: InterEntityLoan | null;
}

export interface PositionWithAsset extends Position {
  asset: Asset;
  parcels?: Parcel[];
}

export interface TransactionWithRelations extends Transaction {
  entity: Entity;
  asset: Asset;
  parcel?: Parcel | null;
  cgtEvent?: CGTEvent | null;
}

export interface CGTEventWithRelations extends CGTEvent {
  entity: Entity;
  asset: Asset;
  transaction: Transaction;
}

// Form types
export interface CreateEntityInput {
  name: string;
  type: EntityType;
  abn?: string;
  tfn?: string;
  taxYearEnd?: number;
  metadata?: Record<string, unknown>;
}

export interface CreateAssetInput {
  name: string;
  code?: string;
  type: AssetType;
  currency?: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

export interface CreateTransactionInput {
  entityId: string;
  assetId: string;
  type: TransactionType;
  date: Date;
  quantity: number;
  price: number;
  fees?: number;
  notes?: string;
  parcelId?: string;
}

export interface CreatePriceInput {
  assetId: string;
  date: Date;
  price: number;
  currency?: string;
}

// Dashboard types
export interface PortfolioSummary {
  totalValue: number;
  totalCost: number;
  totalGain: number;
  gainPercentage: number;
  entityBreakdown: EntitySummary[];
  assetAllocation: AssetAllocation[];
}

export interface EntitySummary {
  entity: Entity;
  totalValue: number;
  totalCost: number;
  totalGain: number;
  positionCount: number;
}

export interface AssetAllocation {
  type: AssetType;
  value: number;
  percentage: number;
}

export interface CGTSummary {
  financialYear: string;
  totalGains: number;
  totalLosses: number;
  netGain: number;
  discountApplied: number;
  taxableGain: number;
  events: CGTEventWithRelations[];
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
