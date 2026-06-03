import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function PanelHeader({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  return (
    <div className="panel-header">
      <div className="panel-title">
        <Icon size={18} aria-hidden="true" />
        <h2>{title}</h2>
      </div>
      <span>{detail}</span>
    </div>
  );
}

export function StructuredList({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="structured-list">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || '暂无'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'positive' | 'warn';
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
