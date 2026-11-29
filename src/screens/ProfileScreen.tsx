import { PHOTO_CREDITS } from '../content/photos';
import { COPY } from '../content/copy';
import { BRAND } from '../brand';
import { navigate, useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { DemoControls, TextSizePicker, ThemePicker } from '../ui/DemoControls';
import { Screen } from '../ui/Screen';
import { AUTOPLAY_EVENT } from '../demo/Autoplay';
import { TabBar } from '../ui/TabBar';

const t = COPY.profile;

export function ProfileScreen() {
  const { state, dispatch } = useStore();
  const route = useRoute();
  const driver = state.session?.driver;
  const initials = (driver?.name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Screen title={t.title} footer={<TabBar route={route} />}>
      <div className="me">
        <span className="avatar avatar--lg" aria-hidden="true">
          {initials}
        </span>
        <div>
          <p className="me__name display">{driver?.name}</p>
          <p className="dim">{state.session?.identifier}</p>
        </div>
      </div>

      <section className="stack" aria-label={t.theme}>
        <h2 className="section-title display">{t.theme}</h2>
        <ThemePicker />
      </section>

      <section className="stack" aria-label={t.textSize}>
        <h2 className="section-title display">{t.textSize}</h2>
        <TextSizePicker />
      </section>

      <details className="fold">
        <summary>{t.demoTitle}</summary>
        <p className="dim fold__hint">{t.demoHint}</p>
        <Button variant="primary" onClick={() => window.dispatchEvent(new Event(AUTOPLAY_EVENT))}>
          {t.autoplay}
        </Button>
        <p className="dim fold__hint">{t.autoplayHint}</p>
        <DemoControls />
      </details>

      <Button
        block
        onClick={() => {
          dispatch({ type: 'LOGOUT' });
          navigate({ name: 'login' });
        }}
      >
        {t.signOut}
      </Button>

      <footer className="credits">
        <p>
          {BRAND.name} · <a href="#/styleguide">{t.styleguide}</a>
        </p>
        <p>
          {t.photos}:{' '}
          {PHOTO_CREDITS.map((c, i) => (
            <span key={c.href}>
              {i > 0 && ', '}
              <a href={c.href} target="_blank" rel="noreferrer">
                {c.label}
              </a>
            </span>
          ))}{' '}
          / Unsplash
        </p>
      </footer>
    </Screen>
  );
}
