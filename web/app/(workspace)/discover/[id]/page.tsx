import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { opportunities } from "@/lib/demo";
import { OpportunityDetail } from "@/components/opportunities";
import { DemoNotice } from "@/components/shell";
export function generateStaticParams() { return opportunities.map(o => ({ id: o.id })); }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = opportunities.find(o => o.id === id);
  if (!item) notFound();
  return <div className="page-content"><Link href="/discover" className="text-link back-link"><ArrowLeft size={15}/> Back to discovery</Link><DemoNotice/><OpportunityDetail item={item} standalone/></div>;
}
