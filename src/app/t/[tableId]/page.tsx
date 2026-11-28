import { CustomerTablePortal } from "@/components/CustomerTablePortal";

export default async function TablePage({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { tableId } = await params;
  const { token } = await searchParams;
  const parsed = Number.parseInt(tableId, 10);
  const tableNumber = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  return <CustomerTablePortal tableNumber={tableNumber} initialToken={token ?? null} />;
}
