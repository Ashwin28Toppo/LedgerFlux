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

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Wallets", href: "/wallets", icon: Wallet },
  { label: "Add Money", href: "/deposit", icon: ArrowDownToLine },
  { label: "Withdraw", href: "/withdraw", icon: ArrowUpFromLine },
  { label: "Transfer", href: "/transfer", icon: ArrowLeftRight },
  { label: "Scheduled", href: "/scheduled-payments", icon: CalendarClock },
  { label: "Recurring", href: "/recurring-payments", icon: Repeat },
  { label: "Executions", href: "/execution-history", icon: ClipboardList },
  { label: "Transactions", href: "/transactions", icon: History },
  { label: "Profile", href: "/profile", icon: User },
];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/wallets": "My Wallets",
  "/deposit": "Add Money",
  "/withdraw": "Withdraw",
  "/transfer": "Transfer",
  "/scheduled-payments": "Scheduled Payments",
  "/scheduled-payments/new": "Create Scheduled Transfer",
  "/recurring-payments": "Recurring Payments",
  "/recurring-payments/new": "Create Recurring Payment",
  "/execution-history": "Execution History",
  "/transactions": "Transactions",
  "/profile": "Profile & Settings",
};
