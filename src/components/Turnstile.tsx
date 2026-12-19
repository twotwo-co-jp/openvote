import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void; 'expired-callback': () => void }) => string;
      remove: (id: string) => void;
    };
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Renders the Turnstile widget when a site key is configured; otherwise renders nothing. */
export default function Turnstile({ siteKey, onToken }: { siteKey?: string; onToken: (t: string | undefined) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey || !box.current) return;
    const el = box.current;
    let widget: string | undefined;
    const mount = () => {
      if (window.turnstile && !widget) {
        widget = window.turnstile.render(el, { sitekey: siteKey, callback: (t) => onToken(t), 'expired-callback': () => onToken(undefined) });
      }
    };
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    if (window.turnstile) mount();
    else s.addEventListener('load', mount);
    return () => {
      s?.removeEventListener('load', mount);
      if (widget) window.turnstile?.remove(widget);
    };
  }, [siteKey, onToken]);
  return siteKey ? <div ref={box} /> : null;
}
