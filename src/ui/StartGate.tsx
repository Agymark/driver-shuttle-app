import type { StartBlock } from '../domain/punctuality';
import { START_WINDOW_MIN } from '../domain/punctuality';
import { clockTimeAt } from '../domain/time';
import { COPY } from '../content/copy';
import { Button } from './Button';
import { LockIcon } from './Icons';

/** The start button before it is allowed: locked, saying from when and why. */
export function StartGate({ block, offset }: { block: NonNullable<StartBlock>; offset: number }) {
  return (
    <div className="gate">
      <Button variant="primary" disabled icon={<LockIcon />}>
        {block.kind === 'busy'
          ? COPY.gate.busy
          : COPY.gate.opensAt(clockTimeAt(new Date(block.opensAt).toISOString(), offset))}
      </Button>
      {block.kind === 'early' && <p className="gate__why">{COPY.gate.why(START_WINDOW_MIN)}</p>}
    </div>
  );
}
