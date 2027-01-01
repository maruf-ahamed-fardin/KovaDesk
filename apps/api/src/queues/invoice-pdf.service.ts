import { Injectable } from "@nestjs/common";
import PDFDocument from "pdfkit";

export interface InvoiceOrderData {
  orderNumber: string;
  createdAt: Date;
  paidAt: Date | null;
  status: string;
  gateway: string;
  currency: "USD" | "BDT";
  exchangeRate: number;
  customerEmail: string;
  subtotalAmount: number;
  bundleDiscountAmt: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCodeSnapshot: string | null;
  giftNote: string | null;
  shippingJson: Record<string, unknown>;
  items: Array<{
    skuSnapshot: string;
    titleSnapshotEn: string;
    titleSnapshotBn: string;
    colorSnapshot: string;
    finishSnapshot: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
}

@Injectable()
export class InvoicePdfService {
  async generateBuffer(order: InvoiceOrderData): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        margin: 50,
        compress: false,
        info: {
          Title: `KovaDesk Invoice ${order.orderNumber}`,
          Author: "KovaDesk",
          Subject: order.giftNote || `Tax invoice for ${order.orderNumber}`,
          Keywords: order.items.map((i) => i.skuSnapshot).join(", "),
        },
      });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const fmt = (amount: number) =>
        order.currency === "BDT"
          ? `BDT ${Math.round(amount).toLocaleString("en-US")}`
          : `$${amount.toFixed(2)}`;

      // Header
      doc.fillColor("#0F172A").fontSize(20).font("Helvetica-Bold").text("KOVADESK");
      doc
        .fillColor("#475569")
        .fontSize(9)
        .font("Helvetica")
        .text("Minimalist Studio Hardware & Ergonomic Desk Systems");

      doc
        .fillColor("#0F172A")
        .fontSize(14)
        .font("Helvetica-Bold")
        .text("TAX INVOICE", 400, 50, { align: "right" });
      doc
        .fillColor("#475569")
        .fontSize(9)
        .font("Helvetica")
        .text(`Order: ${order.orderNumber}`, 400, 68, { align: "right" })
        .text(`Status: ${order.status}`, 400, 81, { align: "right" })
        .text(`Date: ${order.createdAt.toISOString().slice(0, 10)}`, 400, 94, {
          align: "right",
        });

      doc.moveTo(50, 118).lineTo(545, 118).strokeColor("#E2E8F0").stroke();

      // Billing / Shipping block
      const ship = order.shippingJson ?? {};
      const recipient = String(ship.recipientName ?? order.customerEmail);
      const line1 = String(ship.line1 ?? "");
      const city = [ship.city, ship.postalCode, ship.country].filter(Boolean).join(", ");
      const phone = ship.phone ? String(ship.phone) : "";

      doc.fillColor("#0F172A").fontSize(10).font("Helvetica-Bold").text("Ship To", 50, 132);
      doc
        .fillColor("#334155")
        .fontSize(9.5)
        .font("Helvetica")
        .text(recipient, 50, 147)
        .text(order.customerEmail)
        .text(line1)
        .text(city);
      if (phone) doc.text(phone);

      doc.fillColor("#0F172A").fontSize(10).font("Helvetica-Bold").text("Payment", 340, 132);
      doc
        .fillColor("#334155")
        .fontSize(9.5)
        .font("Helvetica")
        .text(`Gateway: ${order.gateway}`, 340, 147)
        .text(`Currency: ${order.currency} (1 USD = ${order.exchangeRate} BDT)`)
        .text(`Paid At: ${order.paidAt ? order.paidAt.toISOString().slice(0, 10) : "Pending"}`);

      // Table Header
      let y = 230;
      doc.rect(50, y, 495, 24).fill("#F8FAFC").strokeColor("#E2E8F0").stroke();
      doc
        .fillColor("#0F172A")
        .fontSize(9)
        .font("Helvetica-Bold")
        .text("SKU", 58, y + 7)
        .text("Item", 145, y + 7)
        .text("Qty", 365, y + 7, { width: 35, align: "right" })
        .text("Unit", 408, y + 7, { width: 60, align: "right" })
        .text("Total", 475, y + 7, { width: 62, align: "right" });

      y += 32;
      doc.font("Helvetica").fontSize(9).fillColor("#0F172A");

      for (const item of order.items) {
        doc
          .text(item.skuSnapshot, 58, y, { width: 82 })
          .text(`${item.titleSnapshotEn} (${item.colorSnapshot})`, 145, y, { width: 215 })
          .text(String(item.quantity), 365, y, { width: 35, align: "right" })
          .text(fmt(item.unitPrice), 408, y, { width: 60, align: "right" })
          .text(fmt(item.lineTotal), 475, y, { width: 62, align: "right" });

        y += 24;
        doc.moveTo(50, y - 6).lineTo(545, y - 6).strokeColor("#F1F5F9").stroke();
      }

      // Summary Totals
      y += 12;
      const summaryRow = (label: string, val: string, bold = false) => {
        doc
          .font(bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(bold ? 10.5 : 9.5)
          .fillColor(bold ? "#0F172A" : "#334155")
          .text(label, 350, y, { width: 115, align: "right" })
          .text(val, 470, y, { width: 70, align: "right" });
        y += bold ? 20 : 16;
      };

      summaryRow("Subtotal:", fmt(order.subtotalAmount));
      if (order.bundleDiscountAmt > 0) {
        summaryRow("Bundle Discount (10%):", `-${fmt(order.bundleDiscountAmt)}`);
      }
      if (order.discountAmount > 0) {
        const couponLabel = order.couponCodeSnapshot
          ? `Coupon (${order.couponCodeSnapshot}):`
          : "Coupon Discount:";
        summaryRow(couponLabel, `-${fmt(order.discountAmount)}`);
      }
      summaryRow("Shipping:", order.shippingAmount === 0 ? "Free" : fmt(order.shippingAmount));
      doc.moveTo(350, y - 3).lineTo(545, y - 3).strokeColor("#CBD5E1").stroke();
      y += 6;
      summaryRow("Total Paid:", fmt(order.totalAmount), true);

      if (order.giftNote) {
        y += 18;
        doc
          .rect(50, y, 495, 44)
          .fill("#F8FAFC")
          .strokeColor("#E2E8F0")
          .stroke();
        doc
          .fillColor("#0F172A")
          .font("Helvetica-Bold")
          .fontSize(9)
          .text("Setup / Gift Note:", 60, y + 8);
        doc
          .fillColor("#334155")
          .font("Helvetica")
          .fontSize(9)
          .text(order.giftNote, 60, y + 22, { width: 475 });
      }

      // Footer
      doc
        .fillColor("#64748B")
        .fontSize(8)
        .font("Helvetica")
        .text(
          "Prices & specifications are frozen at order creation time. 2-Year KovaDesk Studio Warranty.",
          50,
          760,
          { align: "center", width: 495 },
        );

      doc.end();
    });
  }
}
