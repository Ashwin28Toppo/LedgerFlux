import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  History,
  LayoutDashboard,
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
  { label: "Transactions", href: "/transactions", icon: History },
  { label: "Profile", href: "/profile", icon: User },
];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/wallets": "My Wallets",
  "/deposit": "Add Money",
  "/withdraw": "Withdraw",
  "/transfer": "Transfer",
  "/transactions": "Transactions",
  "/profile": "Profile & Settings",
};
