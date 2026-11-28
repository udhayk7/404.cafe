import { Metadata } from "next";
import { CheckoutClient } from "@/components/customer/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout | 404.cafe — Fresh Smashed Burgers",
  description:
    "Frictionless guest checkout for 404.cafe. Review your diner order, choose takeaway or dine-in, and continue to payment.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
