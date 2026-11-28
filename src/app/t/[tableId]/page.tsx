import { CustomerTablePortal } from "@/components/CustomerTablePortal";

export default async function TablePage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  const parsed = Number.parseInt(tableId, 10);
  const tableNumber = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  return <CustomerTablePortal tableNumber={tableNumber} />;
}
