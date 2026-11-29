import type { Assignment } from '../domain/types';
import { BRAND } from '../brand';
import { buildSeed } from '../data/seed';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { JourneyBlock, Tiles } from '../ui/Journey';
import { RouteMap } from '../ui/RouteMap';
import { BusIcon, ClockIcon, UsersIcon } from '../ui/Icons';
import { Button } from '../ui/Button';
import { ChangeBanner } from '../ui/ChangeBanner';
import { Chip, Plate, PlusDay } from '../ui/Chip';
import { Field } from '../ui/Field';
import { CheckIcon, NavIcon } from '../ui/Icons';
import { Screen, Section } from '../ui/Screen';
import { StatusStepper } from '../ui/StatusStepper';

const SWATCHES = ['--accent', '--accent-2', '--on-accent', '--ok', '--alert', '--info', '--bg', '--surface', '--surface-2', '--line', '--text', '--text-dim', '--text-faint'];

/**
 * Living style guide at #/styleguide. Edit src/styles/tokens.css and watch
 * every component update here, in both themes, before touching real screens.
 */
export function StyleguideScreen() {
  const { state, dispatch } = useStore();
  const sample: Assignment = buildSeed('2026-12-02').assignments[0]!;

  return (
    <Screen
      title="Design system"
      onBack={() => navigate({ name: state.session ? 'list' : 'login' })}
      actions={
        <Button onClick={() => dispatch({ type: 'SET_THEME', theme: document.documentElement.dataset['theme'] === 'light' ? 'dark' : 'light' })}>
          Theme
        </Button>
      }
    >
      <p className="dim">
        {BRAND.name} tokens live in <code>src/styles/tokens.css</code>. Brand texts in <code>src/brand.ts</code>, UI copy in{' '}
        <code>src/content/copy.ts</code>.
      </p>

      <Section title="Colour">
        <div className="sg-swatches">
          {SWATCHES.map((v) => (
            <div className="sg-swatch" key={v}>
              <span className="sg-swatch__chip" style={{ background: `var(${v})` }} />
              <code>{v}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className="sg-type">
          <p className="display" style={{ fontSize: 'var(--text-xl)' }}>Display headline</p>
          <p className="mono" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>05:20</p>
          <p>Body text - Central Bus Station, Bay 4</p>
          <p className="eyebrow">Eyebrow label</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="stack">
          <Button variant="primary" icon={<CheckIcon />}>Primary action</Button>
          <div className="grid-2">
            <Button icon={<NavIcon />}>Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button disabled>Disabled</Button>
          </div>
          <Button variant="quiet">Quiet link</Button>
        </div>
      </Section>

      <Section title="Chips">
        <div className="row">
          <Chip>Neutral</Chip>
          <Chip tone="accent">Accent</Chip>
          <Chip tone="ok">OK</Chip>
          <Chip tone="alert">Alert</Chip>
          <Plate>ABC-123</Plate>
          <span className="mono">00:40<PlusDay /></span>
        </div>
      </Section>

      <Section title="Progress">
        <StatusStepper status="arrived_at_pickup" />
      </Section>

      <Section title="Card">
        <AssignmentCard assignment={sample} now={Date.parse('2026-12-02T04:50:00+01:00')} />
      </Section>

      <Section title="Journey + tiles">
        <div className="stack">
          <JourneyBlock assignment={sample} />
          <Tiles
            items={[
              { icon: <ClockIcon />, label: 'Start', value: '05:20' },
              { icon: <BusIcon />, label: 'Bus', value: <Plate>ABC-123</Plate> },
              { icon: <UsersIcon />, label: 'Passengers', value: '42' },
            ]}
          />
        </div>
      </Section>

      <Section title="Route map">
        <RouteMap seed={sample.id} stops={sample.itinerary} position={0.5} nextIndex={1} />
      </Section>

      <Section title="Change banner">
        <ChangeBanner
          change={{ kind: 'changed', changes: [{ field: 'start', label: 'Start time', from: '05:20', to: '05:40' }] }}
          onAcknowledge={() => undefined}
        />
      </Section>

      <Section title="Field">
        <Field label="Email or phone" placeholder="driver@company.com" readOnly />
        <div style={{ height: 'var(--space-3)' }} />
        <Field label="With error" defaultValue="abc" error="Enter your email or phone number" readOnly />
      </Section>
    </Screen>
  );
}
