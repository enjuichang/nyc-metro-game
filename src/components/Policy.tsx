import { CONTACT_EMAIL, POLICY_UPDATED } from "@/lib/contact";
import { Page } from "./Page";

export function Policy({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Page title={title} wide>
      <p className="text-sm text-muted">Last updated {POLICY_UPDATED}</p>
      <div className="mt-5 space-y-5 [&_a]:underline [&_h2]:text-xl [&_li]:mt-1 [&_p]:mt-1.5 [&_ul]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </Page>
  );
}

export function Contact() {
  return CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <span>the contact address on this site</span>;
}
