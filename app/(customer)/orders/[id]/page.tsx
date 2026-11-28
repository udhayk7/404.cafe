import { redirect } from "next/navigation";

interface OrderTrackingPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function CustomerOrderTrackingPage({
  params,
}: OrderTrackingPageProps) {
  const { id } = await params;
  // Redirect legacy /orders/[id] routes to the canonical Stage 6 /track/[token] route
  redirect(`/track/${encodeURIComponent(id)}`);
}
