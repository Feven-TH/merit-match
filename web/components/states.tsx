import { SearchX, LoaderCircle, CircleAlert } from "lucide-react";
import { Button } from "./ui/button";
export function LoadingState({ label = "Loading your workspace…" }: { label?: string }) {
  return <div className="state" role="status"><LoaderCircle className="spin" size={22}/><p>{label}</p></div>;
}
export function EmptyState({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return <div className="state"><SearchX size={27} strokeWidth={1.3}/><h3>{title}</h3><p>{text}</p>{children}</div>;
}
export function ErrorState({ text, retry }: { text: string; retry?: () => void }) {
  return <div className="state" role="alert"><CircleAlert size={26}/><h3>Something needs attention</h3><p>{text}</p>{retry && <Button variant="outline" onClick={retry}>Try again</Button>}</div>;
}
