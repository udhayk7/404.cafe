export default function KitchenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-diner-cream-100 flex flex-col">
      {children}
    </div>
  );
}
