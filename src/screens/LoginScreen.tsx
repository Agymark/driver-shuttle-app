import { useState, type FormEvent } from 'react';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { DRIVER } from '../data/seed';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Photo } from '../ui/Photo';

const IDENTIFIER_RE = /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9][0-9 ()-]{5,})$/;
const t = COPY.login;

export function LoginScreen() {
  const { dispatch } = useStore();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const idError = IDENTIFIER_RE.test(identifier.trim()) ? null : t.identifierError;
  const pwError = password.length >= 4 ? null : t.passwordError;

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
      <Photo name="city" className="login__photo" shade="strong">
        <span className="login__brand">
          <span className="login__name display">{BRAND.name}</span>
          <span className="login__tag">{BRAND.tagline}</span>
        </span>
      </Photo>

      <div className="login__form stack">
        <Field
          id="identifier"
          label={t.identifier}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          placeholder={t.identifierPlaceholder}
          error={submitted ? idError : null}
        />
        <Field
          id="password"
          label={t.password}
          type={show ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          error={submitted ? pwError : null}
          addon={
            <button type="button" className="field__addon" onClick={() => setShow((s) => !s)}>
              {show ? t.hide : t.show}
            </button>
          }
        />
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? t.submitting : t.submit}
        </Button>
        <p className="login__hint">{t.hint}</p>
      </div>
    </form>
  );
}
