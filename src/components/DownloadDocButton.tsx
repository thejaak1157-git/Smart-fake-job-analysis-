import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface DownloadDocButtonProps {
  variant?: 'button' | 'link';
  label?: string;
}

/**
 * Checks /api/docs/status before displaying the Download PDF affordance so
 * users never see a broken download link if the generated PDF is missing.
 */
export function DownloadDocButton({
  variant = 'button',
  label = 'Download PDF',
}: DownloadDocButtonProps) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/docs/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.available) {
          setAvailable(true);
        }
      })
      .catch(() => {
        // Leave hidden if verification check fails
      });
    return () => {
      active = false;
    };
  }, []);

  if (!available) return null;

  if (variant === 'link') {
    return (
      <a
        href="/api/docs/download"
        download="JobShield_Project_Documentation.pdf"
        className="inline-flex items-center gap-1.5 text-[#06B6D4] hover:text-white transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </a>
    );
  }

  return (
    <a
      href="/api/docs/download"
      download="JobShield_Project_Documentation.pdf"
      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 hover:text-white glass-interactive rounded-xl whitespace-nowrap shrink-0"
    >
      <Download className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
