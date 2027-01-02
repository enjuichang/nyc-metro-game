import type { Metadata } from "next";
import { Contact, Policy } from "@/components/Policy";

export const metadata: Metadata = { title: "Privacy policy · Next Stop" };

export default function PrivacyPage() {
  return (
    <Policy title="Privacy policy">
      <section>
        <p>Next Stop is a guessing game about New York City subway stations. You can play the daily game without an account. This page explains what we keep and why.</p>
      </section>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>If you play as a guest:</strong> your progress in the last week of daily games, kept in cookies on your device. If you play a duel, the name you type and the match itself are stored on our server.</li>
          <li><strong>If you create an account with email:</strong> your email address, the display name you choose and your password. The password is stored only in hashed form, so we can&apos;t read it.</li>
          <li><strong>If you sign in with Google or Facebook:</strong> your name, email address and profile picture from that service. We never see your password there and we don&apos;t post anything.</li>
          <li><strong>When you play signed in:</strong> your guesses, scores, start and finish times, duels and duel rating.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>To sign you in, save your progress across devices, run duels and show the leaderboard. We don&apos;t sell your information or use it for advertising.</p>
      </section>
      <section>
        <h2>What other people can see</h2>
        <p>Your display name, profile picture, daily scores and duel rating can be public. If you sign in with Google or Facebook, your display name is the name on that account. Your email address is not shown.</p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>We use only the cookies the game needs: to keep you signed in, remember your daily games and hold your place in a duel. There are no advertising or analytics cookies.</p>
      </section>
      <section>
        <h2>Services we rely on</h2>
        <ul>
          <li>Supabase stores accounts and game data, on servers in the United States.</li>
          <li>Google and Facebook handle sign-in if you choose them.</li>
          <li>OpenFreeMap provides the background map. Your browser loads it directly, so OpenFreeMap receives your IP address.</li>
          <li>Google Maps provides Street View and satellite images where the game shows them. Our server fetches them, so Google doesn&apos;t receive your IP address from these images. Google Maps content is subject to the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</li>
        </ul>
      </section>
      <section id="delete">
        <h2>Deleting your data</h2>
        <p>To delete your account, or to get a copy of your data, email <Contact /> from the address on your account. Deleting an account removes your profile, saved games, scores and rating. Records of duels you played may keep the name you used in them.</p>
        <p>You can also remove Next Stop from your <a href="https://myaccount.google.com/connections">Google</a> or <a href="https://www.facebook.com/settings?tab=applications">Facebook</a> settings. That stops future sign-ins, but doesn&apos;t delete the data we hold.</p>
      </section>
      <section>
        <h2>Children</h2>
        <p>Accounts are for people aged 13 and over.</p>
      </section>
      <section>
        <h2>Changes and questions</h2>
        <p>If this policy changes, we&apos;ll update this page and the date at the top. Questions: <Contact />.</p>
      </section>
    </Policy>
  );
}
