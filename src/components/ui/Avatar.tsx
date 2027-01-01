import { getInitials } from '../../utils/id';

interface AvatarProps {
  name: string;
  color?: string;
  photoURL?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
};

export function Avatar({ name, color = '#0f766e', photoURL, size = 'md', className = '' }: AvatarProps) {
  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 ring-2 ring-white dark:ring-slate-900 ${className}`}
      />
    );
  }
  return (
    <div
      style={{ backgroundColor: color }}
      className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-semibold text-white shrink-0 select-none ring-2 ring-white dark:ring-slate-900 ${className}`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
}
