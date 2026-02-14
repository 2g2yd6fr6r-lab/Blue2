import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import {
  getAssetAllocation,
  getEntityPerformance,
  getTopHoldings,
  getTransactionSummary,
  getDividendHistory,
} from '@/lib/analytics';
import { getCGTSummaryByYear, getCurrentFinancialYear } from '@/lib/cgt';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatPercentage, formatDate } from '@/lib/utils';
import { ReportCharts } from '@/components/charts/report-charts';
import { FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default async function ReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const entities = await getUserEntities(session.user.id);
  const entityIds = entities.map((e) => e.id);

  const [
    assetAllocation,
    entityPerformance,
    topHoldings,
    transactionSummary,
    dividendHistory,
    cgtSummary,
  ] = await Promise.all([
    getAssetAllocation(entityIds),
    getEntityPerformance(entityIds),
    getTopHoldings(entityIds),
    getTransactionSummary(entityIds, 90),
    getDividendHistory(entityIds),
    getCGTSummaryByYear(entityIds),
  ]);

  const totalPortfolioValue = entityPerformance.reduce((sum, e) => sum + e.totalValue, 0);
  const totalPortfolioCost = entityPerformance.reduce((sum, e) => sum + e.totalCost, 0);
  const totalGain = totalPortfolioValue - totalPortfolioCost;
  const currentFY = getCurrentFinancialYear();
  const currentFYCGT = cgtSummary.find((s) => s.financialYear === currentFY);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Reports</h2>
          <p className="text-muted-foreground">
            Portfolio analytics and reporting
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Portfolio</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalPortfolioValue)}</div>
            <p className="text-xs text-muted-foreground">
              Across {entities.length} entities
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Return</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalGain >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatPercentage((totalGain / totalPortfolioCost) * 100 || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(totalGain)} gain/loss
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Dividends (YTD)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(dividendHistory.byYear.find((y) => y.year === currentFY)?.amount || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              FY {currentFY}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Taxable CGT</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(currentFYCGT?.taxableGain || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              FY {currentFY}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <ReportCharts
        assetAllocation={assetAllocation}
        entityPerformance={entityPerformance}
      />

      <Tabs defaultValue="holdings">
        <TabsList>
          <TabsTrigger value="holdings">Top Holdings</TabsTrigger>
          <TabsTrigger value="entities">By Entity</TabsTrigger>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
          <TabsTrigger value="dividends">Dividends</TabsTrigger>
        </TabsList>

        <TabsContent value="holdings" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Top 10 Holdings</CardTitle>
              <CardDescription>Largest positions by market value</CardDescription>
            </CardHeader>
            <CardContent>
              {topHoldings.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset</TableHead>
                      <TableHead>Entity</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Avg Cost</TableHead>
                      <TableHead className="text-right">Current Price</TableHead>
                      <TableHead className="text-right">Market Value</TableHead>
                      <TableHead className="text-right">Gain/Loss</TableHead>
                      <TableHead className="text-right">Return</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topHoldings.map((holding) => (
                      <TableRow key={holding.position.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{holding.asset.name}</p>
                            {holding.asset.code && (
                              <p className="text-xs text-muted-foreground">{holding.asset.code}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{holding.entity.name}</TableCell>
                        <TableCell className="text-right">{holding.quantity.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{formatCurrency(holding.avgCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(holding.currentPrice)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(holding.value)}</TableCell>
                        <TableCell className={`text-right ${holding.gain >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(holding.gain)}
                        </TableCell>
                        <TableCell className={`text-right ${holding.gainPercentage >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatPercentage(holding.gainPercentage)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">No holdings yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="entities" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance by Entity</CardTitle>
              <CardDescription>Portfolio breakdown by entity</CardDescription>
            </CardHeader>
            <CardContent>
              {entityPerformance.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entity</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Positions</TableHead>
                      <TableHead className="text-right">Cost Basis</TableHead>
                      <TableHead className="text-right">Market Value</TableHead>
                      <TableHead className="text-right">Gain/Loss</TableHead>
                      <TableHead className="text-right">Return</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entityPerformance.map((entity) => (
                      <TableRow key={entity.entityId}>
                        <TableCell className="font-medium">{entity.entityName}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{entity.entityType}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{entity.positionCount}</TableCell>
                        <TableCell className="text-right">{formatCurrency(entity.totalCost)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(entity.totalValue)}</TableCell>
                        <TableCell className={`text-right ${entity.gain >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(entity.gain)}
                        </TableCell>
                        <TableCell className={`text-right ${entity.gainPercentage >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatPercentage(entity.gainPercentage)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">No entities with positions.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity (Last 90 Days)</CardTitle>
              <CardDescription>Transaction summary and history</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(transactionSummary.totalBuys)}</p>
                  <p className="text-sm text-muted-foreground">Buys ({transactionSummary.buyCount})</p>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-2xl font-bold text-red-600">{formatCurrency(transactionSummary.totalSells)}</p>
                  <p className="text-sm text-muted-foreground">Sells ({transactionSummary.sellCount})</p>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-2xl font-bold">{formatCurrency(transactionSummary.totalDividends)}</p>
                  <p className="text-sm text-muted-foreground">Dividends ({transactionSummary.dividendCount})</p>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-2xl font-bold">{formatCurrency(transactionSummary.totalInterest)}</p>
                  <p className="text-sm text-muted-foreground">Interest ({transactionSummary.interestCount})</p>
                </div>
              </div>

              {transactionSummary.transactions.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Entity</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactionSummary.transactions.slice(0, 20).map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell>{formatDate(tx.date)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={tx.type === 'BUY' ? 'default' : tx.type === 'SELL' ? 'destructive' : 'secondary'}
                          >
                            {tx.type}
                          </Badge>
                        </TableCell>
                        <TableCell>{tx.entity.name}</TableCell>
                        <TableCell>{tx.asset.name}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(Number(tx.quantity) * Number(tx.price))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dividends" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Dividend History</CardTitle>
              <CardDescription>Dividend income by financial year</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center p-6 bg-muted rounded-lg">
                <p className="text-3xl font-bold">{formatCurrency(dividendHistory.total)}</p>
                <p className="text-muted-foreground">Total dividends received</p>
              </div>

              {dividendHistory.byYear.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Financial Year</TableHead>
                      <TableHead className="text-right">Total Dividends</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dividendHistory.byYear.map((year) => (
                      <TableRow key={year.year}>
                        <TableCell className="font-medium">{year.year}</TableCell>
                        <TableCell className="text-right">{formatCurrency(year.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
