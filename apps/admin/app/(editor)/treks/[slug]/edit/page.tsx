import { PackageEditor } from "@/components/trek/trek-create/package-editor";

/** Edit a published package. The segment is the package id. */
export default async function EditPackagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PackageEditor packageId={slug} />;
}
