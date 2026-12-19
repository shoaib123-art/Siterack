import { Suspense } from "react";
import DocumentViewerClient from "@/components/project-data/DocumentViewerClient";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { documents } from "@/data/mock";

export function generateStaticParams() {
  return documents.map((d) => ({ id: d.id }));
}

async function ViewerContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mockDoc = documents.find((d) => d.id === id);

  return <DocumentViewerClient doc={mockDoc} docId={id} />;
}

export default function DocumentViewerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Document Viewer" />
          <Card className="p-5 text-muted">Loading document…</Card>
        </>
      }
    >
      <ViewerContent params={params} />
    </Suspense>
  );
}
