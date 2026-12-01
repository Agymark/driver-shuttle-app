import { useEffect } from 'react';
import { navigate, rememberReturn, useRoute } from './hooks/useRoute';
import { AssignmentsScreen } from './screens/AssignmentsScreen';
import { DetailScreen } from './screens/DetailScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { TripsScreen } from './screens/TripsScreen';
import { StyleguideScreen } from './screens/StyleguideScreen';
import { useStore } from './state/store';
import { DemoAutoplay } from './demo/Autoplay';

export function App() {
  const { state } = useStore();
  const route = useRoute();
  const signedIn = state.session !== null;

  // Route guard. The style guide is reachable signed in or out.
  useEffect(() => {
    if (route.name === 'styleguide') return;
    if (!signedIn && route.name !== 'login') {
      rememberReturn(route);
      navigate({ name: 'login' }, { replace: true });
    } else if (signedIn && (route.name === 'login' || window.location.hash === ''))
      navigate({ name: 'list' }, { replace: true });
  }, [signedIn, route]);

  const screen = (() => {
    if (route.name === 'styleguide') return <StyleguideScreen />;
    if (!signedIn) return <LoginScreen />;
    if (route.name === 'detail') return <DetailScreen id={route.id} />;
    if (route.name === 'login') return null;
    if (route.name === 'profile') return <ProfileScreen />;
    if (route.name === 'trips') return <TripsScreen />;
    return <AssignmentsScreen />;
  })();

  // Keyed wrapper: each screen change replays the entrance animation.
  const pageKey = !signedIn ? 'login' : route.name === 'detail' ? `detail-${route.id}` : route.name;
  return (
    <>
      <div className="page" key={pageKey} data-page={route.name}>
        {screen}
      </div>
      {signedIn && <DemoAutoplay />}
    </>
  );
}
