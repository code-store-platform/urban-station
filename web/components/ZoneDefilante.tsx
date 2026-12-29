import type { ReactNode } from 'react';

type Proprietes = { className?: string; nom: string; children: ReactNode };

/** Sans JavaScript, la zone défile au doigt, à la molette ou aux flèches du clavier : elle doit recevoir le focus. */
export function ZoneDefilante({ className, nom, children }: Proprietes) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: une zone qui défile doit être accessible au clavier
    <section className={className} aria-label={nom} tabIndex={0}>
      {children}
    </section>
  );
}
