import assert from "node:assert/strict";
import test from "node:test";
import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import { DemoSandboxGuard } from "../src/common/guards/auth.guards";
import { AuditService } from "../src/modules/audit/audit.module";
import { CompatibilityService } from "../src/modules/compatibility/compatibility.service";

test("CompatibilityService catches clamp thickness incompatibility", () => {
  const svc = new CompatibilityService();
  const report = svc.evaluate([
    {
      variantId: "v1",
      sku: "DESK-THICK",
      colorName: "Walnut",
      finish: "matte",
      productId: "p1",
      slug: "thick-desk",
      titleEn: "Thick Slab Desk",
      titleBn: "মোটা ডেস্ক",
      category: "DESKS_AND_ARMS",
      specsJson: { deskThicknessMm: 60 },
    },
    {
      variantId: "v2",
      sku: "KVD-ARM1-OBS",
      colorName: "Obsidian",
      finish: "anodized",
      productId: "p2",
      slug: "axis-pro-monitor-arm-single",
      titleEn: "Axis Pro Arm",
      titleBn: "অ্যাক্সিস আর্ম",
      category: "DESKS_AND_ARMS",
      specsJson: { clampMinMm: 15, clampMaxMm: 50 },
    },
  ]);

  assert.equal(report.overallStatus, "fail");
  assert.equal(report.bundleEligible, false);
  assert.ok(report.checks.some((c) => c.code === "CLAMP_FIT" && c.status === "fail"));
});

test("CompatibilityService catches 65W charger under-powering 96W Thunderbolt dock", () => {
  const svc = new CompatibilityService();
  const report = svc.evaluate([
    {
      variantId: "v1",
      sku: "KVD-DCK-TB4-SLT",
      colorName: "Slate",
      finish: "anodized",
      productId: "p1",
      slug: "core-tb4-dock-11in1",
      titleEn: "Core TB4 Dock",
      titleBn: "কোর ডক",
      category: "DOCKS_AND_POWER",
      specsJson: { usbCWattage: 96, requiredInputWattage: 96 },
    },
    {
      variantId: "v2",
      sku: "KVD-CHG-65-OBS",
      colorName: "Obsidian",
      finish: "matte",
      productId: "p2",
      slug: "volt-65w-compact-adapter",
      titleEn: "Volt 65W Adapter",
      titleBn: "ভোল্ট ৬৫W",
      category: "DOCKS_AND_POWER",
      specsJson: { usbCWattage: 65, ports: 2 },
    },
  ]);

  assert.equal(report.overallStatus, "fail");
  assert.ok(report.checks.some((c) => c.code === "USB_C_WATTAGE" && c.status === "fail"));
  assert.ok(
    report.suggestedUpgrades.some((u) => u.recommendedSlug === "volt-140w-gan-charger"),
  );
});

test("CompatibilityService unlocks 10% bundle discount for compatible multi-category setup", () => {
  const svc = new CompatibilityService();
  const report = svc.evaluate([
    {
      variantId: "v1",
      sku: "KVD-DSK140-WAL",
      colorName: "Walnut",
      finish: "matte",
      productId: "p1",
      slug: "kova-walnut-standing-desk-140",
      titleEn: "Kova Desk 140",
      titleBn: "কোভা ডেস্ক",
      category: "DESKS_AND_ARMS",
      specsJson: { deskThicknessMm: 30, finish: "walnut-obsidian" },
    },
    {
      variantId: "v2",
      sku: "KVD-ARM1-OBS",
      colorName: "Obsidian",
      finish: "anodized",
      productId: "p2",
      slug: "axis-pro-monitor-arm-single",
      titleEn: "Axis Pro Arm",
      titleBn: "অ্যাক্সিস আর্ম",
      category: "DESKS_AND_ARMS",
      specsJson: { clampMinMm: 15, clampMaxMm: 50, finish: "matte-black" },
    },
    {
      variantId: "v3",
      sku: "KVD-LBAR-OBS",
      colorName: "Obsidian",
      finish: "anodized",
      productId: "p3",
      slug: "halo-asym-monitor-light-bar",
      titleEn: "Halo Light Bar",
      titleBn: "হ্যালো লাইট বার",
      category: "TASK_LIGHTING",
      specsJson: { usbCWattage: 5, finish: "matte-black" },
    },
  ]);

  assert.equal(report.overallStatus, "pass");
  assert.equal(report.bundleEligible, true);
  assert.equal(report.bundleDiscountPct, 10);
});

test("DemoSandboxGuard blocks isDemo ADMIN with 403 DEMO_SANDBOX_READONLY and logs audit", async () => {
  const logged: Array<Record<string, unknown>> = [];
  const fakeAudit = {
    log: async (entry: Record<string, unknown>) => {
      logged.push(entry);
    },
  } as unknown as AuditService;

  const fakeConfig = {
    get: () => true,
  } as unknown as ConfigService<never, true>;

  const reflector = new Reflector();
  const guard = new DemoSandboxGuard(reflector, fakeConfig, fakeAudit);

  const makeCtx = (user: Record<string, unknown>): ExecutionContext =>
    ({
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => ({
          method: "DELETE",
          path: "/admin/products/123",
          originalUrl: "/admin/products/123",
          params: { id: "123" },
          user,
        }),
      }),
    }) as unknown as ExecutionContext;

  await assert.rejects(
    () =>
      guard.canActivate(
        makeCtx({ id: "u-demo", role: Role.ADMIN, isDemo: true, email: "admin@kovadesk.demo" }),
      ),
    (err: unknown) => {
      assert.ok(err instanceof ForbiddenException);
      const resp = err.getResponse() as { code?: string };
      assert.equal(resp.code, "DEMO_SANDBOX_READONLY");
      return true;
    },
  );
  assert.equal(logged.length, 1);

  // Real non-demo admin should pass cleanly
  const allowed = await guard.canActivate(
    makeCtx({ id: "u-real", role: Role.ADMIN, isDemo: false, email: "owner@kovadesk.com" }),
  );
  assert.equal(allowed, true);
});
