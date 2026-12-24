import { shelfOf } from "./shelf.ts";
import styles from "./shelf.module.scss";

/** The books themselves, one for each number in `rules`. They fill the box around them, from its bottom right corner. */
export function ShelfDrawing({ rules }: { rules: number[] }) {
  const shelf = shelfOf(rules);
  if (!shelf) return null;
  return (
    <svg className={styles.drawing} viewBox={`0 0 ${shelf.width} ${shelf.height}`} preserveAspectRatio="xMaxYMax meet" focusable="false">
      {shelf.books.map(({ x, width, height, lines, lean }, i) => (
        <g key={i} transform={`translate(${x} ${shelf.height}) rotate(${-lean})`}>
          <rect y={-height} width={width} height={height} />
          {Array.from({ length: lines }, (_, line) => (
            <path key={line} d={`M10 ${28 + 12 * line - height}H${width - 10}`} />
          ))}
        </g>
      ))}
    </svg>
  );
}
