export default function EmptyState({ icon = 'inbox', title, description, action }) {
  return (
    <div className="card-surface p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
      <span className="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]">{icon}</span>
      </span>
      <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
      {description && (
        <p className="font-body text-body-sm text-on-surface-variant max-w-md">{description}</p>
      )}
      {action && <div className="mt-gutter-xs">{action}</div>}
    </div>
  );
}
