import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CalendarClock,
  ClipboardList,
  History,
  LayoutDashboard,
  Repeat,
  User,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { BreadcrumbItem } from "@/components/layout/PageHeader";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Accounts",
    items: [{ label: "Wallets", href: "/wallets", icon: Wallet }],
  },
  {
    title: "Payments",
    items: [
      { label: "Deposit", href: "/deposit", icon: ArrowDownToLine },
      { label: "Withdraw", href: "/withdraw", icon: ArrowUpFromLine },
      { label: "Transfer", href: "/transfer", icon: ArrowLeftRight },
    ],
  },
  {
    title: "Transactions",
    items: [
      { label: "Transaction History", href: "/transactions", icon: History },
    ],
  },
  {
    title: "Automation",
    items: [
      {
        label: "Scheduled Payments",
        href: "/scheduled-payments",
        icon: CalendarClock,
      },
      {
        label: "Recurring Payments",
        href: "/recurring-payments",
        icon: Repeat,
      },
      {
        label: "Execution History",
        href: "/execution-history",
        icon: ClipboardList,
      },
    ],
  },
  {
    title: "Account",
    items: [{ label: "Profile", href: "/profile", icon: User }],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap(
  (section) => section.items
);

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/wallets": "Wallets",
  "/deposit": "Deposit",
  "/withdraw": "Withdraw",
  "/transfer": "Transfer",
  "/scheduled-payments": "Scheduled Payments",
  "/scheduled-payments/new": "Schedule Transfer",
  "/recurring-payments": "Recurring Payments",
  "/recurring-payments/new": "New Recurring Payment",
  "/execution-history": "Execution History",
  "/transactions": "Transaction History",
  "/profile": "Profile",
};

export function getPageBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === "/dashboard") {
    return [{ label: "Overview" }, { label: "Dashboard" }];
  }
  if (pathname === "/scheduled-payments/new") {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Scheduled Payments", href: "/scheduled-payments" },
      { label: "Schedule Transfer" },
    ];
  }
  if (pathname === "/recurring-payments/new") {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Recurring Payments", href: "/recurring-payments" },
      { label: "New Recurring Payment" },
    ];
  }
  const title = PAGE_TITLES[pathname];
  if (title) {
    return [{ label: "Dashboard", href: "/dashboard" }, { label: title }];
  }
  return [{ label: "LedgerFlux" }];
}
