import { useEffect, useState } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { getUserInitials } from '@/lib/userInitials';
import { cn } from '@/lib/cn';

const avatarVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#EBF1F6] font-mono font-bold text-[#112B44] select-none',
  {
    variants: {
      size: {
        sm: 'h-6 w-6 rounded-md text-[11px]',
        md: 'h-8 w-8 rounded-lg text-[12px]',
        lg: 'h-20 w-20 rounded-2xl text-2xl',
      },
    },
    defaultVariants: {
      size: 'sm',
    },
  },
);

export interface UserAvatarProps extends VariantProps<typeof avatarVariants> {
  name?: string | null;
  avatarUrl?: string | null;
  className?: string;
  alt?: string;
}

export function UserAvatar({
  name,
  avatarUrl,
  size,
  className,
  alt,
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const initials = getUserInitials(name);

  return (
    <span className={cn(avatarVariants({ size }), className)}>
      {avatarUrl && !imgFailed ? (
        <img
          src={avatarUrl}
          alt={alt ?? `Foto profil ${name ?? 'pengguna'}`}
          onError={() => setImgFailed(true)}
          className="block h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
