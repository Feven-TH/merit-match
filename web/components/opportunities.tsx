"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Bookmark, Check, MapPin, Clock3, Globe2, SlidersHorizontal, Search, X, BriefcaseBusiness, GraduationCap, ArrowRight } from "lucide-react";
import { opportunities, filterOpportunities, deadlineLabel, type Opportunity } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { useApp } from "./providers";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { DemoNotice, PageHeading } from "./shell";
import { EmptyState, LoadingState } from "./states";

export function OrgMark({ item, large = false }: { item: Opportunity; large?: boolean }) {
  return <span aria-hidden="true" className={cn("org-mark", `org-${item.tone}`, large && "org-mark-large")}>{item.initials}</span>;
}
export function SaveButton({ item }: { item: Opportunity }) {
  const { demo, save } = useApp();
  const saved = demo.saved.includes(item.id);
  return <Button variant="ghost" size="icon" aria-label={`${saved ? "Unsave" : "Save"} ${item.title}`} aria-pressed={saved} onClick={() => save(item.id)}><Bookmark size={18} fill={saved ? "currentColor" : "none"} strokeWidth={1.5}/></Button>;
}
export function OpportunityDetail({ item, standalone = false }: { item: Opportunity; standalone?: boolean }) {
  const { demo, setApplication } = useApp();
  const tracked = Boolean(demo.applications[item.id]);
  const [section, setSection] = useState("About the role");
  return <article className={cn("opportunity-detail", standalone && "standalone-detail")}>
    <div className="detail-topline"><span className="eyebrow">{item.type === "Scholarship" ? "A LITTLE SUPPORT FOR YOUR AMBITION" : "YOUR NEXT OPPORTUNITY"}</span><SaveButton item={item}/></div>
    <div className="detail-company"><OrgMark item={item} large/><div><strong>{item.organization}</strong><span>Sample organization <ArrowUpRight size={13}/></span></div><Badge className="type-badge">{item.type}</Badge></div>
    <h2>{item.title}</h2><div className="detail-meta"><span><MapPin size={14}/>{item.location}</span><span><Globe2 size={14}/>{item.mode}</span><span><BriefcaseBusiness size={14}/>{item.stage}</span></div>
    <div className="detail-compensation"><strong>{item.compensation}</strong><span><Clock3 size={14}/> Closes {deadlineLabel(item.deadline)}</span></div>
    <div className="detail-actions"><Button onClick={() => setApplication(item.id, "Preparing")} disabled={tracked}>{tracked ? <><Check size={16}/> In your applications</> : <>Track application <ArrowUpRight size={16}/></>}</Button>{!standalone && <Button asChild variant="outline"><Link href={`/discover/${item.id}`} aria-label={`Open full details for ${item.title}`}><ArrowUpRight size={17}/></Link></Button>}</div>
    <p className="fine-print" role="status">{tracked ? `Demo application · ${demo.applications[item.id]}. Manage it in Applications.` : "Sample listing. Tracking does not submit an application."}</p>
    <div className="detail-tabs" role="tablist" aria-label="Opportunity information" onKeyDown={event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      const index = Array.from(tabs).indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next]?.click(); tabs[next]?.focus();
    }}>{[item.type === "Scholarship" ? "About the award" : "About the role", "Requirements"].map((label, i) => <button key={label} role="tab" tabIndex={(i === 0 ? section !== "Requirements" : section === "Requirements") ? 0 : -1} id={`detail-tab-${i}`} aria-selected={i === 0 ? section !== "Requirements" : section === "Requirements"} aria-controls="detail-panel" onClick={() => setSection(label)}>{label}</button>)}</div>
    <div id="detail-panel" role="tabpanel" tabIndex={0} aria-labelledby={`detail-tab-${section === "Requirements" ? 1 : 0}`} className="detail-copy">{section !== "Requirements" ? <><h3>A place to grow.</h3><p>{item.description}</p><h3>{item.type === "Scholarship" ? "What the award supports" : "What you’ll work on"}</h3><ul>{item.responsibilities.map(r => <li key={r}>{r}</li>)}</ul><h3>A little about you</h3><ul>{item.requirements.map(r => <li key={r}>{r}</li>)}</ul></> : <><h3>What you’ll bring</h3><ul>{item.requirements.map(r => <li key={r}>{r}</li>)}</ul></>}</div>
    <div className="tag-list">{item.tags.map(tag => <Badge key={tag}>{tag}</Badge>)}</div><div className="detail-source"><span className="sample-dot"/> Illustrative data · not a verified live opportunity</div>
  </article>;
}
export function DiscoverPage({ savedOnly = false }: { savedOnly?: boolean }) {
  const { demo, demoReady } = useApp();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All");
  const [remote, setRemote] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(opportunities[0].id);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [sort, setSort] = useState("Recommended");
  const source = savedOnly ? opportunities.filter(o => demo.saved.includes(o.id)) : opportunities;
  const items = filterOpportunities(source, search, type, remote).sort((a, b) => sort === "Closing soon" ? a.deadline.localeCompare(b.deadline) : 0);
  const selected = items.find(i => i.id === selectedId) || items[0];
  function clear() { setSearch(""); setType("All"); setRemote(false); }
  return <div className="page-content discovery-page"><PageHeading eyebrow={savedOnly ? "KEEP THE POSSIBILITIES CLOSE" : "A WORLD OF POSSIBILITIES"} title={savedOnly ? "Your shortlist." : "Find your next chapter."} text={savedOnly ? "Good opportunities are worth coming back to." : "Thoughtful opportunities for where you are, and where you want to go."}><span className="heading-aside"><span className="live-dot"/> Curated with care</span></PageHeading>
    <DemoNotice/>
    <div className="discovery-toolbar"><div className="search-input"><Search size={17}/><Input aria-label="Search opportunities" placeholder="Search roles, scholarships, or organizations…" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button aria-label="Clear search" onClick={() => setSearch("")}><X size={15}/></button>}</div><Button variant="outline" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="filters"><SlidersHorizontal size={16}/> Filters{remote && <span className="filter-dot"/>}</Button></div>
    {filtersOpen && <div className="filter-panel" id="filters"><label><input type="checkbox" checked={remote} onChange={e => setRemote(e.target.checked)}/> Remote opportunities only</label><Button variant="ghost" size="sm" onClick={clear}>Reset filters</Button></div>}
    <div className="discovery-controls"><div className="type-tabs" aria-label="Opportunity types">{["All", "Job", "Scholarship", "Internship"].map(t => <button key={t} aria-pressed={type === t} className={cn(type === t && "selected")} onClick={() => setType(t)}>{t === "All" ? "All opportunities" : `${t}s`}</button>)}</div><label className="sort-label">Sort by <select aria-label="Sort opportunities" value={sort} onChange={e => setSort(e.target.value)}><option>Recommended</option><option>Closing soon</option></select></label></div>
    {!demoReady ? <LoadingState label="Loading sample opportunities…"/> : items.length === 0 ? <EmptyState title={savedOnly && !source.length ? "A little room for possibilities." : "No opportunities found."} text={savedOnly && !source.length ? "Save an opportunity in Discover to start your shortlist." : "Try another search or give your filters a little more room."}>{savedOnly && !source.length ? <Button asChild><Link href="/discover">Explore opportunities <ArrowRight size={16}/></Link></Button> : <Button variant="outline" onClick={clear}>Clear filters</Button>}</EmptyState> : <div className={cn("discovery-split", mobileDetail && "show-mobile-detail")}><section className="opportunity-list" aria-label="Opportunity results"><div className="results-caption"><span>{items.length} {savedOnly ? "saved opportunities" : "possibilities to explore"}</span><span>Sample data</span></div>{items.map(item => <article key={item.id} className={cn("opportunity-row", selected?.id === item.id && "is-selected")}><button className="opportunity-select" onClick={() => { setSelectedId(item.id); setMobileDetail(true); }} aria-pressed={selected?.id === item.id}><div className="opportunity-row-top"><OrgMark item={item}/><span className="company-name">{item.organization}</span><span className="listing-type">{item.type === "Scholarship" ? <GraduationCap size={13}/> : <BriefcaseBusiness size={12}/>} {item.type}</span></div><h3>{item.title}</h3><div className="row-location"><span><MapPin size={13}/>{item.location}</span><span className="meta-dot">·</span><span>{item.mode}</span></div><div className="row-tags">{item.tags.slice(0, 2).map(tag => <span key={tag}>{tag}</span>)}</div><div className="row-bottom"><span>{item.compensation}</span><span>Closes {deadlineLabel(item.deadline)}</span></div></button><div className="row-save"><SaveButton item={item}/></div></article>)}<p className="list-end">A good next step starts with a little curiosity. <span>✳</span></p></section><div className="detail-container"><Button className="mobile-back" variant="ghost" onClick={() => setMobileDetail(false)}><ArrowLeft size={16}/> Back to opportunities</Button>{selected && <OpportunityDetail key={selected.id} item={selected}/>}</div></div>}
  </div>;
}
