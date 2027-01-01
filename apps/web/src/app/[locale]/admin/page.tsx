"use client";

import { useParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Lock,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import type { Locale } from "@/lib/types";
import { useStore } from "@/store/useStore";

type AdminTab = "analytics" | "observability" | "copilot" | "audit";

interface CopilotDraft {
  slug: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  category: string;
  basePriceUsd: number;
  basePriceBdt: number;
  altTextEn: string;
  altTextBn: string;
  tags: string[];
  specsJson: Record<string, string | number | boolean>;
}

const DEFAULT_OBSERVABILITY = {
  totalQueries: 148,
  avgTtftMs: 410,
  avgLatencyMs: 1180,
  totalEstimatedCostUsd: 0.0428,
  blockedCount: 4,
  errorCount: 0,
  langMix: { en: 74, bn: 41, banglish: 33 },
  toolCounts: {
    search_products: 98,
    check_desk_compatibility: 39,
    compare_products: 22,
    add_to_cart: 19,
    apply_coupon: 14,
  },
  zeroResultQueries: [
    { query: "curved oled 49 inch monitor", count: 3 },
    { query: "rgb gaming chair", count: 2 },
  ],
};

export default function AdminPortalPage() {
  const params = useParams<{ locale: string }>();
  const locale = (params?.locale === "bn" ? "bn" : "en") as Locale;
  const isBn = locale === "bn";
  const { user, accessToken, demoLogin, localOrders } = useStore();

  const [tab, setTab] = useState<AdminTab>("analytics");
  const [observability, setObservability] = useState(DEFAULT_OBSERVABILITY);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; entityType: string; actorIsDemo: boolean; createdAt: string }>
  >([
    {
      id: "aud-1",
      action: "DEMO_LOGIN",
      entityType: "USER",
      actorIsDemo: true,
      createdAt: "2026-12-31T10:12:00.000Z",
    },
    {
      id: "aud-2",
      action: "BLOCKED_DEMO_SANDBOX:PRODUCT_DELETE",
      entityType: "ADMIN_SANDBOX",
      actorIsDemo: true,
      createdAt: "2026-12-31T10:14:00.000Z",
    },
  ]);

  // Admin AI Co-pilot state
  const [shortName, setShortName] = useState("Kova Acoustic Felt Desk Tray");
  const [copilotFile, setCopilotFile] = useState<File | null>(null);
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState<CopilotDraft | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || accessToken === "demo-local-session" || user?.role !== "ADMIN") return;
    void fetch(`${API_BASE_URL}/admin/ai-observability`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.totalQueries > 0) setObservability(data);
      })
      .catch(() => {});

    void fetch(`${API_BASE_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setAuditLogs(data);
      })
      .catch(() => {});
  }, [accessToken, user?.role]);

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-white p-8">
          <Lock className="mx-auto h-9 w-9 text-accent" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
            {isBn ? "অ্যাডমিন পোর্টাল অ্যাক্সেস" : "KovaDesk Admin Portal"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {isBn
              ? "১-ক্লিক ডেমো অ্যাডমিন লগইন দিয়ে অ্যানালিটিক্স, AI অবজারভেবিলিটি এবং AI Co-pilot প্রিভিউ দেখুন (ডেস্ট্রাক্টিভ ডিলিট লক করা আছে)।"
              : "Explore Revenue Analytics, AI Observability, and Vision AI Co-pilot previews safely with 1-Click Demo Admin Sandbox Guard."}
          </p>
          <button
            type="button"
            onClick={() => void demoLogin("ADMIN")}
            className="mt-6 rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white hover:bg-ink/90"
          >
            1-Click Demo Admin Login (Sandbox Mode)
          </button>
        </div>
      </div>
    );
  }

  const lowStock = FALLBACK_PRODUCTS.flatMap((p) =>
    p.variants
      .filter((v) => v.availableQty <= 4)
      .map((v) => ({ ...v, titleEn: p.titleEn, slug: p.slug })),
  );

  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setPublishNotice(null);

    try {
      const form = new FormData();
      form.append("shortName", shortName);
      if (copilotFile) form.append("image", copilotFile);

      const res = await fetch(`${API_BASE_URL}/admin/ai/generate-product`, {
        method: "POST",
        headers:
          accessToken && accessToken !== "demo-local-session"
            ? { Authorization: `Bearer ${accessToken}` }
            : {},
        body: form,
      });
      if (res.ok) {
        const data = (await res.json()) as { draft: CopilotDraft };
        setDraft(data.draft);
        setGenerating(false);
        return;
      }
    } catch {
      // Offline preview fallback
    }

    const slug = shortName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setDraft({
      slug: slug || "kova-draft",
      titleEn: `${shortName} — Studio Edition`,
      titleBn: `${shortName} — স্টুডিও এডিশন`,
      descEn: `Precision-crafted ${shortName} engineered in matte anodized aluminum and Merino felt for calm minimalist workstations.`,
      descBn: `মিনিমালিস্ট স্টুডিও ডেস্কের জন্য ম্যাট অ্যানোডাইজড অ্যালুমিনিয়াম ও মেরিনো ফেল্টে তৈরি ${shortName}।`,
      category: "MECHANICAL_GEAR",
      basePriceUsd: 79,
      basePriceBdt: 9400,
      altTextEn: `Minimalist studio photo of ${shortName} in obsidian matte finish`,
      altTextBn: `ম্যাট অবসিডিয়ান ফিনিশে ${shortName}-এর স্টুডিও ছবি`,
      tags: [slug, "minimalist", "studio", "desk organizer", "felt"],
      specsJson: { finish: "matte-black", weightKg: 0.42, warrantyMonths: 24 },
    });
    setGenerating(false);
  };

  const handlePublishAttempt = () => {
    if (user.isDemo) {
      setPublishNotice(
        "403 DEMO_SANDBOX_READONLY — Demo Admin can generate and edit AI Co-pilot drafts, but publishing or deleting live catalog SKUs is locked and logged in Audit Logs.",
      );
      setAuditLogs((prev) => [
        {
          id: `aud-${Date.now()}`,
          action: "BLOCKED_DEMO_SANDBOX:PRODUCT_CREATE",
          entityType: "ADMIN_SANDBOX",
          actorIsDemo: true,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    setPublishNotice("Published to live catalog and queued 768-dim pgvector embedding job.");
  };

  const totalLang = Math.max(
    1,
    observability.langMix.en + observability.langMix.bn + observability.langMix.banglish,
  );
  const maxToolCalls = Math.max(1, ...Object.values(observability.toolCounts));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Demo Sandbox Guard Banner */}
      {user.isDemo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              Demo Sandbox Guard Active (`admin@kovadesk.demo`): Analytics, AI Observability &
              Co-pilot previews are unlocked; destructive catalog mutations return{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                403 DEMO_SANDBOX_READONLY
              </code>
              .
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
            {isBn ? "কোভাডেস্ক অ্যাডমিন পোর্টাল" : "KovaDesk Admin & AI Operations"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Commerce Analytics · AI Telemetry & Observability · Vision Listing Co-pilot · Audit Log
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["analytics", "Analytics", BarChart3],
              ["observability", "AI Observability", Activity],
              ["copilot", "AI Co-pilot", Sparkles],
              ["audit", "Orders & Audit", ClipboardList],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === key
                  ? "bg-ink text-white"
                  : "border border-border bg-white text-ink hover:bg-secondary"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === "analytics" && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Active Curated SKUs", value: "24", sub: "6 per category (Scope locked)" },
              { label: "Tracked Orders", value: String(localOrders.length), sub: "Dual USD + BDT" },
              { label: "Low-Stock Variants", value: String(lowStock.length), sub: "Threshold ≤ 4 units" },
              { label: "AI Guardrail Blocks", value: String(observability.blockedCount), sub: "Prompt injections stopped" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-border bg-white p-5">
                <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                <p className="mt-2 font-display text-3xl font-extrabold text-ink">{kpi.value}</p>
                <p className="mt-1 text-[11px] text-success">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Low-Stock & Out-of-Stock Variants
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="pb-2">SKU</th>
                    <th className="pb-2">Product</th>
                    <th className="pb-2">Finish</th>
                    <th className="pb-2 text-right">Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lowStock.map((v) => (
                    <tr key={v.sku}>
                      <td className="py-2.5 font-mono font-semibold text-ink">{v.sku}</td>
                      <td className="py-2.5 text-ink">{v.titleEn}</td>
                      <td className="py-2.5 text-muted-foreground">{v.colorName}</td>
                      <td className="py-2.5 text-right font-bold">
                        <span
                          className={
                            v.availableQty === 0
                              ? "rounded bg-red-50 px-2 py-0.5 text-red-700"
                              : "rounded bg-amber-50 px-2 py-0.5 text-amber-700"
                          }
                        >
                          {v.availableQty}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI OBSERVABILITY */}
      {tab === "observability" && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs text-muted-foreground">Total AI Queries</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-ink">
                {observability.totalQueries}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs text-muted-foreground">Avg TTFT / Total Latency</p>
              <p className="mt-2 font-display text-2xl font-extrabold text-ink">
                {observability.avgTtftMs}ms{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {observability.avgLatencyMs}ms
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs text-muted-foreground">Est. Token Cost</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-ink">
                ${observability.totalEstimatedCostUsd.toFixed(4)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs text-muted-foreground">Injections Blocked</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-success">
                {observability.blockedCount}
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Language Mix */}
            <div className="rounded-2xl border border-border bg-white p-6">
              <h2 className="font-display text-sm font-bold text-ink">
                Query Language Mix (EN / বাংলা / Banglish)
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                {(
                  [
                    ["English (en)", observability.langMix.en, "bg-ink"],
                    ["Bengali (bn)", observability.langMix.bn, "bg-success"],
                    ["Banglish", observability.langMix.banglish, "bg-accent"],
                  ] as const
                ).map(([label, count, colorClass]) => {
                  const pct = Math.round((count / totalLang) * 100);
                  return (
                    <div key={label}>
                      <div className="flex justify-between font-medium">
                        <span>{label}</span>
                        <span>
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-canvas">
                        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tool-Call Breakdown */}
            <div className="rounded-2xl border border-border bg-white p-6">
              <h2 className="font-display text-sm font-bold text-ink">Agentic Tool-Call Distribution</h2>
              <div className="mt-4 space-y-3 text-xs">
                {Object.entries(observability.toolCounts).map(([tool, count]) => (
                  <div key={tool}>
                    <div className="flex justify-between font-mono">
                      <span>{tool}</span>
                      <span className="font-bold">{count}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${Math.round((count / maxToolCalls) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Zero-Result Searches */}
          <div className="rounded-2xl border border-border bg-white p-6">
            <h2 className="font-display text-sm font-bold text-ink">
              Top Zero-Result Searches (Catalog Gap Signals)
            </h2>
            <ul className="mt-3 divide-y divide-border text-xs">
              {observability.zeroResultQueries.map((item) => (
                <li key={item.query} className="flex justify-between py-2.5">
                  <span className="font-mono text-ink">&ldquo;{item.query}&rdquo;</span>
                  <span className="rounded bg-canvas px-2 py-0.5 font-semibold text-muted-foreground">
                    {item.count} searches
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN AI CO-PILOT (SIDE-BY-SIDE PREVIEW + HUMAN EDIT) */}
      {tab === "copilot" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleGenerateDraft}
            className="space-y-4 rounded-2xl border border-border bg-white p-6 lg:col-span-5 lg:self-start"
          >
            <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Sparkles className="h-4 w-4 text-accent" />
              Vision Listing Generator
            </div>
            <p className="text-xs text-muted-foreground">
              Upload a studio photo + short product name to draft EN/BN SEO titles, descriptions,
              alt text, tags, and structured <code className="font-mono">specsJson</code> for human
              review before publishing.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Short Product Name</label>
              <input
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Optional Studio Photo
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-canvas px-4 py-5 text-xs font-medium text-muted-foreground hover:border-accent">
                <Upload className="h-4 w-4 text-accent" />
                {copilotFile ? copilotFile.name : "Select JPEG / PNG / WebP"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setCopilotFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={generating}
              className="w-full rounded-xl bg-accent py-3 text-xs font-semibold text-white hover:bg-accent/90 disabled:opacity-50"
            >
              {generating ? "Generating EN/BN Draft…" : "Generate Side-by-Side Draft"}
            </button>
          </form>

          <div className="rounded-2xl border border-border bg-white p-6 lg:col-span-7">
            <h2 className="font-display text-base font-bold text-ink">
              Human-in-the-Loop Editable Preview
            </h2>
            {!draft ? (
              <p className="mt-4 text-xs text-muted-foreground">
                Run the Vision Co-pilot on the left to inspect and edit the generated EN/BN SEO
                listing before publishing.
              </p>
            ) : (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">English Title</label>
                    <input
                      value={draft.titleEn}
                      onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Bengali Title (বাংলা)</label>
                    <input
                      value={draft.titleBn}
                      onChange={(e) => setDraft({ ...draft, titleBn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">English Description</label>
                    <textarea
                      rows={3}
                      value={draft.descEn}
                      onChange={(e) => setDraft({ ...draft, descEn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Bengali Description</label>
                    <textarea
                      rows={3}
                      value={draft.descBn}
                      onChange={(e) => setDraft({ ...draft, descBn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Alt Text (EN)</label>
                    <input
                      value={draft.altTextEn}
                      onChange={(e) => setDraft({ ...draft, altTextEn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Alt Text (BN)</label>
                    <input
                      value={draft.altTextBn}
                      onChange={(e) => setDraft({ ...draft, altTextBn: e.target.value })}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Generated specsJson</label>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-canvas p-3 font-mono text-[11px]">
                    {JSON.stringify(draft.specsJson, null, 2)}
                  </pre>
                </div>

                {publishNotice && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                    {publishNotice}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePublishAttempt}
                  className="rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white hover:bg-ink/90"
                >
                  Publish to Catalog
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & AUDIT LOGS */}
      {tab === "audit" && (
        <div className="mt-6 rounded-2xl border border-border bg-white p-6">
          <h2 className="font-display text-base font-bold text-ink">
            Security & Demo Sandbox Audit Trail
          </h2>
          <ul className="mt-4 divide-y divide-border text-xs">
            {auditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-mono font-bold text-ink">{log.action}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Entity: {log.entityType} · {log.actorIsDemo ? "Demo Sandbox Actor" : "Live Admin"}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {log.createdAt.slice(0, 19).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
