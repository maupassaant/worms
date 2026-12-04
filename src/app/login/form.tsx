"use client";
import { useActionState, useState } from "react";
import { login } from "@/app/actions";
import { Avatar, Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";

export function LoginForm({ accounts, password }: { accounts: { email: string; name: string; title: string }[]; password: string }) {
  const [state, action, pending] = useActionState(login, {});
  const [email, setEmail] = useState(accounts[0].email);
  return (
    <form action={action} className="mt-8">
            <div className="grid grid-cols-1 gap-1.5">
        {accounts.map((a) => (
          <button key={a.email} type="button" onClick={() => setEmail(a.email)} aria-pressed={email === a.email} className={cn("flex items-center gap-3 rounded-md border px-3 py-2 text-left transition-base", email === a.email ? "border-green bg-green-tint" : "border-line bg-surface hover:border-line-strong")}>
            <Avatar name={a.name} size={28} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-sm font-strong text-ink">{a.name}</span>
              <span className="block text-xs text-ink-2">{a.title}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-2">
        <label className="label" htmlFor="email">Adresse</label>
        <Input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        <label className="label mt-2" htmlFor="password">Mot de passe</label>
        <Input id="password" name="password" type="password" defaultValue={password} autoComplete="current-password" required />
      </div>
      {state?.error && <p className="mt-3 text-sm text-risk" role="alert">{state.error}</p>}
      <Button variant="primary" type="submit" loading={pending} className="mt-5 h-10 w-full">Entrer</Button>
    </form>
  );
}
