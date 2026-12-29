"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Moon, Sun, LayoutGrid, Compass, Bookmark, Layers, FolderOpen, Settings, ArrowUpRight, Sprout, ChevronRight } from "lucide-react";
import { useApp } from "./providers";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
const navigation = [{ href: "/", label: "Overview", icon: LayoutGrid }, { href: "/discover", label: "Discover", icon: Compass }, { href: "/saved", label: "Saved", icon: Bookmark }, { href: "/applications", label: "Applications", icon: Layers }, { href: "/portfolio", label: "Portfolio", icon: FolderOpen }];
export function Wordmark() { return <span className="wordmark">merit<span className="wordmark-star">✳</span>match<span className="wordmark-period">.</span></span>; }
export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  return <Button variant="ghost" size="icon" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} onClick={toggleTheme}>{theme === "light" ? <Moon size={18}/> : <Sun size={18}/>}</Button>;
}
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { session, demo, storageWarning } = useApp();
  const current = [...navigation, { href: "/settings", label: "Settings" }].find(n => n.href === "/" ? path === "/" : path.startsWith(n.href));
  return <div className="workspace"><a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar"><Link href="/" className="brand-link" aria-label="Merit Match home"><Wordmark/></Link><span className="sidebar-caption">YOUR NEXT CHAPTER</span>
      <nav aria-label="Main navigation">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={cn("nav-link", (href === "/" ? path === "/" : path.startsWith(href)) && "active")} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}><Icon size={18} strokeWidth={1.6}/><span>{label}</span>{href === "/saved" && <span className="nav-count">{demo.saved.length}</span>}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><Sprout size={25} strokeWidth={1.3}/><h3>Small steps.<br/>Meaningful possibilities.</h3><p>Make a little room for<br/>what comes next.</p><Link href="/onboarding">Build your profile <ArrowUpRight size={15}/></Link></div>
      <Link href="/settings" className={cn("nav-link", path === "/settings" && "active")}><Settings size={18} strokeWidth={1.6}/><span>Settings</span></Link>
      <Link href={session ? "/settings" : "/auth"} className="sidebar-profile"><span className="avatar">{session?.user.email?.slice(0, 1).toUpperCase() || "D"}</span><span><strong>{session ? "Your account" : "Demo workspace"}</strong><small>{session ? "Manage your profile" : "Sign in to connect"}</small></span><ChevronRight size={15}/></Link></div>
    </aside>
    <div className="workspace-main"><header className="topbar"><div className="breadcrumb"><span>Workspace</span><ChevronRight size={13}/><strong>{current?.label || "Opportunity"}</strong></div><div className="topbar-actions"><span className="workspace-label">A little closer to what’s next.</span><ThemeToggle/><details className="notifications"><summary aria-label="Notifications"><Bell size={18}/><span className="notification-dot"/></summary><div className="notification-panel"><h3>You’re all caught up</h3><p>Live notifications aren’t connected yet. We’ll keep things quiet for now.</p><span className="eyebrow">DEMO PREVIEW</span></div></details><Link href={session ? "/settings" : "/auth"} className="avatar avatar-small" aria-label={session ? "Account settings" : "Sign in"}>{session?.user.email?.slice(0, 1).toUpperCase() || "D"}</Link></div></header>
      <main id="main" tabIndex={-1}>{children}</main>
      {storageWarning && <p className="storage-warning" role="status">Browser storage is unavailable. Demo changes will last for this visit only.</p>}
      <footer className="workspace-footer"><span>Thoughtfully built for your next chapter.</span><span>Merit Match <span aria-hidden="true">✳</span></span></footer>
    </div></div>;
}
export function PageHeading({ eyebrow, title, text, children }: { eyebrow?: string; title: string; text: string; children?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1><p>{text}</p></div>{children}</div>;
}
export function DemoNotice({ text = "Opportunities and tracking use sample data. Changes are saved only in this browser." }: { text?: string }) {
  return <div className="demo-notice"><span className="sample-dot"/><strong>Demo workspace</strong><span>{text}</span></div>;
}
