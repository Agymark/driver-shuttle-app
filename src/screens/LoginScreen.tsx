import { useState, type FormEvent } from 'react';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { DRIVER } from '../data/seed';
import { navigate, takeReturn } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { ArrowRightIcon, BusIcon } from '../ui/Icons';
import { Photo } from '../ui/Photo';

const IDENTIFIER_RE = /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9][0-9 ()-]{5,})$/;
const t = COPY.login;

/**
 * Splash-style sign-in: full-bleed photo, headline on top, frosted fields and
 * one big button at the bottom. Mock auth: any valid-looking input works.
 * No self sign-up: drivers get their account from the operator.
 */
export function LoginScreen() {
  const { dispatch } = useStore();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const idError = IDENTIFIER_RE.test(identifier.trim()) ? null : t.identifierError;
  const pwError = password.length >= 4 ? null : t.passwordError;
  const firstError = submitted ? (idError ?? pwError) : null;

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setSubmitted(true);
    if (idError || pwError) return;
    setBusy(true);
    window.setTimeout(() => {
      dispatch({ type: 'LOGIN', session: { identifier: identifier.trim(), driver: DRIVER } });
      navigate(takeReturn(), { replace: true });
    }, 650);
  };

  return (
    <form className="splash" onSubmit={submit} noValidate>
      <Photo name="city" className="splash__photo" />
      <span className="splash__shade" aria-hidden="true" />

      <div className="splash__top">
        <span className="splash__brand">
          <span className="splash__mark">
            <BusIcon />
          </span>
          {BRAND.name}
        </span>
        <h1 className="splash__headline display">
          {t.headlineA} <span className="splash__accent">{t.headlineB}</span>
        </h1>
      </div>

      <div className="splash__form">
        <label className="gfield">
          <span className="sr-only">{t.identifier}</span>
          <input
            id="identifier"
            className="gfield__input"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={t.identifier}
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            aria-invalid={submitted && !!idError}
          />
        </label>
        <div className="gfield">
          <label className="sr-only" htmlFor="password">
            {t.password}
          </label>
          <input
            id="password"
            className="gfield__input"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.password}
            autoComplete="current-password"
            aria-invalid={submitted && !!pwError}
          />
          <button
            type="button"
            className="gfield__addon"
            aria-pressed={show}
            aria-label={show ? 'Hide password' : 'Show password'}
            onClick={() => setShow((s) => !s)}
          >
            {show ? t.hide : t.show}
          </button>
        </div>

        {firstError && (
          <p className="splash__error" role="alert">
            {firstError}
          </p>
        )}

        <button type="submit" className="splash__go" disabled={busy}>
          <span className="splash__go-circle">{busy ? <span className="spinner" /> : <ArrowRightIcon />}</span>
          <span className="splash__go-label">{busy ? t.submitting : t.submit}</span>
        </button>

        <p className="splash__hint">{t.hint}</p>
      </div>
    </form>
  );
}
