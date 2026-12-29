"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, LogOut, ShieldCheck } from "lucide-react";
import { profileSchema, profilePayload, type Profile, type ProfileValues } from "@/lib/profile";
import { api, ApiError } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { useApp } from "./providers";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { LoadingState, ErrorState } from "./states";
import { PageHeading } from "./shell";

function ProfileEditor({ profile, onboarding }: { profile?: Profile; onboarding: boolean }) {
  const { session } = useApp();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: {
    full_name: profile?.full_name || "", country_of_residence: profile?.country_of_residence || "", career_stage: profile?.career_stage || "student",
    skills: profile?.skills?.map(s => typeof s === "string" ? s : s.name || "").filter(Boolean).join(", ") || "",
    professional_summary: profile?.professional_summary || "",
  } });
  const mutation = useMutation({ mutationFn: (values: ProfileValues) => api<Profile>("/profile", { method: profile ? "PATCH" : "PUT", body: JSON.stringify(profilePayload(values)) }),
    onSuccess: (data, values) => { reset(values); queryClient.setQueryData(["profile", session?.user.id], data); if (onboarding) router.push("/"); },
  });
  return <form className="profile-form" onSubmit={handleSubmit(values => mutation.mutate(values))} noValidate>
    <div className="form-section-heading"><span className="section-number">01</span><div><h2>The essentials.</h2><p>A little context helps us understand your next step.</p></div></div>
    <div className="form-grid"><div className="field"><label htmlFor="full-name">Full name</label><Input id="full-name" autoComplete="name" placeholder="Your full name" {...register("full_name")} aria-invalid={!!errors.full_name} aria-describedby="full-name-error"/><span className="field-error" id="full-name-error">{errors.full_name?.message}</span></div>
    <div className="field"><label htmlFor="country">Country of residence</label><Input id="country" autoComplete="country-name" placeholder="e.g. Ethiopia" {...register("country_of_residence")} aria-invalid={!!errors.country_of_residence} aria-describedby="country-error"/><span className="field-error" id="country-error">{errors.country_of_residence?.message}</span></div>
    <div className="field"><label htmlFor="career-stage">Where are you in your journey?</label><select className="input" id="career-stage" {...register("career_stage")}><option value="student">I’m a student</option><option value="new_graduate">I’ve recently graduated</option><option value="early_career">I’m early in my career</option><option value="other">I’m exploring a new direction</option></select><span className="field-error">{errors.career_stage?.message}</span></div>
    <div className="field"><label htmlFor="skills">Skills & interests</label><Input id="skills" placeholder="Python, design, data analysis" {...register("skills")} aria-invalid={!!errors.skills} aria-describedby="skills-hint"/><small id="skills-hint">Separate each skill with a comma.</small><span className="field-error">{errors.skills?.message}</span></div></div>
    <div className="form-section-heading second-section"><span className="section-number">02</span><div><h2>In your own words.</h2><p>Your story is more than a list of skills.</p></div></div>
    <div className="field"><label htmlFor="summary">A short introduction <span className="muted">(optional)</span></label><textarea className="input" id="summary" rows={5} placeholder="What are you curious about? What would you like to do next?" {...register("professional_summary")} aria-invalid={!!errors.professional_summary}/><span className="field-error">{errors.professional_summary?.message}</span></div>
    {mutation.isError && <p className="form-alert" role="alert">{mutation.error instanceof Error ? mutation.error.message : "Couldn’t save your profile. Please try again."}</p>}
    {mutation.isSuccess && <p className="form-success" role="status"><Check size={15}/> Your profile has been saved.</p>}
    <div className="form-footer"><span><ShieldCheck size={15}/> Your profile stays private.</span><Button type="submit" disabled={mutation.isPending || (!onboarding && Boolean(profile) && !isDirty)}>{mutation.isPending ? "Saving…" : onboarding ? "Save & continue" : "Save profile"}<ArrowRight size={16}/></Button></div>
  </form>;
}
export function ProfilePanel({ onboarding = false }: { onboarding?: boolean }) {
  const { session, authReady } = useApp();
  const query = useQuery({ queryKey: ["profile", session?.user.id], queryFn: () => api<Profile>("/profile"), enabled: authReady && Boolean(session), retry: false });
  if (!authReady) return <LoadingState label="Checking your account…"/>;
  if (!session) return <div className="connect-account"><ShieldCheck size={28} strokeWidth={1.3}/><h2>A workspace that’s yours.</h2><p>Sign in to create your profile and save it securely. You can keep exploring the sample workspace in the meantime.</p><Button asChild><Link href="/auth">Sign in or create an account <ArrowRight size={16}/></Link></Button><Link href="/discover" className="text-link">Keep exploring sample opportunities</Link></div>;
  if (query.isPending) return <LoadingState label="Loading your profile…"/>;
  if (query.isError && !(query.error instanceof ApiError && query.error.status === 404)) return <ErrorState text={query.error.message} retry={() => query.refetch()}/>;
  return <ProfileEditor key={session.user.id} profile={query.data} onboarding={onboarding}/>;
}
export function SettingsPage() {
  const { session, theme, toggleTheme, resetDemo } = useApp();
  const [message, setMessage] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    try { const result = await getSupabase()?.auth.signOut(); if (result?.error) throw result.error; setMessage("You’ve been signed out."); }
    catch { setMessage("Couldn’t sign out. Please try again."); }
    finally { setSigningOut(false); }
  }
  return <div className="page-content"><PageHeading eyebrow="A WORKSPACE THAT FEELS LIKE YOU" title="Make yourself at home." text="Your profile, your preferences, your next chapter."/><div className="settings-layout"><section className="settings-main"><div className="section-heading"><h2>Your profile</h2><span className="eyebrow">{session ? "CONNECTED TO YOUR ACCOUNT" : "SIGN IN TO CONNECT"}</span></div><ProfilePanel/></section><aside className="settings-aside"><section><h3>Appearance</h3><p>Find a little comfort in your workspace.</p><Button variant="outline" onClick={toggleTheme}>Use {theme === "light" ? "dark" : "light"} theme</Button><small>Saved on this device.</small></section><section><h3>Sample workspace</h3><p>Saved opportunities, applications, and projects are demo data stored in this browser.</p><Button variant="outline" onClick={() => { resetDemo(); setMessage("Sample workspace reset."); }}>Reset sample data</Button></section><section><h3>Your account</h3><p>{session?.user.email || "You’re exploring the demo workspace."}</p>{session ? <Button variant="outline" onClick={signOut} disabled={signingOut}><LogOut size={15}/>{signingOut ? "Signing out…" : "Sign out"}</Button> : <Button asChild variant="outline"><Link href="/auth">Sign in</Link></Button>}</section><p role="status" className="fine-print">{message}</p></aside></div></div>;
}
