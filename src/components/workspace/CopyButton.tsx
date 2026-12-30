import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  size?: 'sm' | 'xs';
}

export function CopyButton({ value, label = 'Copy', className = '', size = 'sm' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback ignored in restricted contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border font-medium transition-colors sm:min-h-0 ${
        size === 'xs' ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
      } ${
        copied
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'border-border-subtle bg-inset text-fg-secondary hover:border-cyan-500/45 hover:text-fg'
      } ${className}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}
