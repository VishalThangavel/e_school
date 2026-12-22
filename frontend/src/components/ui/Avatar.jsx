const roleBg = {
  admin: 'bg-primary-container text-primary',
  teacher: 'bg-secondary-container text-secondary',
  student: 'bg-success-container text-success',
};

export default function Avatar({ name = 'User', role = 'student', size = 'md' }) {
  const initials = name
    .replace(/^(Dr\.|Prof\.|Ms\.|Mr\.)\s+/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const sizeClass = size === 'sm' ? 'w-8 h-8 text-label-sm' : 'w-9 h-9 text-label-md';

  return (
    <span
      className={`${sizeClass} rounded-full font-headline font-semibold flex items-center justify-center border border-outline-variant shrink-0 ${
        roleBg[role] || roleBg.student
      }`}
      aria-hidden="true"
    >
      {initials || 'U'}
    </span>
  );
}
