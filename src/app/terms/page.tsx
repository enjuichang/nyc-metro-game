import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Policy } from "@/components/Policy";

export const metadata: Metadata = { title: "Terms of use · Next Stop" };

export default function TermsPage() {
  return (
    <Policy title="Terms of use">
      <section>
        <p>By playing Next Stop you agree to these terms. If you don&apos;t agree, please don&apos;t use the game.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>You must be at least 13 to create an account. Keep your password private, and choose a display name that isn&apos;t offensive and doesn&apos;t pretend to be someone else.</p>
      </section>
      <section>
        <h2>Fair play</h2>
        <p>Don&apos;t use bots, interfere with other players&apos; games, or try to break into or overload the service. We may remove scores or close accounts that do.</p>
      </section>
      <section>
        <h2>Google Maps content</h2>
        <p>The game may show Google Maps content, including Street View and satellite images. By using it you agree to the <a href="https://maps.google.com/help/terms_maps/">Google Maps/Google Earth Additional Terms of Service</a> and the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>. You may not copy, download or reuse those images outside the game.</p>
      </section>
      <section>
        <h2>Accuracy and affiliation</h2>
        <p>Next Stop is not affiliated with or endorsed by the Metropolitan Transportation Authority. Station facts come from public data and can be out of date, so don&apos;t use the game to plan a trip. See <Link href="/data-sources">data sources</Link>.</p>
      </section>
      <section>
        <h2>No warranty</h2>
        <p>The game is free and provided as is. It may change, have errors or stop at any time. As far as the law allows, we aren&apos;t liable for losses that come from using it.</p>
      </section>
      <section>
        <h2>Privacy, changes and questions</h2>
        <p>Our <Link href="/privacy">privacy policy</Link> explains what we store. If these terms change, we&apos;ll update this page and the date at the top. Questions: <Contact />.</p>
      </section>
    </Policy>
  );
}
