import Link from "next/link";
import { Wordmark, ThemeToggle } from "@/components/shell";
import { ProfilePanel } from "@/components/profile-form";
export const metadata = { title: "Your next chapter" };
export default function Page() { return <main className="onboarding-page"><header><Link href="/" aria-label="Merit Match home"><Wordmark/></Link><ThemeToggle/></header><div className="onboarding-content"><div className="onboarding-heading"><span className="eyebrow">LET’S START WITH YOU</span><h1>A little about your journey.</h1><p>No perfect answers needed. Just a starting point for what comes next.</p></div><ProfilePanel onboarding/><Link href="/" className="text-link onboarding-skip">I’ll come back to this later →</Link></div></main>; }
