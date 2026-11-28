import { PastOrderLookupClient } from "@/components/customer/PastOrderLookupClient";

export const metadata = {
  title: "Track Your Order — 404.cafe",
  description: "Check live flat-top grill preparation status for your 404.cafe order.",
};

export default function TrackIndexPage() {
  return <PastOrderLookupClient />;
}
