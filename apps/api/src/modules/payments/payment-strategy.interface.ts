import { Currency, PaymentGateway } from "@prisma/client";

export interface CheckoutSessionInput {
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  currency: Currency;
  totalAmount: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  items: Array<{
    title: string;
    unitPrice: number;
    quantity: number;
  }>;
}

export interface CheckoutSessionResult {
  gateway: PaymentGateway;
  checkoutUrl: string;
  paymentRef: string;
  sandboxSimulated?: boolean;
}

export interface PaymentStrategy {
  readonly gateway: PaymentGateway;
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult>;
}
