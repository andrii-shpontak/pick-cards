import type { CSSProperties, ReactNode } from 'react';
import { readableTextColor } from '../lib/color';
import { initials } from '../lib/initials';
import { useCoverUrl } from '../state/covers';
import styles from './CardFace.module.css';

interface CardFaceProps {
  color: string;
  coverImageId?: string;
  coverSrc?: string | null;
  className?: string;
  children?: ReactNode;
}

export function CardFace({ color, coverImageId, coverSrc, className, children }: CardFaceProps) {
  const storedUrl = useCoverUrl(coverSrc ? undefined : coverImageId);
  const coverUrl = coverSrc ?? storedUrl;
  const style: CSSProperties = {
    backgroundColor: color,
    color: coverUrl ? '#ffffff' : readableTextColor(color),
    ...(coverUrl
      ? {
          backgroundImage: `linear-gradient(transparent 45%, rgba(0, 0, 0, 0.6)), url("${coverUrl}")`,
        }
      : null),
  };
  const classes = [styles.face, coverUrl ? styles.cover : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} style={style}>
      {children}
    </div>
  );
}

interface CardAvatarProps {
  name: string;
  color: string;
  coverImageId?: string;
}

export function CardAvatar({ name, color, coverImageId }: CardAvatarProps) {
  const coverUrl = useCoverUrl(coverImageId);
  return (
    <CardFace color={color} coverImageId={coverImageId} className={styles.avatar}>
      {coverUrl ? null : initials(name)}
    </CardFace>
  );
}
