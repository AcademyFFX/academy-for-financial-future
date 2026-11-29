"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase";

export default function AdminMfaChallenge() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [factors, setFactors] = useState<{id:string; label:string}[]>([]);
  const [owner, setOwner] = useState("");
  const [selected, setSelected] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  async function run(verify: boolean) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const client = createClient();
      const {data:{user},error} = await client.auth.getUser();
      if (error || !user) throw new Error();
      const response = await fetch("/api/auth/admin-status",{cache:"no-store"});
      const status = await response.json();
      if (!response.ok || status.mfaEligible !== true || status.userId !== user.id) throw new Error();
      const listed = await client.auth.mfa.listFactors();
      if (listed.error || !listed.data) throw new Error();
      const eligible = listed.data.totp.filter(f=>f.status==="verified");
      if (!verify) {
        setOwner(user.id);
        setFactors(eligible.map((f,i)=>({id:f.id,label:"Authenticator "+(i+1)})));
        setSelected(eligible[0]?.id ?? "");
        if (!eligible.length) {
          if (listed.data.all.length === 0) { window.location.replace("/admin/mfa-enrollment"); return; }
          setMessage("No verified TOTP authenticator. Authorized recovery is required.");
        }
        return;
      }
      if (owner !== user.id || !eligible.some(f=>f.id===selected) || !/^[0-9]{6}$/.test(code)) throw new Error();
      const result = await client.auth.mfa.challengeAndVerify({factorId:selected,code});
      if (result.error) throw new Error();
      const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      const confirmed = await client.auth.getUser();
      if (assurance.error || assurance.data?.currentLevel !== "aal2" || confirmed.error || confirmed.data.user?.id !== owner) throw new Error();
      setFactors([]);
      setSelected("");
      const server = await fetch("/api/auth/admin-status", {cache:"no-store"});
      const verified = await server.json();
      if (!server.ok || verified.authorized !== true || verified.mfaVerified !== true || verified.userId !== owner) throw new Error();
      window.location.replace("/admin");
    } catch {
      setMessage("Unable to verify this request. Check your session and authenticator, then retry.");
    } finally {
      setCode("");
      busy.current = false;
      setPending(false);
    }
  }
  return <main className="mx-auto max-w-lg space-y-5 p-8">
    <h1 className="text-2xl font-bold">AFF University — Administrator verification</h1>
    <p>Enter the current code from your registered authenticator. Never share your code.</p>
    <button disabled={pending} onClick={()=>void run(false)}>Load registered authenticators</button>
    {factors.length>0 && <form className="space-y-4" onSubmit={e=>{e.preventDefault();void run(true);}}>
      <label htmlFor="factor">Authenticator</label>
      <select id="factor" disabled={pending} value={selected} onChange={e=>setSelected(e.target.value)}>
        {factors.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
      <label htmlFor="code">Six-digit code</label>
      <input id="code" disabled={pending} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/>
      <button type="submit" disabled={pending || !selected || !/^[0-9]{6}$/.test(code)}>Verify authenticator</button>
    </form>}
    <p role="status">{message}</p>
    <a href="/admin/mfa-enrollment">Enrollment</a>{" · "}<a href="/admin/mfa-challenge">Verification</a>{" · "}<a href="/admin">Dashboard</a>
  </main>;
}
