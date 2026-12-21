"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { TopBar } from "@/components/layout/TopBar";
import { authApi, userApi } from "@/lib/api-client";
import type { UserProfileResponse } from "@/lib/types/api";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "ledgerflux.sidebar.collapsed";

interface UserContextValue {
  user: UserProfileResponse | null;
  loadingUser: boolean;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  loadingUser: true,
  refreshUser: async () => {},
});

export function useCurrentUser() {
  return useContext(UserContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await userApi.getProfile();
      setUser(profile);
    } catch {
      // 401 is handled by api-client redirect; keep graceful fallback
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let rafId: number | null = null;
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        rafId = window.requestAnimationFrame(() => {
          if (active) setCollapsed(true);
        });
      }
    } catch {
      // ignore storage errors
    }

    userApi
      .getProfile()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingUser(false);
      });
    return () => {
      active = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authApi.logout();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <UserContext.Provider value={{ user, loadingUser, refreshUser }}>
      <div className="flex min-h-screen bg-canvas text-primary">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex">
          <AppSidebar
            user={user}
            collapsed={collapsed}
            onToggleCollapse={handleToggleCollapse}
            onLogout={handleLogout}
            loggingOut={loggingOut}
          />
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 flex h-full max-w-[85vw]">
              <AppSidebar
                user={user}
                onLogout={handleLogout}
                loggingOut={loggingOut}
                onNavigate={() => setMobileMenuOpen(false)}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="ml-2 mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-primary shadow-sm transition-colors hover:bg-subtle cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div
          className={cn(
            "flex flex-1 flex-col min-w-0 transition-[padding] duration-200",
            collapsed ? "lg:pl-[68px]" : "lg:pl-64"
          )}
        >
          <TopBar
            user={user}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onLogout={handleLogout}
          />
          <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
        </div>
      </div>
    </UserContext.Provider>
  );
}
