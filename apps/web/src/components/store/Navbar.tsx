"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeftRight,
  Camera,
  Heart,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/types";
import { computeCartTotals, useStore } from "@/store/useStore";

export function Navbar({ locale }: { locale: Locale }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const [accountOpen, setAccountOpen] = useState(false);

  const {
    currency,
    setCurrency,
    cartItems,
    couponCode,
    wishlistSlugs,
    compareSlugs,
    user,
    setCartOpen,
    setCompareOpen,
    setCommandOpen,
    setVisualSearchOpen,
    openAssistant,
    demoLogin,
    signOut,
  } = useStore();

  const { itemCount } = computeCartTotals(cartItems, couponCode);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setCommandOpen]);

  const switchLocale = (target: Locale) => {
    if (target === locale) return;
    const stripped = pathname.replace(/^\/(en|bn)(?=\/|$)/, "");
    const nextPath = `/${target}${stripped || ""}`;
    if (target === "bn") setCurrency("BDT");
    else setCurrency("USD");
    router.push(nextPath);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href={`/${locale}`} className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-extrabold text-white">
              K
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-ink">
              KovaDesk
            </span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium text-muted-foreground lg:flex">
            <Link href={`/${locale}/products`} className="transition hover:text-ink">
              {t("catalog")}
            </Link>
            <Link href={`/${locale}/builder`} className="transition hover:text-ink">
              {t("builder")}
            </Link>
            <Link href={`/${locale}/track`} className="transition hover:text-ink">
              {t("track")}
            </Link>
          </nav>
        </div>

        {/* Cmd+K Search Launcher */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hidden max-w-xs flex-1 items-center justify-between rounded-lg border border-border bg-white px-3 py-1.5 text-left text-xs text-muted-foreground transition hover:border-ink/30 md:flex"
          aria-label="Open Command Palette"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t("searchPlaceholder")}</span>
          </span>
          <kbd className="ml-2 rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink">
            ⌘K
          </kbd>
        </button>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Locale Toggle */}
          <div className="flex items-center rounded-md border border-border bg-white p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => switchLocale("en")}
              className={`rounded px-2 py-1 transition ${
                locale === "en" ? "bg-ink text-white" : "text-muted-foreground hover:text-ink"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => switchLocale("bn")}
              className={`rounded px-2 py-1 transition ${
                locale === "bn" ? "bg-ink text-white" : "text-muted-foreground hover:text-ink"
              }`}
            >
              বাং
            </button>
          </div>

          {/* Currency Toggle */}
          <button
            type="button"
            onClick={() => setCurrency(currency === "USD" ? "BDT" : "USD")}
            className="rounded-md border border-border bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:bg-secondary"
            title="Switch currency"
          >
            {currency === "USD" ? "$ USD" : "৳ BDT"}
          </button>

          {/* Visual Desk Search */}
          <button
            type="button"
            onClick={() => setVisualSearchOpen(true)}
            className="hidden items-center gap-1 rounded-md border border-border bg-white px-2 py-1.5 text-xs font-medium text-ink transition hover:bg-secondary sm:inline-flex"
            title={locale === "bn" ? "ডেস্কের ছবি দিয়ে খুঁজুন" : "Visual Desk Photo Search"}
            aria-label="Visual Desk Search"
          >
            <Camera className="h-3.5 w-3.5 text-accent" />
          </button>

          {/* AI Advisor */}
          <button
            type="button"
            onClick={() => openAssistant()}
            className="hidden items-center gap-1.5 rounded-md border border-accent/30 bg-accent/5 px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/10 sm:inline-flex"
            aria-label="Open AI Setup Advisor"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">AI</span>
          </button>

          {/* Compare Tray */}
          {compareSlugs.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="relative inline-flex items-center gap-1 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink transition hover:bg-secondary"
              aria-label={t("compare")}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-white">
                {compareSlugs.length}
              </span>
            </button>
          )}

          {/* Wishlist Link */}
          <Link
            href={`/${locale}/account?tab=wishlist`}
            className="relative hidden rounded-md border border-border bg-white p-1.5 text-ink transition hover:bg-secondary sm:inline-flex"
            aria-label="Wishlist"
          >
            <Heart className="h-4 w-4" />
            {wishlistSlugs.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
                {wishlistSlugs.length}
              </span>
            )}
          </Link>

          {/* Account / Demo Login Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink transition hover:bg-secondary"
              aria-label={t("account")}
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden max-w-[80px] truncate sm:inline">
                {user ? user.name.split(" ")[0] : t("account")}
              </span>
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl border border-border bg-white p-2 shadow-lg">
                {user ? (
                  <>
                    <div className="border-b border-border px-2.5 py-2">
                      <p className="text-xs font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                      {user.isDemo && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                          <ShieldCheck className="h-3 w-3" />
                          Demo {user.role}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/${locale}/account`}
                      onClick={() => setAccountOpen(false)}
                      className="mt-1 block rounded-lg px-2.5 py-2 text-xs font-medium text-ink hover:bg-secondary"
                    >
                      {t("account")}
                    </Link>
                    {user.role === "ADMIN" && (
                      <Link
                        href={`/${locale}/admin`}
                        onClick={() => setAccountOpen(false)}
                        className="block rounded-lg px-2.5 py-2 text-xs font-semibold text-accent hover:bg-indigo-50"
                      >
                        Admin Portal & AI Ops
                      </Link>
                    )}
                    <Link
                      href={`/${locale}/track`}
                      onClick={() => setAccountOpen(false)}
                      className="block rounded-lg px-2.5 py-2 text-xs font-medium text-ink hover:bg-secondary"
                    >
                      {t("track")}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        signOut();
                        setAccountOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t("signOut")}
                    </button>
                  </>
                ) : (
                  <div className="space-y-1 p-1">
                    <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      1-Click Demo Access
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void demoLogin("CUSTOMER");
                        setAccountOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-white transition hover:bg-ink/90"
                    >
                      <span>{t("demoCustomer")}</span>
                      <span className="text-[10px] opacity-80">Arif</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void demoLogin("ADMIN");
                        setAccountOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-semibold text-ink transition hover:bg-secondary"
                    >
                      <span>{t("demoAdmin")}</span>
                      <span className="text-[10px] text-accent">Sandbox</span>
                    </button>
                    <Link
                      href={`/${locale}/account`}
                      onClick={() => setAccountOpen(false)}
                      className="block rounded-lg px-2 py-1.5 text-center text-[11px] text-muted-foreground hover:text-ink"
                    >
                      {t("account")} →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cart Button */}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-ink/90"
            aria-label={t("cart")}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("cart")}</span>
            <span className="rounded-full bg-white/20 px-1.5 text-[10px] font-bold">
              {itemCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
