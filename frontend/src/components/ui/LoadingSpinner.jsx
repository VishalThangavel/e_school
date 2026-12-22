export default function LoadingSpinner({ label = 'Loading workspace data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-gutter-sm text-on-surface-variant">
      <div className="w-8 h-8 rounded-full border-2 border-primary-container border-t-primary animate-spin" />
      <span className="font-label text-label-md">{label}</span>
    </div>
  );
}
