import { ExerciseDetailScreen } from "@/components/exercises/ExerciseDetailScreen";

export default async function ExerciseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ExerciseDetailScreen exerciseId={Number(id)} />;
}
