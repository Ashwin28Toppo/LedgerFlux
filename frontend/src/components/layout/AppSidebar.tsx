"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Landmark,
  LogOut,
} from "lucide-react";
import { NAV_SECTIONS } from "@/components/layout/navigation";
import type { UserProfileResponse } from "@/lib/types/api";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  user: UserProfileResponse | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
  onNavigate?: () => void;
}

export function AppSidebar({
  user,
  collapsed = false,
  onToggleCollapse,
  onLogout,
  loggingOut,
  onNavigate,
}: AppSidebarProps) {
  const pathname = usePathname();

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("")
    : "LF";

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r border-slate-800/80 bg-sidebar text-slate-200 select-none transition-[width] duration-200",
        collapsed ? "w-[68px]" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-14 items-center border-b border-slate-800/80",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 overflow-hidden"
          title="LedgerFlux Dashboard"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald text-white shadow-xs">
            <Landmark className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white">
                LedgerFlux
              </span>
              <span className="block truncate text-[10px] font-medium text-slate-400">
                Digital Treasury
              </span>
            </div>
          )}
        </Link>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-sidebar-hover hover:text-white lg:inline-flex cursor-pointer"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        aria-label="Main navigation"
      >
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {!collapsed ? (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {section.title}
              </p>
            ) : (
              <div className="mx-2 my-1.5 border-t border-slate-800/80" />
            )}

            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center rounded-md text-[13px] font-medium transition-all duration-150",
                      collapsed
                        ? "justify-center px-2 py-2.5"
                        : "gap-3 px-2.5 py-2",
                      active
                        ? "bg-sidebar-active text-white shadow-2xs"
                        : "text-slate-400 hover:bg-sidebar-hover/75 hover:text-slate-100"
                    )}
                  >
                    {active && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-emerald"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active
                          ? "text-emerald"
                          : "text-slate-400 group-hover:text-slate-200"
                      )}
                    />
                    {!collapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Expand button when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="hidden border-t border-slate-800/80 px-2.5 py-2 lg:flex lg:justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-sidebar-hover hover:text-white cursor-pointer"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* User Footer & Logout */}
      <div className="border-t border-slate-800/80 p-2.5 space-y-1.5">
        {!collapsed && user && (
          <Link
            href="/profile"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-sidebar-hover/60"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald/20 text-[11px] font-semibold text-emerald">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-100">
                {user.fullName}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {user.email}
              </p>
            </div>
          </Link>
        )}

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex w-full items-center rounded-md text-[13px] font-medium text-slate-400 transition-colors hover:bg-sidebar-hover hover:text-white disabled:opacity-50 cursor-pointer",
            collapsed ? "justify-center px-2 py-2" : "gap-3 px-2.5 py-2"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>{loggingOut ? "Signing out..." : "Logout"}</span>}
        </button>
      </div>
    </div>
  );
}
