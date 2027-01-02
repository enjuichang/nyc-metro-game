"use client";

import { useEffect } from "react";
import { Page } from "@/components/Page";

/** Shown in place of a page that crashed. The header and footer stay. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Page title="Service change">
      <p className="text-muted" role="alert">Something went wrong on this page.</p>
      <button onClick={retry} className="btn mt-4">Try again</button>
    </Page>
  );
}
