import { useState, type FormEvent } from 'react';
import { DRIVER } from '../data/seed';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { BusIcon } from '../ui/Icons';

const IDENTIFIER_RE = /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9][0-9 ()-]{5,})$/;

export function LoginScreen() {
  const { dispatch } = useStore();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const idError = !IDENTIFIER_RE.test(identifier.trim()) ? 'Enter your email or phone number' : null;
  const pwError = password.length < 4 ? 'Password needs at least 4 characters' : null;

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setSubmitted(true);
    if (idError || pwError) return;
    setBusy(true);
    // Mock sign-in: any valid-looking credentials work.
    window.setTimeout(() => {
      dispatch({ type: 'LOGIN', session: { identifier: identifier.trim(), driver: DRIVER } });
      navigate({ name: 'list' }, { replace: true });
    }, 450);
  };

  return (
    <form className="login" onSubmit={submit} noValidate>
      <div className="brand">
        <div className="brand__mark"><BusIcon /></div>
        <h1 className="brand__name">Waybill</h1>
        <p className="brand__tag">Your day on the road, at a glance.</p>
      </div>

      <div className="form">
        <label className="field">
          <span className="field__label">Email or phone</span>
          <span className="field__box" data-invalid={submitted && !!idError}>
            <input
              className="field__input"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              placeholder="driver@company.com"
            />
          </span>
          {submitted && idError && <span className="field__error" role="alert">{idError}</span>}
        </label>

        <label className="field">
          <span className="field__label">Password</span>
          <span className="field__box" data-invalid={submitted && !!pwError}>
            <input
              className="field__input"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <button type="button" className="field__toggle" onClick={() => setShow((s) => !s)}>
              {show ? 'Hide' : 'Show'}
            </button>
          </span>
          {submitted && pwError && <span className="field__error" role="alert">{pwError}</span>}
        </label>

        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="hint">Demo build: any email or phone and a 4+ character password works.</p>
      </div>
    </form>
  );
}
