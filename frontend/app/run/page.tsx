import { fetchSampleInvoices } from "@/lib/api";
import RunCinema from "./RunCinema";
import type { SampledInvoice } from "@/lib/api";

export const metadata = {
  title: "DACE · The Pipeline",
  description: "Watch invoice automation run live, end to end. Finance automation by DACE.",
};

export default async function RunPage() {
  let initialInvoices: SampledInvoice[] = [];

  try {
    const res = await fetchSampleInvoices(3);
    if (res.available) initialInvoices = res.invoices;
  } catch {
    // Backend not running — cinema will show empty lineup
    // Client will retry on demand
  }

  // If backend is unavailable, provide synthetic demo invoices
  if (initialInvoices.length === 0) {
    initialInvoices = [
      {
        filename: "batch1-0489.jpg",
        vendor_hint: "Scott-Howard",
        total_hint: "153.92",
      },
      {
        filename: "batch1-0241.jpg",
        vendor_hint: "Johnson & Associates",
        total_hint: "412.50",
      },
      {
        filename: "batch1-0067.jpg",
        vendor_hint: "Nguyen-Roach LLC",
        total_hint: "266.42",
      },
    ];
  }

  return <RunCinema initialInvoices={initialInvoices} />;
}
