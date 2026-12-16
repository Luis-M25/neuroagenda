import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  actionsBelow?: boolean;
}

export function PageHeader({ title, description, actions, actionsBelow = false }: PageHeaderProps) {
  return (
    <header className={cn('mb-5 flex items-start gap-x-6 gap-y-3 sm:mb-6',
      actionsBelow ? 'flex-col' : 'flex-wrap justify-between',
    )}>
      <div className={cn('min-w-0', !actionsBelow && 'flex-[1_1_16rem]')}>
        <h1 className="wrap-break-word text-xl font-bold tracking-tight text-neutral-900 sm:text-2xl">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-neutral-600">{description}</p>
        )}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
