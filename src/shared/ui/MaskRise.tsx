import { Fragment, useLayoutEffect, useMemo, useRef, type ElementType, type HTMLAttributes } from "react";

const LETTER_STEP_MS = 25;
const WORD_STEP_MS = 120;
const LINE_STEP_MS = 60;

/** Arabic-script letters join, so they rise word by word; splitting them would break the shaping. */
const JOINING_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

function graphemes(word: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word), (part) => part.segment);
  }
  return Array.from(word);
}

interface MaskRiseProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  as?: ElementType;
  text: string;
  /** Milliseconds before the first letter moves. */
  delay?: number;
}

/**
 * Text whose letters rise through a per-word mask with a small tilt that straightens out.
 * The stagger restarts on every wrapped line (each line 60 ms behind the previous one), so long
 * headlines still land in about a second. Screen readers get the whole string once via aria-label.
 */
export function MaskRise({ as: Tag = "span", text, delay = 0, className, ...props }: MaskRiseProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const byWord = JOINING_SCRIPT.test(text);
  const words = useMemo(
    () => text.split(/\s+/).filter(Boolean).map((word) => (byWord ? [word] : graphemes(word))),
    [text, byWord],
  );

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const step = byWord ? WORD_STEP_MS : LETTER_STEP_MS;
    let line = -1;
    let lineTop = Number.NaN;
    let indexInLine = 0;
    for (const mask of root.querySelectorAll<HTMLElement>("[data-mask]")) {
      if (!(Math.abs(mask.offsetTop - lineTop) < 2)) {
        line += 1;
        lineTop = mask.offsetTop;
        indexInLine = 0;
      }
      for (const unit of mask.querySelectorAll<HTMLElement>("[data-unit]")) {
        unit.style.setProperty("--rise-delay", `${delay + line * LINE_STEP_MS + indexInLine * step}ms`);
        indexInLine += 1;
      }
    }
  }, [words, byWord, delay]);

  return (
    <Tag aria-label={text} className={className} {...props}>
      <span ref={ref} aria-hidden="true">
        {words.map((units, w) => (
          <Fragment key={`${w}-${units.join("")}`}>
            {w > 0 && " "}
            <span data-mask className="mask-rise-word">
              {units.map((unit, u) => (
                <span key={u} data-unit className="mask-rise-unit">
                  {unit}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
