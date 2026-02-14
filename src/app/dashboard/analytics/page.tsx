import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import { getCGTSummaryByYear, getCGTEventsByYear, getUnrealizedGains, getCurrentFinancialYear } from '@/lib/cgt';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { Calculator, TrendingUp, TrendingDown, Tags } from 'lucide-react';

export default async function AnalyticsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const entities = await getUserEntities(session.user.id);
  const entityIds = entities.map((e) => e.id);

  const currentFY = getCurrentFinancialYear();
  const summaries = await getCGTSummaryByYear(entityIds);
  const currentYearEvents = await getCGTEventsByYear(entityIds, currentFY);
  const unrealizedGains = await getUnrealizedGains(entityIds);

  const totalUnrealized = unrealizedGains.reduce((sum, u) => sum + u.unrealizedGain, 0);
  const totalDiscountEligible = unrealizedGains.reduce((sum, u) => sum + u.discountEligibleGain, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Analytics</h2>
        <p className="text-muted-foreground">
          Portfolio analytics, returns tracking, and capital gains tax reporting
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Current FY ({currentFY})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaries.find((s) => s.financialYear === currentFY)
                ? formatCurrency(summaries.find((s) => s.financialYear === currentFY)!.taxableGain)
                : '$0.00'}
            </div>
            <p className="text-xs text-muted-foreground">Taxable capital gain</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Unrealized Gains</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn('text-2xl font-bold', totalUnrealized >= 0 ? 'text-success' : 'text-destructive')}>
              {formatCurrency(totalUnrealized)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(totalDiscountEligible)} discount eligible
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">CGT Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{currentYearEvents.length}</div>
            <p className="text-xs text-muted-foreground">This financial year</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Portfolios</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{entities.length}</div>
            <p className="text-xs text-muted-foreground">Being tracked</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="cgt">
        <TabsList>
          <TabsTrigger value="cgt">Capital Gains Tax</TabsTrigger>
          <TabsTrigger value="events">CGT Events ({currentYearEvents.length})</TabsTrigger>
          <TabsTrigger value="unrealized">Unrealized Gains ({unrealizedGains.length})</TabsTrigger>
          <TabsTrigger value="tags" disabled>
            <Tags className="mr-2 h-4 w-4" />
            Tags (Coming Soon)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cgt" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Capital Gains by Financial Year</CardTitle>
              <CardDescription>Summary of realized gains and losses</CardDescription>
            </CardHeader>
            <CardContent>
              {summaries.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Financial Year</TableHead>
                      <TableHead className="text-right">Total Gains</TableHead>
                      <TableHead className="text-right">Total Losses</TableHead>
                      <TableHead className="text-right">Net Gain</TableHead>
                      <TableHead className="text-right">CGT Discount</TableHead>
                      <TableHead className="text-right">Taxable Gain</TableHead>
                      <TableHead className="text-right">Events</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summaries.map((summary) => (
                      <TableRow key={summary.financialYear}>
                        <TableCell className="font-medium">
                          {summary.financialYear}
                          {summary.financialYear === currentFY && (
                            <Badge variant="secondary" className="ml-2">Current</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-success">
                          {formatCurrency(summary.totalGains)}
                        </TableCell>
                        <TableCell className="text-right text-destructive">
                          {formatCurrency(summary.totalLosses)}
                        </TableCell>
                        <TableCell className={cn('text-right', summary.netGain >= 0 ? 'text-success' : 'text-destructive')}>
                          {formatCurrency(summary.netGain)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(summary.discountAmount)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(summary.taxableGain)}
                        </TableCell>
                        <TableCell className="text-right">{summary.eventCount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12">
                  <Calculator className="mx-auto h-12 w-12 text-muted-foreground" />
                  <h3 className="mt-4 text-lg font-semibold">No CGT events yet</h3>
                  <p className="mt-2 text-muted-foreground">
                    Record sell transactions to generate CGT events.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>CGT Events - FY {currentFY}</CardTitle>
              <CardDescription>All disposal events this financial year</CardDescription>
            </CardHeader>
            <CardContent>
              {currentYearEvents.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Portfolio</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Proceeds</TableHead>
                      <TableHead className="text-right">Cost Base</TableHead>
                      <TableHead className="text-right">Gain/Loss</TableHead>
                      <TableHead>Discount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {currentYearEvents.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{formatDate(event.eventDate)}</TableCell>
                        <TableCell>{event.entity.name}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{event.asset.name}</p>
                            {event.asset.code && (
                              <p className="text-xs text-muted-foreground">{event.asset.code}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(event.proceeds))}</TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(event.costBase))}</TableCell>
                        <TableCell className={cn('text-right', Number(event.capitalGain) >= 0 ? 'text-success' : 'text-destructive')}>
                          {formatCurrency(Number(event.capitalGain))}
                        </TableCell>
                        <TableCell>
                          {event.discountApplied ? (
                            <Badge variant="secondary">50% - {formatCurrency(Number(event.discountAmount))}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No CGT events this financial year.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="unrealized" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Unrealized Gains</CardTitle>
              <CardDescription>Potential CGT on current holdings</CardDescription>
            </CardHeader>
            <CardContent>
              {unrealizedGains.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Portfolio</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Cost Base</TableHead>
                      <TableHead className="text-right">Market Value</TableHead>
                      <TableHead className="text-right">Unrealized Gain</TableHead>
                      <TableHead className="text-right">Discount Eligible</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unrealizedGains.map((item) => (
                      <TableRow key={item.position.id}>
                        <TableCell>{item.entity.name}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{item.asset.name}</p>
                            {item.asset.code && (
                              <p className="text-xs text-muted-foreground">{item.asset.code}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{item.quantity.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.costBase)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.marketValue)}</TableCell>
                        <TableCell className={cn('text-right', item.unrealizedGain >= 0 ? 'text-success' : 'text-destructive')}>
                          <div className="flex items-center justify-end">
                            {item.unrealizedGain >= 0 ? (
                              <TrendingUp className="mr-1 h-4 w-4" />
                            ) : (
                              <TrendingDown className="mr-1 h-4 w-4" />
                            )}
                            {formatCurrency(item.unrealizedGain)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          {item.discountEligibleGain > 0 ? (
                            <Badge variant="secondary">{formatCurrency(item.discountEligibleGain)}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No positions with unrealized gains.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tags" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Asset Tags</CardTitle>
              <CardDescription>Group assets by custom tags for analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <Tags className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-semibold">Coming Soon</h3>
                <p className="mt-2 text-muted-foreground">
                  Tag your assets for custom grouping and analytics. Track returns by sector, strategy, or any custom category.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
