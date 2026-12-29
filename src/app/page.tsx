"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, Eye, EyeOff, LockKeyhole, Radio, ShieldCheck, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchJson, HttpError } from "@/lib/client-api";
import type { SessionUser } from "@/lib/types";

interface MeResponse {
  user: SessionUser;
}

export default function SignInPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("admin@demo.local");
  const [password, setPassword] = useState("admin123!");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const me = useQuery({
    queryKey: ["session"],
    queryFn: () => fetchJson<MeResponse>("/api/auth/me"),
    retry: false,
  });
  const expired = me.error instanceof HttpError && me.error.message.startsWith("Your session has expired");
  useEffect(() => {
    if (me.data?.user) router.replace("/dashboard");
  }, [me.data, router]);

  const login = useMutation({
    mutationFn: () => fetchJson<MeResponse>("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
    onSuccess: (result) => {
      queryClient.setQueryData(["session"], result);
      router.replace("/dashboard");
    },
    onError: (error) => setErrorMessage(error instanceof Error ? error.message : "Unable to sign in."),
  });

  function chooseAccount(role: "admin" | "viewer") {
    setEmail(role === "admin" ? "admin@demo.local" : "viewer@demo.local");
    setPassword(role === "admin" ? "admin123!" : "viewer123!");
    setErrorMessage("");
  }

  return (
    <main className="login-shell">
      <section className="login-story">
        <div className="brand brand-light"><span className="brand-mark"><Radio size={19} /></span> relay<span className="brand-dot">.</span></div>
        <div className="story-content">
          <div className="eyebrow"><span className="pulse-dot" /> OPERATIONS CONTROL CENTER</div>
          <h1>Every request.<br />Right on <span>track.</span></h1>
          <p>One clear view of your field operations — from first request to final delivery.</p>
          <div className="story-stats">
            <div><strong>24<span>/7</span></strong><small>Live visibility</small></div>
            <div><strong>06</strong><small>Field providers</small></div>
            <div><strong>99<span>%</span></strong><small>Operational clarity</small></div>
          </div>
        </div>
        <div className="story-footer"><ShieldCheck size={15} /> Secure operations workspace <span>•</span> Demo environment</div>
      </section>

      <section className="login-side">
        <div className="login-topnote"><span>NEW TO RELAY?</span><a href="#demo-access">Explore demo access <ArrowRight size={14} /></a></div>
        <div className="login-card">
          <div className="login-icon"><LockKeyhole size={21} /></div>
          <p className="section-kicker">WELCOME BACK</p>
          <h2>Sign in to your workspace</h2>
          <p className="login-subtitle">Use one of the seeded demo accounts to continue.</p>

          <div className="role-switch" aria-label="Choose demo role">
            <button type="button" className={email.startsWith("admin") ? "selected" : ""} onClick={() => chooseAccount("admin")}><BadgeCheck size={15} /> Operations Admin</button>
            <button type="button" className={email.startsWith("viewer") ? "selected" : ""} onClick={() => chooseAccount("viewer")}><Eye size={15} /> Read-only</button>
          </div>

          <form onSubmit={(event) => { event.preventDefault(); setErrorMessage(""); login.mutate(); }}>
            <label htmlFor="email">Work email</label>
            <input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <div className="label-row"><label htmlFor="password">Password</label><span>DEMO ACCESS</span></div>
            <div className="password-wrap">
              <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
            {(errorMessage || (expired && !me.isPending)) && <div className="form-error" role="alert">{errorMessage || "Your previous session expired. Please sign in again."}</div>}
            <button className="sign-in-button" type="submit" disabled={login.isPending}>
              {login.isPending ? "Signing in…" : "Continue to dashboard"} <ArrowRight size={16} />
            </button>
          </form>

          <div className="demo-access" id="demo-access">
            <div className="demo-divider"><span /> <small>SEEDED TEST ACCOUNTS</small> <span /></div>
            <div className="demo-row"><div className="demo-role"><span className="role-avatar admin-avatar">AM</span><div><strong>Operations Admin</strong><small>Full dashboard access</small></div></div><code>admin123!</code></div>
            <div className="demo-row"><div className="demo-role"><span className="role-avatar viewer-avatar">RL</span><div><strong>Read-only Viewer</strong><small>View-only permissions</small></div></div><code>viewer123!</code></div>
          </div>
          <div className="login-foot"><LockKeyhole size={13} /> Protected demo session <span>·</span> No real customer data</div>
        </div>
        <p className="login-side-foot"><Truck size={15} /> Service operations, in sync.</p>
      </section>
    </main>
  );
}
