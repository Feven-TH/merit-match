"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, ArrowUpRight, Sprout, Eye, EyeOff } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { Wordmark, ThemeToggle } from "./shell";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useApp } from "./providers";
const schema = z.object({ email: z.email("Enter a valid email address."), password: z.string().min(8, "Use at least 8 characters.").max(128) });
type AuthValues = z.infer<typeof schema>;
export function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const { session } = useApp();
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AuthValues>({ resolver: zodResolver(schema) });
  async function submit(values: AuthValues) {
    setError(""); setMessage("");
    const supabase = getSupabase();
    if (!supabase) { setError("Sign-in isn’t configured in this environment. You can explore the sample workspace below."); return; }
    try {
      const result = mode === "signup" ? await supabase.auth.signUp({ ...values, options: { emailRedirectTo: `${window.location.origin}/auth` } }) : await supabase.auth.signInWithPassword(values);
      if (result.error) { setError(mode === "signin" ? "We couldn’t sign you in. Check your email and password, then try again." : "We couldn’t create your account. Check your details or try signing in."); return; }
      if (result.data.session) router.push(mode === "signup" ? "/onboarding" : "/");
      else setMessage("Check your inbox to confirm your email, then return here to sign in.");
    } catch { setError("We couldn’t connect to sign-in. Please try again."); }
  }
  return <main className="auth-page"><section className="auth-story"><Link href="/" aria-label="Merit Match home"><Wordmark/></Link><div className="auth-story-copy"><span className="eyebrow">GROW INTO WHAT’S NEXT</span><h1>Good things begin<br/>with a little<br/><em>possibility.</em></h1><p>A thoughtful space for your ambitions.<br/>Find opportunities. Build confidence.<br/>Take the next step, your way.</p><div className="auth-botanical" aria-hidden="true"><Sprout size={136} strokeWidth={0.6}/></div></div><p className="auth-story-footer">Made for the journey, not just the destination.</p></section><section className="auth-main"><div className="auth-top"><Link href="/discover">Explore the demo <ArrowUpRight size={14}/></Link><ThemeToggle/></div><div className="auth-form-wrap"><span className="eyebrow">{mode === "signin" ? "RIGHT WHERE YOU LEFT OFF" : "A NEW CHAPTER"}</span><h2>{mode === "signin" ? "Welcome back." : "A little closer to your future."}</h2><p>{mode === "signin" ? "Your next chapter is waiting for you." : "Create an account and make room for possibility."}</p>{session && <p className="form-success">You’re already signed in. <Link href="/">Go to your workspace →</Link></p>}
    <div className="auth-mode"><button className={mode === "signin" ? "selected" : ""} onClick={() => { setMode("signin"); setError(""); setMessage(""); }}>Sign in</button><button className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Create account</button></div>
    {!configured && <p className="config-note">Account sign-in isn’t configured yet. The sample workspace is open to explore.</p>}
    <form onSubmit={handleSubmit(submit)} noValidate><div className="field"><label htmlFor="email">Email address</label><Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} aria-invalid={!!errors.email} aria-describedby="email-error"/><span id="email-error" className="field-error">{errors.email?.message}</span></div><div className="field"><label htmlFor="password">Password</label><div className="password-input"><Input id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder="At least 8 characters" {...register("password")} aria-invalid={!!errors.password} aria-describedby="password-error"/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><span id="password-error" className="field-error">{errors.password?.message}</span></div>{error && <p role="alert" className="form-alert">{error}</p>}{message && <p role="status" className="form-success">{message}</p>}<Button className="auth-submit" type="submit" disabled={isSubmitting || !configured}>{isSubmitting ? "One moment…" : mode === "signin" ? "Sign in to your workspace" : "Create your account"}<ArrowRight size={16}/></Button></form><div className="auth-divider"><span>or take a look around</span></div><Button asChild variant="outline" className="auth-submit"><Link href="/">Explore the sample workspace <ArrowUpRight size={15}/></Link></Button><p className="auth-fine">A quieter way to find your next opportunity.</p></div><p className="auth-main-footer">© Merit Match · Built with intention.</p></section></main>;
}
