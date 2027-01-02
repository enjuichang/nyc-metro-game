import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Page";

export const metadata: Metadata = { title: "Page not found · Next Stop" };

export default function NotFound() {
  return (
    <Page title="No such stop">
      <p className="text-muted">There&apos;s no page at this address.</p>
      <Link href="/" className="btn mt-4">Go to the home page</Link>
    </Page>
  );
}
