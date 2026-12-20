"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Moon, Sun, User as UserIcon } from "lucide-react";
import { PAGE_TITLES } from "@/components/layout/navigation";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserProfileResponse } from "@/lib/types/api";

interface TopBarProps {
  user: UserProfileResponse | null;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export function TopBar({ user, onOpenMobileMenu, onLogout }: TopBarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const title = PAGE_TITLES[pathname] ?? "LedgerFlux";

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("")
    : "LF";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h1 className="text-base font-semibold tracking-tight text-primary">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? (
            <Moon className="h-4 w-4 text-secondary" />
          ) : (
            <Sun className="h-4 w-4 text-secondary" />
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:bg-subtle cursor-pointer"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-soft text-[11px] font-semibold text-emerald">
                {initials}
              </span>
              <span className="hidden text-xs font-medium text-primary sm:inline">
                {user?.fullName ?? "Account"}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {user && (
              <div className="px-2.5 py-1.5">
                <p className="text-xs font-medium text-primary truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-secondary truncate">
                  {user.email}
                </p>
              </div>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <UserIcon className="h-4 w-4 text-secondary" />
                <span>Profile & Settings</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} className="text-[#dc2626]">
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
