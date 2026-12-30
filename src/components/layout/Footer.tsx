import { Github, Linkedin, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-14 border-t border-border-subtle bg-canvas transition-colors duration-150">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-fg-secondary">
            Designed &amp; built by{' '}
            <span className="font-semibold text-fg">B. K. Vihanga Ashinsa</span>
            <span className="mx-1.5 text-fg-muted">·</span>
            <a
              href="https://nexusbkv.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-cyan-600 underline-offset-4 transition-colors hover:text-cyan-500 hover:underline dark:text-cyan-400 dark:hover:text-cyan-300"
            >
              NexusBKV Labs
            </a>
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            100% browser-based · Zero tracking · Zero uploads
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://github.com/bkvihanga"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary transition-colors hover:border-cyan-500/45 hover:bg-surface-hover hover:text-fg"
          >
            <Github className="h-4 w-4" />
            GitHub
          </a>
          {/* Replace with your LinkedIn profile URL */}
          <a
            href="https://linkedin.com/in/your-profile"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary transition-colors hover:border-emerald-500/45 hover:bg-surface-hover hover:text-fg"
          >
            <Linkedin className="h-4 w-4" />
            LinkedIn
          </a>
        </div>
      </div>
    </footer>
  );
}
