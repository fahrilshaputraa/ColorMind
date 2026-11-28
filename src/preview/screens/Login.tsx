import { Eye, Quote } from 'lucide-react';
import { Alert, Button, Field, LogoMark } from '../ui.tsx';
import { ICON } from '../icon.ts';

export function Login({ name }: { name: string }) {
  return (
    <div className="grid min-h-screen bg-canvas text-text lg:grid-cols-2">
      <main className="flex flex-col justify-between px-6 py-8 sm:px-12">
        <LogoMark name={name} />
        <div className="mx-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-text-muted">Sign in to pick up where you left off.</p>

          <form className="mt-8 space-y-5" onSubmit={(e) => e.preventDefault()}>
            <Field label="Work email" htmlFor="pv-email">
              <input id="pv-email" className="pv-input" type="email" placeholder="you@company.com" autoComplete="off" />
            </Field>
            <Field label="Password" htmlFor="pv-pass">
              <div className="relative">
                <input id="pv-pass" className="pv-input pr-10" type="password" defaultValue="correct horse" autoComplete="off" />
                <button type="button" aria-label="Show password" className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-input text-text-muted hover:text-text">
                  <Eye className="size-4" {...ICON} />
                </button>
              </div>
            </Field>
            <div className="flex items-center justify-between text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" defaultChecked className="size-4 accent-primary" />
                Keep me signed in
              </label>
              <a href="#reset" className="pv-link">Forgot password?</a>
            </div>
            <Button size="lg" block type="submit">Sign in</Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-text-muted" role="separator">
            <span className="h-px flex-1 bg-border/40" />or<span className="h-px flex-1 bg-border/40" />
          </div>
          <Button size="lg" variant="secondary" block>Continue with single sign-on</Button>
          <div className="mt-6"><Alert tone="info" title="New here?">Create a workspace in a minute, no card needed.</Alert></div>
        </div>
        <p className="text-sm text-text-muted">Don&apos;t have an account? <a href="#signup" className="pv-link">Create one</a></p>
      </main>

      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-on-primary lg:flex">
        <Quote className="size-10 opacity-80" aria-hidden {...ICON} />
        <div>
          <p className="font-heading text-3xl leading-snug font-medium">&ldquo;We replaced three spreadsheets and a weekly meeting with one page everybody actually reads.&rdquo;</p>
          <div className="mt-8 flex items-center gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-full bg-accent font-semibold text-on-accent" aria-hidden>MR</span>
            <div><p className="font-medium">Maya Rivera</p><p className="text-sm opacity-90">Head of Operations, Lantern</p></div>
          </div>
        </div>
      </aside>
    </div>
  );
}
