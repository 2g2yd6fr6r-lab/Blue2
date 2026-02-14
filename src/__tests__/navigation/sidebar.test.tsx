import { render, screen } from '@testing-library/react';
import { Sidebar } from '@/components/navigation/sidebar';

// Mock usePathname to return different paths
const mockPathname = jest.fn();
jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
}));

describe('Sidebar Navigation', () => {
  beforeEach(() => {
    mockPathname.mockReturnValue('/dashboard');
  });

  it('renders all navigation items', () => {
    render(<Sidebar />);

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Portfolios')).toBeInTheDocument();
    expect(screen.getByText('Assets')).toBeInTheDocument();
    expect(screen.getByText('Analytics')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders Portfolio Tracker logo link', () => {
    render(<Sidebar />);

    const logoLink = screen.getByText('Portfolio Tracker');
    expect(logoLink).toBeInTheDocument();
    expect(logoLink.closest('a')).toHaveAttribute('href', '/dashboard');
  });

  it('has correct href for each navigation item', () => {
    render(<Sidebar />);

    const expectedRoutes = [
      { name: 'Dashboard', href: '/dashboard' },
      { name: 'Portfolios', href: '/dashboard/portfolios' },
      { name: 'Assets', href: '/dashboard/assets' },
      { name: 'Analytics', href: '/dashboard/analytics' },
      { name: 'Reports', href: '/dashboard/reports' },
      { name: 'Settings', href: '/dashboard/settings' },
    ];

    expectedRoutes.forEach(({ name, href }) => {
      const link = screen.getByText(name).closest('a');
      expect(link).toHaveAttribute('href', href);
    });
  });

  it('highlights the active navigation item', () => {
    mockPathname.mockReturnValue('/dashboard');
    render(<Sidebar />);

    const dashboardLink = screen.getByText('Dashboard').closest('a');
    expect(dashboardLink).toHaveClass('bg-primary-foreground/20', 'text-primary-foreground');
  });

  it('highlights nested routes correctly', () => {
    mockPathname.mockReturnValue('/dashboard/portfolios/123');
    render(<Sidebar />);

    const portfoliosLink = screen.getByText('Portfolios').closest('a');
    expect(portfoliosLink).toHaveClass('bg-primary-foreground/20', 'text-primary-foreground');
  });

  it('all routes start with /dashboard prefix', () => {
    render(<Sidebar />);

    const links = screen.getAllByRole('link');
    links.forEach((link) => {
      const href = link.getAttribute('href');
      expect(href).toMatch(/^\/dashboard/);
    });
  });
});
