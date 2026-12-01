import { Metadata } from "next";
import { CheckoutClient } from "@/components/customer/CheckoutClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout | 404.cafe — Fresh Smashed Burgers",
  description:
    "Frictionless guest checkout for 404.cafe. Review your diner order, choose takeaway or dine-in, and continue to payment.",
};

export default function CheckoutPage() {
  const isOnlinePaymentAvailable =
    process.env.PAYMENTS_ENABLED === "true" &&
    Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);

  return <CheckoutClient isOnlinePaymentAvailable={isOnlinePaymentAvailable} />;
}
