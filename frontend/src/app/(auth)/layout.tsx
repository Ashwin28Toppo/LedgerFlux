import { Landmark, ShieldCheck } from "lucide-react";
import { AuthThemeToggle } from "@/components/auth/AuthThemeToggle";
import { AuthVisualPanel } from "@/components/auth/AuthVisualPanel";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas text-primary lg:grid lg:h-[100dvh] lg:min-h-0 lg:grid-cols-12">
      {/* Left Split-Screen Financial Visualization (Desktop) */}
      <aside className="hidden lg:col-span-7 lg:flex lg:h-full lg:min-h-0">
        <AuthVisualPanel />
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="relative flex w-full min-w-0 min-h-0 flex-1 flex-col justify-between px-4 py-3 sm:px-8 sm:py-4 lg:col-span-5 lg:h-full lg:overflow-y-auto lg:px-8 lg:py-4 xl:px-10">
        {/* Top Bar: Mobile Brand + Theme Toggle */}
        <div className="flex shrink-0 items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar text-white shadow-xs">
              <Landmark className="h-4 w-4 text-emerald" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-primary">
                LedgerFlux
              </span>
              <span className="block text-[10px] font-medium text-secondary">
                Digital Treasury
              </span>
            </div>
          </div>

          <AuthThemeToggle />
        </div>

        {/* Centered Form Card */}
        <div className="mx-auto my-auto w-full max-w-[400px] py-2">
          {children}
        </div>

        {/* Security Footer */}
        <div className="flex shrink-0 items-center justify-center gap-1.5 pt-1 text-[11px] text-secondary">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald shrink-0" />
          <span>Protected by HttpOnly session authentication</span>
        </div>
      </main>
    </div>
  );
}
