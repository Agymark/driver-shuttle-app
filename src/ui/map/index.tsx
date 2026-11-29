import '../../styles/map.css';
import { lazy, Suspense, type ComponentProps } from 'react';

/** The map library is large, so it loads on demand; login and lists stay fast. */
const MapViewImpl = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));

type Props = ComponentProps<typeof MapViewImpl>;

export function MapView(props: Props) {
  return (
    <Suspense fallback={<div className={`lmap lmap--${props.mode}`} aria-hidden="true" />}>
      <MapViewImpl {...props} />
    </Suspense>
  );
}
