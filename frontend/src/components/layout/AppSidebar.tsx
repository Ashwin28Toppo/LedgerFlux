"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Landmark, LogOut } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/navigation";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  onLogout: () => void;
  loggingOut?: boolean;
  onNavigate?: () => void;
}

export function AppSidebar({ onLogout, loggingOut, onNavigate }: AppSidebarProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full w-60 flex-col bg-sidebar text-slate-200 select-none">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-800 px-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald text-white">
          <Landmark className="h-4 w-4" />
        </div>
        <span className="text-base font-semibold tracking-tight text-white">
          LedgerFlux
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-hover text-white"
                  : "text-slate-400 hover:bg-sidebar-hover/60 hover:text-slate-100"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-emerald" : "text-slate-400"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-400 transition-colors hover:bg-sidebar-hover hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );
}
