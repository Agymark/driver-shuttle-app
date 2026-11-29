import { useEffect } from 'react';
import { navigate, useRoute } from './hooks/useRoute';
import { AssignmentsScreen } from './screens/AssignmentsScreen';
import { DetailScreen } from './screens/DetailScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StyleguideScreen } from './screens/StyleguideScreen';
import { useStore } from './state/store';

export function App() {
  const { state } = useStore();
  const route = useRoute();
  const signedIn = state.session !== null;

  // Route guard. The style guide is reachable signed in or out.
  useEffect(() => {
    if (route.name === 'styleguide') return;
    if (!signedIn && route.name !== 'login') navigate({ name: 'login' }, { replace: true });
    else if (signedIn && (route.name === 'login' || window.location.hash === '')) navigate({ name: 'list' }, { replace: true });
  }, [signedIn, route]);

  if (route.name === 'styleguide') return <StyleguideScreen />;
  if (!signedIn) return <LoginScreen />;
  if (route.name === 'detail') return <DetailScreen id={route.id} key={route.id} />;
  if (route.name === 'login') return null;
  if (route.name === 'profile') return <ProfileScreen />;
  return <AssignmentsScreen />;
}
