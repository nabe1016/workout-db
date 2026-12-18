import { SessionDetailScreen } from "@/components/sessions/SessionDetailScreen";

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SessionDetailScreen sessionId={Number(id)} />;
}
