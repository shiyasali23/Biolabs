"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { authenticate, googleReady, readGoogleReturn, startGoogle } from "@/lib/auth-api";
import { useUser } from "@/contexts/userContext";
import { useRecord } from "@/contexts/recordContext";

const safeNext = (next) => next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/workspace/analytics";

// Hidden on the live site until the Google client ID is set.
export function GoogleButton({ next, onError }) {
  if (!googleReady && process.env.NODE_ENV === "production") return null;
  return (
    <button type="button" className="bio-google" aria-label="Continue with Google" title="Continue with Google" onClick={() => googleReady ? startGoogle(next ?? new URLSearchParams(window.location.search).get("next")) : onError?.("Google sign in is not connected yet.")}>
      <span><svg viewBox="0 0 48 48" width="19" height="19" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg></span>
    </button>
  );
}

export default function AuthComponent({ signUp = false }) {
  const router = useRouter();
  const [showPassword,setShowPassword] = useState(false);
  const { handleAuthResponse } = useUser();
  const { resetRecords } = useRecord();
  const [isSignUp, setIsSignUp] = useState(signUp);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [inputFields, setInputFields] = useState({ password: "", email: "", first_name: "", last_name: "", gender: "" });

  const [google, setGoogle] = useState(null); // Google's answer while we ask a new user for their gender

  const finish = async ({ data, message: responseMessage }, next) => {
    if (responseMessage) setMessage(responseMessage);
    else if (data) { resetRecords(); await handleAuthResponse(data); router.push(safeNext(next)); }
    setLoading(false);
  };
  const googleSignIn = async (answer, gender) => {
    setMessage(""); setLoading(true);
    const result = await authenticate({ id_token: answer.id_token, nonce: answer.nonce, gender }, "google");
    if (result.data?.needs_gender) { setGoogle(answer); setLoading(false); return; }
    setGoogle(null);
    await finish(result, answer.next);
  };
  useEffect(() => {
    const answer = readGoogleReturn();
    if (answer?.id_token) googleSignIn(answer); else if (answer?.error) setMessage(answer.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (field, value) => setInputFields((current) => ({ ...current, [field]: value }));
  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    const required = isSignUp ? Object.values(inputFields) : [inputFields.email, inputFields.password];
    if (required.some((value) => !String(value).trim())) { setMessage(isSignUp ? "Complete every field to create your account." : "Enter your email and password."); return; }
    setLoading(true);
    await finish(await authenticate(inputFields, isSignUp ? "signup" : "authenticate"), new URLSearchParams(window.location.search).get("next"));
  };

  if (google) return (
    <section className="bio-panel w-full max-w-[460px] rounded-[var(--r-l)] p-5 text-center sm:p-9" aria-labelledby="auth-title">
      <h1 id="auth-title" className="bio-heading">One Last Step</h1>
      <p className="bio-body mt-2">Healthy ranges depend on your gender.</p>
      <div className="mt-6 grid grid-cols-2 gap-2">{["female", "male"].map((gender) => <button key={gender} type="button" className="bio-button-primary capitalize" disabled={loading} onClick={() => googleSignIn(google, gender)}>{gender}</button>)}</div>
    </section>
  );

  return (
    <section className="bio-panel w-full max-w-[460px] !rounded-[var(--r-l)] p-5 sm:p-9" aria-labelledby="auth-title">
      <div className="mb-7"><span className="mb-5 grid h-11 w-11 place-items-center rounded-full bg-[var(--aqua)] text-[var(--teal)]"><LockKeyhole size={20} aria-hidden="true" /></span><div><h1 id="auth-title" className="bio-heading">{isSignUp ? "Create Your Account" : "Welcome Back"}</h1><p className="bio-body mt-1.5">{isSignUp ? "Set up a secure Biolabs profile." : "Sign in to access your clinical workspace."}</p></div></div>
      {message && <div role="alert" className="bio-message is-bad mb-5">{message}</div>}
      <form className="space-y-4" onSubmit={handleSubmit}>
        {isSignUp && <div className="grid gap-4 sm:grid-cols-2"><label><span className="bio-label">First name</span><input className="bio-input" autoComplete="given-name" value={inputFields.first_name} onChange={(e) => change("first_name", e.target.value)} /></label><label><span className="bio-label">Last name</span><input className="bio-input" autoComplete="family-name" value={inputFields.last_name} onChange={(e) => change("last_name", e.target.value)} /></label></div>}
        <label className="block"><span className="bio-label">Email address</span><input className="bio-input" required type="email" autoComplete="email" value={inputFields.email} onChange={(e) => change("email", e.target.value)} /></label>
        <label className="block"><span className="bio-label">Password</span><input className="bio-input" required type={showPassword ? "text" : "password"} autoComplete={isSignUp ? "new-password" : "current-password"} value={inputFields.password} onChange={(e) => change("password", e.target.value)} /></label>
        <button type="button" className="!mt-1 min-h-11 text-sm font-medium underline underline-offset-4" aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}>{showPassword ? "Hide password" : "Show password"}</button>
        {isSignUp && <label className="block"><span className="bio-label">Gender</span><select className="bio-input" value={inputFields.gender} onChange={(e) => change("gender", e.target.value)}><option value="">Select an option</option><option value="male">Male</option><option value="female">Female</option></select></label>}
        <div className="bio-sign-in"><button className="bio-button-primary" type="submit" disabled={loading}>{loading ? <><Loader2 className="animate-spin" size={18} /> Processing</> : <>{isSignUp ? <CheckCircle2 size={18} /> : null}{isSignUp ? "Create account" : "Sign in"}</>}</button><GoogleButton onError={setMessage} /></div>
      </form>
      <p className="mt-4 text-center text-sm text-[var(--ink-2)]">{isSignUp ? "Already have an account?" : "New to Biolabs?"} <button type="button" className="ml-1 min-h-11 font-medium text-[var(--teal)] underline underline-offset-4" onClick={() => { setIsSignUp((value) => !value); setMessage(""); }}>{isSignUp ? "Sign in" : "Create an account"}</button></p>
    </section>
  );
}
