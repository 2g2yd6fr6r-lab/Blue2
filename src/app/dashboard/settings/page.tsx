import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground">
          Manage your account and application settings
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Your account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Name</p>
                <p className="font-medium">{session.user.name || 'Not set'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{session.user.email}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Role</p>
                <Badge variant="outline" className="mt-1">
                  {session.user.role}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application Info</CardTitle>
            <CardDescription>About this application</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Version</p>
              <p className="font-medium">1.0.0</p>
            </div>
            <Separator />
            <div>
              <p className="text-sm text-muted-foreground">Description</p>
              <p className="text-sm mt-1">
                Family Office Portfolio Tracker - A comprehensive solution for Australian family offices
                to track investments across multiple entities with full CGT support.
              </p>
            </div>
            <Separator />
            <div>
              <p className="text-sm text-muted-foreground">Features</p>
              <ul className="text-sm mt-1 list-disc list-inside space-y-1 text-muted-foreground">
                <li>Multi-entity support (Trusts, Companies, Personal)</li>
                <li>Flexible asset types (Equities, Bonds, Property, etc.)</li>
                <li>Inter-entity loan tracking</li>
                <li>Manual price entry</li>
                <li>CGT parcel tracking with 12-month discount</li>
                <li>Australian financial year support</li>
                <li>Role-based access control</li>
                <li>Portfolio analytics and reporting</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Role Permissions</CardTitle>
            <CardDescription>What each role can do</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <Badge>ADMIN</Badge>
                  <span className="text-sm font-medium">Administrator</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Full access to all entities and features. Can manage users and delete entities.
                </p>
              </div>
              <Separator />
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <Badge variant="secondary">EDITOR</Badge>
                  <span className="text-sm font-medium">Editor</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Can create and edit entities, assets, and transactions. Cannot delete entities or manage users.
                </p>
              </div>
              <Separator />
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <Badge variant="outline">VIEWER</Badge>
                  <span className="text-sm font-medium">Viewer</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Read-only access to entities they have permission for. Cannot create or modify data.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
