import { useState } from 'react';
import { photoUrl, type PhotoKey } from '../content/photos';

/** Decorative photo with a quiet fallback (empty alt: it carries no information). */
export function Photo({ name, className }: { name: PhotoKey; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={['photo', className].filter(Boolean).join(' ')}>
      {!failed && <img src={photoUrl(name)} alt="" decoding="async" onError={() => setFailed(true)} />}
    </div>
  );
}
