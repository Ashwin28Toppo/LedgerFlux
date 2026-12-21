"use client";

import {
  CheckCircle2,
  Landmark,
  Lock,
  Repeat,
  ShieldCheck,
} from "lucide-react";

const ROUTING_RAILS = [
  {
    id: "RAIL-01",
    route: "Treasury -> Operating Rail",
    tag: "Settled",
    dotClass: "bg-emerald-400",
  },
  {
    id: "RAIL-02",
    route: "Reserve -> Liquidity Rail",
    tag: "Verified",
    dotClass: "bg-teal-400",
  },
  {
    id: "RAIL-03",
    route: "Scheduled Batch Rail",
    tag: "Idempotent",
    dotClass: "bg-sky-400",
  },
];

export function AuthVisualPanel() {
  return (
    <div className="relative flex h-full min-h-0 w-full flex-col justify-between overflow-hidden bg-[#070d19] p-5 text-slate-100 select-none [@media(min-height:820px)]:p-8">
      {/* Atmospheric radial glows */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 right-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"
        aria-hidden="true"
      />

      {/* Subtle architectural grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
        aria-hidden="true"
      />

      {/* Top Brand & Illustrative Preview Label */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-400 shadow-sm">
            <Landmark className="h-4 w-4" />
          </div>
          <div>
            <span className="block text-sm font-semibold tracking-tight text-white xl:text-base">
              LedgerFlux
            </span>
            <span className="block text-[10px] font-medium text-slate-400 xl:text-[11px]">
              Event-Driven Treasury Engine
            </span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-[10px] font-medium text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-flow-pulse" />
          <span>Illustrative Preview — Not Live Account Data</span>
        </div>
      </div>

      {/* Centerpiece: Non-Numeric Decorative Financial Visualization */}
      <div className="relative z-10 my-auto min-h-0 py-2 [@media(min-height:820px)]:py-5">
        <div className="mb-3 max-w-md [@media(min-height:820px)]:mb-5">
          <h2 className="text-xl font-semibold tracking-tight text-white [@media(min-height:820px)]:text-[26px] [@media(min-height:820px)]:leading-tight">
            Precision treasury orchestration for modern multi-currency wallets.
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400 [@media(min-height:820px)]:mt-2 [@media(min-height:820px)]:text-sm">
            Execute idempotent transfers, automate scheduled payouts, and monitor
            real-time liquidity across every currency ledger.
          </p>
        </div>

        {/* Visualization Stage */}
        <div className="relative mx-auto max-w-xl rounded-2xl border border-slate-800/90 bg-slate-900/65 p-3.5 shadow-2xl backdrop-blur-md [@media(min-height:820px)]:p-5">
          {/* Top Row: Abstract Liquidity Curve */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-2.5 [@media(min-height:820px)]:pb-3">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Treasury Flow Architecture
              </span>
              <p className="mt-0.5 text-sm font-semibold tracking-tight text-white xl:text-base">
                Multi-Currency Settlement Mesh
              </p>
            </div>

            {/* Decorative Sparkline SVG */}
            <svg
              viewBox="0 0 140 40"
              className="h-9 w-32 shrink-0 xl:h-10 xl:w-36"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="authSparkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M2,33 L22,27 L42,30 L64,19 L86,22 L108,11 L138,5 L138,40 L2,40 Z"
                fill="url(#authSparkGrad)"
              />
              <path
                d="M2,33 L22,27 L42,30 L64,19 L86,22 L108,11 L138,5"
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="138" cy="5" r="3" fill="#34d399" />
            </svg>
          </div>

          {/* Middle: Abstract Transaction-Flow SVG Network */}
          <div className="relative my-2.5 rounded-xl border border-slate-800/70 bg-slate-950/60 px-3 py-2 [@media(min-height:820px)]:my-3.5 [@media(min-height:820px)]:px-4 [@media(min-height:820px)]:py-3">
            <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-slate-500">
              <span>Multi-Currency Routing</span>
              <span className="font-mono text-emerald-400/90">
                Active Currency Rails
              </span>
            </div>

            <svg
              viewBox="0 0 460 96"
              className="h-auto max-h-20 w-full [@media(min-height:820px)]:max-h-28"
              role="img"
              aria-label="Decorative multi-currency transaction flow visualization"
            >
              <defs>
                <linearGradient id="flowLine" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                  <stop offset="50%" stopColor="#34d399" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.5" />
                </linearGradient>
              </defs>

              {/* Connecting flow paths */}
              <path
                d="M 104 48 C 170 48, 185 18, 276 18"
                fill="none"
                stroke="url(#flowLine)"
                strokeWidth="1.75"
                strokeDasharray="6 6"
                className="animate-flow-dash"
              />
              <path
                d="M 104 48 L 276 48"
                fill="none"
                stroke="url(#flowLine)"
                strokeWidth="2"
                strokeDasharray="6 6"
                className="animate-flow-dash"
              />
              <path
                d="M 104 48 C 170 48, 185 78, 276 78"
                fill="none"
                stroke="url(#flowLine)"
                strokeWidth="1.75"
                strokeDasharray="6 6"
                className="animate-flow-dash"
              />

              {/* Source Hub Node */}
              <g transform="translate(12, 24)">
                <rect
                  width="92"
                  height="48"
                  rx="10"
                  fill="#0f172a"
                  stroke="#10b981"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                <circle
                  cx="18"
                  cy="24"
                  r="5"
                  fill="#10b981"
                  className="animate-flow-pulse"
                />
                <text
                  x="30"
                  y="21"
                  fill="#f8fafc"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  CORE
                </text>
                <text x="30" y="34" fill="#94a3b8" fontSize="9">
                  Ledger Hub
                </text>
              </g>

              {/* Destination Currency Nodes (non-numeric) */}
              {[
                { y: 4, code: "USD", label: "Primary Rail", accent: "#10b981" },
                { y: 34, code: "EUR", label: "SEPA Rail", accent: "#34d399" },
                { y: 64, code: "GBP", label: "FPS Rail", accent: "#38bdf8" },
              ].map((node) => (
                <g key={node.code} transform={`translate(276, ${node.y})`}>
                  <rect
                    width="172"
                    height="28"
                    rx="7"
                    fill="#0f172a"
                    stroke="#334155"
                    strokeWidth="1"
                  />
                  <circle cx="15" cy="14" r="3.5" fill={node.accent} />
                  <text
                    x="26"
                    y="17.5"
                    fill="#f8fafc"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {node.code}
                  </text>
                  <text
                    x="158"
                    y="17.5"
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="9.5"
                  >
                    {node.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Bottom: Decorative Settlement Rail Indicators */}
          <div className="space-y-1.5">
            {ROUTING_RAILS.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-950/45 px-3 py-1.5 text-xs transition-colors hover:border-slate-700"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate font-medium text-slate-200">
                    {row.route}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 pl-3">
                  <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                  <span className="text-[11px] font-medium text-emerald-400">
                    {row.tag}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Trust Strip */}
      <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-5 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400 [@media(min-height:820px)]:pt-4 [@media(min-height:820px)]:text-xs">
        <div className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          <span>HttpOnly Session Security</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Idempotent Transactions</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Repeat className="h-3.5 w-3.5 text-emerald-400" />
          <span>Automated Schedules</span>
        </div>
      </div>
    </div>
  );
}
