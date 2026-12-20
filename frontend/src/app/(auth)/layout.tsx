import { Landmark } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sidebar text-white">
          <Landmark className="h-4 w-4 text-emerald" />
        </div>
        <span className="text-lg font-semibold tracking-tight text-primary">
          LedgerFlux
        </span>
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
