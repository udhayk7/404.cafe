import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { OrderTrackerClient } from "@/components/customer/OrderTrackerClient";
import type { OrderTrackingDetails } from "@/types/orders";

interface TrackPageProps {
  params: Promise<{
    token: string;
  }>;
}

export const dynamic = "force-dynamic";

export default async function OrderTrackPage({ params }: TrackPageProps) {
  const { token } = await params;

  let initialOrder: OrderTrackingDetails | null = null;

  try {
    const adminClient = createAdminClient();
    const { data, error } = await adminClient.rpc("fn_get_order_by_tracking_token", {
      p_tracking_token: token,
    });

    if (!error && data && data.id) {
      initialOrder = data as OrderTrackingDetails;
    }
  } catch (err) {
    console.warn("Could not prefetch order during SSR tracking page render:", err);
  }

  return <OrderTrackerClient initialOrder={initialOrder} token={token} />;
}
