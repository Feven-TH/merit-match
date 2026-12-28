"use client";
import { ErrorState } from "@/components/states";
export default function Error({ retry }: { retry: () => void }) { return <ErrorState text="We couldn’t load this part of your workspace." retry={retry}/>; }
