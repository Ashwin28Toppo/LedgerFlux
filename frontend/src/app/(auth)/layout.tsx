import { Landmark, ShieldCheck } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar text-white shadow-xs">
            <Landmark className="h-4 w-4 text-emerald" />
          </div>
          <div className="text-left">
            <span className="block text-lg font-semibold tracking-tight text-primary">
              LedgerFlux
            </span>
            <span className="block text-[11px] font-medium text-secondary">
              Digital Wallet & Treasury
            </span>
          </div>
        </div>
      </div>

      <div className="w-full max-w-sm">{children}</div>

      <div className="mt-6 flex items-center gap-1.5 text-[11px] text-secondary">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald" />
        <span>Protected by HttpOnly session authentication</span>
      </div>
    </div>
  );
}
