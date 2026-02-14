'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface AssetAllocationData {
  type: string;
  label: string;
  value: number;
  percentage: number;
  count: number;
}

interface EntityPerformance {
  entityId: string;
  entityName: string;
  entityType: string;
  totalValue: number;
  totalCost: number;
  gain: number;
  gainPercentage: number;
  positionCount: number;
}

interface ReportChartsProps {
  assetAllocation: AssetAllocationData[];
  entityPerformance: EntityPerformance[];
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

export function ReportCharts({ assetAllocation, entityPerformance }: ReportChartsProps) {
  if (assetAllocation.length === 0 && entityPerformance.length === 0) {
    return null;
  }

  const pieData = assetAllocation.map((a) => ({
    name: a.label,
    value: a.value,
    percentage: a.percentage,
  }));

  const barData = entityPerformance.map((e) => ({
    name: e.entityName.length > 15 ? e.entityName.substring(0, 15) + '...' : e.entityName,
    value: e.totalValue,
    cost: e.totalCost,
    gain: e.gain,
  }));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Asset Allocation Pie Chart */}
      {assetAllocation.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Asset Allocation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={120}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, payload }) => `${name} ${(payload?.percentage ?? 0).toFixed(1)}%`}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {assetAllocation.map((item, index) => (
                <div key={item.type} className="flex items-center justify-between text-sm">
                  <div className="flex items-center">
                    <div
                      className="w-3 h-3 rounded-full mr-2"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span>{item.label}</span>
                    <span className="text-muted-foreground ml-2">({item.count} positions)</span>
                  </div>
                  <span className="font-medium">{formatCurrency(item.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Entity Performance Bar Chart */}
      {entityPerformance.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Entity Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} layout="vertical">
                  <XAxis
                    type="number"
                    tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  />
                  <YAxis type="category" dataKey="name" width={100} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Legend />
                  <Bar dataKey="value" name="Market Value" fill="#0088FE" />
                  <Bar dataKey="cost" name="Cost Basis" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {entityPerformance.map((entity) => (
                <div key={entity.entityId} className="flex items-center justify-between text-sm">
                  <span>{entity.entityName}</span>
                  <span className={entity.gain >= 0 ? 'text-green-600' : 'text-red-600'}>
                    {entity.gain >= 0 ? '+' : ''}{formatCurrency(entity.gain)} ({entity.gainPercentage.toFixed(1)}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
