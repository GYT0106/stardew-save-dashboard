import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Panel({ title, extra, children, className }: PanelProps) {
  return (
    <section className={`panel${className ? ` ${className}` : ''}`}>
      <h3 className="panel-title">
        <span>{title}</span>
        {extra ? <small>{extra}</small> : null}
      </h3>
      <div className="panel-body">{children}</div>
    </section>
  );
}
