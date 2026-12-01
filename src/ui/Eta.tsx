import { hhmmToMinutes, minutesToHhmm } from '../domain/time';

/**
 * A stop time, the same everywhere: on time it is just the planned time; when the bus
 * runs late the estimate is the big, coloured number and the timetable time sits next
 * to it, faint and struck through ("14:40 14:33").
 */
export function Eta({ planned, delay = 0 }: { planned: string; delay?: number }) {
  if (delay <= 0) return <span className="eta">{planned}</span>;
  const estimate = minutesToHhmm(hhmmToMinutes(planned) + delay);
  return (
    <span className="eta" data-late>
      <b>{estimate}</b>
      <s aria-label={`planned ${planned}`}>{planned}</s>
    </span>
  );
}
