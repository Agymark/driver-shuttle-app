import { useEffect } from 'react';
import { navigate, useRoute } from './hooks/useRoute';
import { AssignmentsScreen } from './screens/AssignmentsScreen';
import { DetailScreen } from './screens/DetailScreen';
import { LoginScreen } from './screens/LoginScreen';
import { useStore } from './state/store';

export function App() {
  const { state } = useStore();
  const route = useRoute();
  const signedIn = state.session !== null;

  // Route guard: signed-out users only see login; signed-in users skip it.
  useEffect(() => {
    if (!signedIn && route.name !== 'login') navigate({ name: 'login' }, { replace: true });
    else if (signedIn && route.name === 'login') navigate({ name: 'list' }, { replace: true });
    else if (signedIn && window.location.hash === '') navigate({ name: 'list' }, { replace: true });
  }, [signedIn, route]);

  if (!signedIn) return <LoginScreen />;
  if (route.name === 'detail') return <DetailScreen id={route.id} key={route.id} />;
  if (route.name === 'login') return null;
  return <AssignmentsScreen />;
}
