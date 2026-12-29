"use client";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, Bookmark, Layers, Compass, Sprout, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/profile";
import { opportunities, deadlineLabel } from "@/lib/demo";
import { useApp } from "./providers";
import { PageHeading, DemoNotice } from "./shell";
import { OrgMark, SaveButton } from "./opportunities";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { LoadingState } from "./states";
export function OverviewPage() {
  const { demo, demoReady, session } = useApp();
  const profile = useQuery({ queryKey: ["profile", session?.user.id], queryFn: () => api<Profile>("/profile"), enabled: Boolean(session), retry: false });
  const name = profile.data?.full_name?.split(" ")[0];
  return <div className="page-content"><PageHeading eyebrow="A LITTLE PROGRESS, EVERY DAY" title={name ? `Welcome back, ${name}.` : "Your next chapter starts here."} text="A quiet place to explore possibilities and move forward with intention."><Button asChild variant="outline"><Link href="/discover">Explore opportunities <ArrowUpRight size={16}/></Link></Button></PageHeading><DemoNotice/>
    {!demoReady ? <LoadingState/> : <><div className="overview-stats">{[{ label: "Opportunities to explore", count: opportunities.length.toString().padStart(2, "0"), icon: Compass, href: "/discover", note: "Find something that feels right" }, { label: "Saved for later", count: demo.saved.length.toString().padStart(2, "0"), icon: Bookmark, href: "/saved", note: "Your personal shortlist" }, { label: "Applications in motion", count: Object.keys(demo.applications).length.toString().padStart(2, "0"), icon: Layers, href: "/applications", note: "One step at a time" }].map(({ label, count, icon: Icon, href, note }) => <Link href={href} className="overview-stat" key={label}><div><span>{label}</span><Icon size={18} strokeWidth={1.5}/></div><strong>{count}</strong><small>{note} <ArrowUpRight size={14}/></small></Link>)}</div>
    <div className="overview-columns"><section><div className="section-heading"><div><span className="eyebrow">WORTH A CLOSER LOOK</span><h2>A few possibilities.</h2></div><Link href="/discover" className="text-link">View all <ArrowRight size={15}/></Link></div><div className="recommendations">{opportunities.slice(0, 3).map(item => <article key={item.id} className="recommendation-row"><OrgMark item={item}/><Link href={`/discover/${item.id}`} className="recommendation-copy"><small>{item.organization}</small><h3>{item.title}</h3><p>{item.location} <span>·</span> {item.mode}</p></Link><div className="recommendation-side"><Badge>{item.type}</Badge><span>Closes {deadlineLabel(item.deadline)}</span></div><SaveButton item={item}/></article>)}</div><div className="gentle-note"><Sprout size={27} strokeWidth={1.2}/><div><h3>You don’t have to figure it all out today.</h3><p>One opportunity. One conversation. One small step forward.</p></div></div></section>
    <aside className="overview-aside"><div className="profile-prompt"><span className="eyebrow">MAKE IT YOURS</span><h2>A little more you.<br/>A little more possibility.</h2><p>Your experience, interests, and ambitions deserve the right opportunities.</p><div className="profile-step"><span className="step-dot"><Check size={12}/></span> Start exploring</div><div className="profile-step"><span className="step-dot empty">2</span> Tell us about yourself</div><div className="profile-step"><span className="step-dot empty">3</span> Add a project you’re proud of</div><Button asChild variant="outline"><Link href={session ? "/settings" : "/onboarding"}>Build your profile <ArrowUpRight size={15}/></Link></Button></div><div className="upcoming"><span className="eyebrow">ON THE HORIZON</span><h3>Keep an eye on these.</h3>{opportunities.filter(o => demo.saved.includes(o.id)).slice(0, 2).map(item => <Link href={`/discover/${item.id}`} key={item.id}><span className="deadline-date">{deadlineLabel(item.deadline)}</span><span><strong>{item.title}</strong><small>{item.organization}</small></span><ArrowUpRight size={14}/></Link>)}{!demo.saved.length && <p className="muted">Your saved deadlines will appear here.</p>}</div></aside></div></>}
  </div>;
}
