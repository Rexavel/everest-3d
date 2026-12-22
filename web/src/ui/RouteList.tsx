import type { Checkpoint } from "@/lib/types";
import { formatMetres } from "./profile";

interface RouteListProps {
  checkpoints: Checkpoint[];
  index?: number;
  onSelect?(index: number): void;
}

export function RouteList({ checkpoints, index, onSelect }: RouteListProps) {
  return (
    <ol className="route-list">
      {checkpoints.map((c, i) => {
        const content = (
          <>
            <span>{c.name}</span>
            <span>{formatMetres(c.elevationM)}</span>
          </>
        );
        return (
          <li key={c.id}>
            {onSelect ? (
              <button type="button" aria-current={i === index ? "step" : undefined} onClick={() => onSelect(i)}>
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
