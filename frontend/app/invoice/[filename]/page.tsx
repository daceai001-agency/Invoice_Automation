import { InvoiceReview } from "./InvoiceReview";

interface PageProps {
  params: Promise<{ filename: string }>;
}

export default async function InvoicePage({ params }: PageProps) {
  const { filename } = await params;
  const decoded = decodeURIComponent(filename);
  return <InvoiceReview filename={decoded} />;
}
