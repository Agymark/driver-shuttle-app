import { useState, type ReactNode } from 'react';
import { photoUrl, type PhotoKey } from '../content/photos';

interface Props {
  name: PhotoKey;
  className?: string;
  /** Content laid over the photo (text sits on a dark gradient). */
  children?: ReactNode;
  /** Darkness of the bottom gradient behind overlay text. */
  shade?: 'none' | 'soft' | 'strong';
}

/** A decorative photo with a quiet fallback. Alt text is empty on purpose: it carries no information. */
export function Photo({ name, className, children, shade = 'soft' }: Props) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={['photo', className].filter(Boolean).join(' ')} data-shade={shade}>
      {!failed && <img key={name} src={photoUrl(name)} alt="" loading="eager" decoding="async" onError={() => setFailed(true)} />}
      {children}
    </div>
  );
}
