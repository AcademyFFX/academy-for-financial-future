"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase";

export default function AdminMfaEnrollment() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [factor, setFactor] = useState<{id:string; qr:string; userId:string} | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  async function run(verify: boolean) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const client = createClient();
      const {data: {user}, error} = await client.auth.getUser();
      if (error || !user) throw new Error();
      const response = await fetch("/api/auth/admin-status", {cache:"no-store"});
      const status = await response.json();
      if (!response.ok || status.mfaEligible !== true || status.userId !== user.id) throw new Error();
      if (verify) {
        if (!factor || factor.userId !== user.id || !/^[0-9]{6}$/.test(code)) throw new Error();
        const result = await client.auth.mfa.challengeAndVerify({factorId:factor.id, code});
        if (result.error) throw new Error();
        setFactor(null);
        setCode("");
        const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        const confirmed = await client.auth.getUser();
        if (assurance.error || assurance.data?.currentLevel !== "aal2" || confirmed.error || confirmed.data.user?.id !== user.id) throw new Error();
        const server = await fetch("/api/auth/admin-status", {cache:"no-store"});
        const verified = await server.json();
        if (!server.ok || verified.authorized !== true || verified.mfaVerified !== true || verified.userId !== user.id) throw new Error();
        window.location.replace("/admin");
      } else {
        const listed = await client.auth.mfa.listFactors();
        if (listed.error || !listed.data) throw new Error();
        if (listed.data.all.some(f => f.status === "verified")) {
          setMessage("A verified factor already exists. Use the MFA challenge workflow.");
          return;
        }
        if (listed.data.all.some(f => f.status === "unverified")) {
          setMessage("An unfinished enrollment exists. Contact authorized support before restarting.");
          return;
        }
        const enrolled = await client.auth.mfa.enroll({factorType:"totp", friendlyName:"AFF University"});
        if (enrolled.error || !enrolled.data || enrolled.data.type !== "totp") throw new Error();
        const qr = enrolled.data.totp.qr_code;
        if (!qr.startsWith("data:image/svg+xml;")) throw new Error();
        setFactor({id:enrolled.data.id, qr, userId:user.id});
      }
    } catch {
      setMessage("Unable to complete this step. Check your session or verification code and retry.");
    } finally {
      setCode("");
      busy.current = false;
      setPending(false);
    }
  }
  return <main className="mx-auto max-w-lg space-y-5 p-8">
    <h1 className="text-2xl font-bold">AFF University — Authenticator enrollment</h1>
    <p>Use a trusted authenticator app. Never share the QR code or verification code.</p>
    {!factor && <button disabled={pending} onClick={()=>void run(false)}>Register authenticator</button>}
    {factor && <section className="space-y-4">
      {/* Render the provider QR as an image, never inline SVG markup. */}
      <img src={factor.qr} alt="Private authenticator enrollment QR code" width={220} height={220}/>
      <label htmlFor="mfa-code">Six-digit authenticator code</label>
      <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} />
      <button disabled={pending || !/^[0-9]{6}$/.test(code)} onClick={()=>void run(true)}>Verify authenticator</button>
    </section>}
    <p role="status">{message}</p>
    <a href="/admin/mfa-enrollment">Enrollment</a>{" · "}<a href="/admin/mfa-challenge">Verification</a>{" · "}<a href="/admin">Dashboard</a>
  </main>;
}
