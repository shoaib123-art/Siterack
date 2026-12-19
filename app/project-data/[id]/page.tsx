import Link from "next/link";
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
  const doc = documents.find((d) => d.id === id) ?? documents[0];

  if (!doc) {
    return (
      <>
        <PageHeader title="Document Viewer" />
        <Card className="p-5">
          <p className="font-bold">Document not found.</p>
          <Link href="/project-data" className="mt-3 inline-block font-bold text-amber-dark underline">
            Back to Project Data
          </Link>
        </Card>
      </>
    );
  }

  return <DocumentViewerClient doc={doc} />;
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
