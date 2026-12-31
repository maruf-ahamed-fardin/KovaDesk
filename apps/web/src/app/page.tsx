import { ArrowRight, CheckCircle2, Globe2, ShieldCheck, Sparkles, SlidersHorizontal } from "lucide-react";

const collections = [
  {
    name: "Ergonomic Desks & Arms",
    count: "6 curated pieces",
    detail: "Solid walnut tops, steel dual-motor frames, and low-profile clamp arms engineered for 15–55 mm edges.",
  },
  {
    name: "Precision Task Lighting",
    count: "6 curated pieces",
    detail: "Asymmetric monitor light bars and warm studio lamps tuned from 2700K to 6500K with CRI 95+ accuracy.",
  },
  {
    name: "Mechanical Input Gear",
    count: "6 curated pieces",
    detail: "Acoustic-damped keyboards, machined aluminum rotary pads, and low-latency wireless tools for quiet focus.",
  },
  {
    name: "Power, Docks & Cable Flow",
    count: "6 curated pieces",
    detail: "Single-cable Thunderbolt & USB-C PD docks paired with GaN chargers and magnetic under-desk routing.",
  },
];

const featuredSpecs = [
  { label: "Clamp Tolerance", value: "15 – 55 mm" },
  { label: "PD Wattage Budget", value: "Up to 140W" },
  { label: "Color Accuracy", value: "CRI 95+ Tunable" },
  { label: "Finish System", value: "Matte Obsidian / Walnut" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <a href="#" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-extrabold text-white">
              K
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-ink">
              KovaDesk
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#collections" className="transition hover:text-ink">
              Catalog
            </a>
            <a href="#compatibility" className="transition hover:text-ink">
              Desk Builder
            </a>
            <a href="#concierge" className="transition hover:text-ink">
              Setup Advisor
            </a>
          </nav>

          <div className="flex items-center gap-2.5 text-xs font-medium">
            <span className="rounded-md border border-border bg-white px-2.5 py-1.5 text-ink">
              EN · USD
            </span>
            <a
              href="#collections"
              className="rounded-md bg-ink px-3.5 py-1.5 text-white transition hover:bg-ink/90"
            >
              Explore Gear
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-16 sm:pt-24">
        <div className="grid items-end gap-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="mb-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              24 Curated Studio Essentials
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-ink sm:text-6xl">
              Minimalist desk hardware built to work together.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Ergonomic surfaces, glare-free lighting, and quiet mechanical gear — every piece
              verified for clamp clearance, USB-C wattage headroom, and finish harmony before it
              reaches your cart.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#collections"
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-ink/90"
              >
                Shop Collection
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#compatibility"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-secondary"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Check Desk Compatibility
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-white p-6 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verified Spec Standard
              </span>
              <ShieldCheck className="h-4 w-4 text-success" />
            </div>
            <dl className="mt-4 space-y-3.5 text-sm">
              {featuredSpecs.map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd className="font-semibold text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* AI Concierge Strip */}
      <section id="concierge" className="mx-auto max-w-6xl px-6 pb-16">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-accent/20 bg-white p-7 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              KovaDesk AI Setup Advisor
            </div>
            <h2 className="font-display text-xl font-bold text-ink">
              Describe your desk, budget, or late-night workflow.
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Get grounded SKU recommendations in English or Bengali, verify monitor arm clamps and
              power draw, and unlock an automatic 10% compatible bundle discount.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-border bg-canvas px-4 py-2.5 text-xs font-medium text-muted-foreground">
            <span>&ldquo;Quiet keyboard + warm lamp under ৳15,000&rdquo;</span>
          </div>
        </div>
      </section>

      {/* Collections Grid */}
      <section id="collections" className="mx-auto max-w-6xl px-6 pb-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Curated Categories
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Focused single-brand lineup engineered for longevity, acoustics, and clean cabling.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {collections.map((item) => (
            <article
              key={item.name}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-white p-6 transition hover:border-ink/30"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-success">{item.count}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-ink">{item.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Compatibility & Trust */}
      <section id="compatibility" className="border-t border-border bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-16 md:grid-cols-3">
          <div>
            <CheckCircle2 className="h-5 w-5 text-success" />
            <h3 className="mt-3 font-display text-base font-bold text-ink">
              Guaranteed Fit & Power
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Every cart is checked against physical desk thickness, clamp specs, and USB-C PD
              wattage limits before checkout.
            </p>
          </div>
          <div>
            <Globe2 className="h-5 w-5 text-accent" />
            <h3 className="mt-3 font-display text-base font-bold text-ink">
              Bilingual Global + Local
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Full English and Bengali storefronts with seamless USD (Stripe) and BDT (SSLCommerz /
              bKash) checkout and instant PDF invoices.
            </p>
          </div>
          <div>
            <ShieldCheck className="h-5 w-5 text-ink" />
            <h3 className="mt-3 font-display text-base font-bold text-ink">
              Grounded Review Intelligence
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Every AI-summarized pro and note links directly to verified customer reviews for
              complete transparency.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 KovaDesk. All rights reserved.</p>
          <p>English / বাংলা · USD / BDT · 2-Year Studio Hardware Warranty</p>
        </div>
      </footer>
    </div>
  );
}
