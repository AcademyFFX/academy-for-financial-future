"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { billingPlans } from "@/lib/billing";
import { validateRegistration } from "@/lib/registration-validation";
import { createClient } from "@/lib/supabase";

const initialForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  country: "",
  membership_plan: "Free Trial",
  password: "",
  confirm_password: ""
};


export function StudentRegistrationForm() {
  const router = useRouter();
  const busy = useRef(false);
  const [resume, setResume] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("Complete the registration form to create your student account.");

  function updateField(name: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const fields = validateRegistration({first_name:form.first_name,last_name:form.last_name,phone:form.phone,country:form.country,membership_plan:form.membership_plan});
    if (!fields) { setMessage("Please check your registration details."); return; }
    if (!resume && form.password !== form.confirm_password) {
      setMessage("Passwords must match."); return;
    }
    busy.current = true;
    setSubmitting(true);
    try {
      const supabase = createClient();
      if (!resume) {
        const existing = await supabase.auth.getUser();
        if (existing.data.user) {
          setResume(true);
          setMessage("An account is already signed in. Confirm your details and choose Finish registration, or sign out to register another account.");
          return;
        }
        const {data,error} = await supabase.auth.signUp({email:form.email.trim().toLowerCase(),password:form.password});
        setForm(current=>({...current,password:"",confirm_password:""}));
        if (error || !data.session) {
          setResume(true);
          setMessage("If your account is eligible, confirm your email, sign in and return here to finish registration. You may need to re-enter your details.");
          return;
        }
        setResume(true);
      }
      const response = await fetch("/api/student/provision", {
        method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(fields)
      });
      if (response.status !== 201) {
        setMessage(response.status===401 || response.status===403 ? "Confirm your email and sign in before finishing registration." : "Registration could not be completed. Please contact AFF support if the issue persists.");
        return;
      }
      setMessage("Registration completed. Redirecting to login...");
      router.push("/login");
    } catch {
      setMessage("Registration could not be completed. Please try again later.");
    } finally {
      setForm(current=>({...current,password:"",confirm_password:""}));
      busy.current=false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="terminal-panel mx-auto grid max-w-3xl gap-5 p-6 shadow-gold">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm text-ink/78">
          First name
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            value={form.first_name}
            onChange={(event) => updateField("first_name", event.target.value)}
            required
          />
        </label>
        <label className="grid gap-2 text-sm text-ink/78">
          Last name
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            value={form.last_name}
            onChange={(event) => updateField("last_name", event.target.value)}
            required
          />
        </label>
      </div>

      {!resume && <label className="grid gap-2 text-sm text-ink/78">
        Email
        <input
          className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
          type="email"
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
          required
        />
      </label>}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm text-ink/78">
          Phone
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            type="tel"
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            required
          />
        </label>
        <label className="grid gap-2 text-sm text-ink/78">
          Country
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            value={form.country}
            onChange={(event) => updateField("country", event.target.value)}
            required
          />
        </label>
      </div>

      <label className="grid gap-2 text-sm text-ink/78">
        Membership Plan
        <select
          className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
          value={form.membership_plan}
          onChange={(event) => updateField("membership_plan", event.target.value)}
          required
        >
          {billingPlans.map((plan) => (
            <option key={plan.id} value={plan.name}>{plan.name}</option>
          ))}
        </select>
      </label>

      {!resume && <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm text-ink/78">
          Password
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            type="password"
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            required
            minLength={6}
          />
        </label>
        <label className="grid gap-2 text-sm text-ink/78">
          Confirm password
          <input
            className="border border-gold-500/25 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
            type="password"
            value={form.confirm_password}
            onChange={(event) => updateField("confirm_password", event.target.value)}
            required
            minLength={6}
          />
        </label>
      </div>}

      <button type="button" disabled={submitting} onClick={()=>{setResume(!resume);setForm(current=>({...current,password:"",confirm_password:""}));}} className="text-sm text-gold-400">{resume?"Create a new account instead":"Already confirmed and signed in? Finish registration"}</button>
      <button className="bg-gold-500 px-5 py-3 font-bold text-navy-950 disabled:opacity-60" type="submit" disabled={submitting}>
        {submitting ? "Processing..." : resume ? "Finish registration" : "Create Student Account"}
      </button>
      <p className="text-sm text-ink/70">{message}</p>
    </form>
  );
}
