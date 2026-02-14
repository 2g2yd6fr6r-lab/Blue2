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

interface EntityBreakdown {
  name: string;
  type: string;
  value: number;
  cost: number;
  count: number;
}

interface AssetAllocation {
  type: string;
  value: number;
  percentage: number;
}

interface DashboardChartsProps {
  entityBreakdown: EntityBreakdown[];
  assetAllocation: AssetAllocation[];
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

const ASSET_TYPE_LABELS: Record<string, string> = {
  EQUITY: 'Equities',
  BOND: 'Bonds',
  PROPERTY: 'Property',
  CASH: 'Cash',
  LOAN: 'Loans',
  PRIVATE_EQUITY: 'Private Equity',
  OTHER: 'Other',
};

export function DashboardCharts({ entityBreakdown, assetAllocation }: DashboardChartsProps) {
  if (entityBreakdown.length === 0 && assetAllocation.length === 0) {
    return null;
  }

  const pieData = assetAllocation.map((a) => ({
    name: ASSET_TYPE_LABELS[a.type] || a.type,
    value: a.value,
    percentage: a.percentage,
  }));

  const barData = entityBreakdown.map((e) => ({
    name: e.name,
    value: e.value,
    cost: e.cost,
    gain: e.value - e.cost,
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
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, payload }) => `${name} ${(payload?.percentage ?? 0).toFixed(1)}%`}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Entity Value Bar Chart */}
      {entityBreakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Entity Values</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <XAxis dataKey="name" />
                  <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                  <Legend />
                  <Bar dataKey="value" name="Market Value" fill="#0088FE" />
                  <Bar dataKey="cost" name="Cost Basis" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
