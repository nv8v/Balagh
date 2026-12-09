import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), ".github/workflows");
const workflows = readdirSync(dir)
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => ({ file, text: readFileSync(join(dir, file), "utf8") }));

describe("GitHub workflows", () => {
  it("pin every third-party action to a full commit SHA", () => {
    const unpinned = workflows.flatMap(({ file, text }) =>
      [...text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((match) => match[1]!).filter((ref) => !/@[0-9a-f]{40}$/.test(ref)).map((ref) => `${file}: ${ref}`),
    );
    expect(unpinned).toEqual([]);
  });

  it("default to read-only repository permissions", () => {
    for (const { file, text } of workflows) expect(text, file).toMatch(/^permissions:\n\s+contents: read$/m);
  });

  it("never run untrusted pull-request code with secrets", () => {
    for (const { file, text } of workflows) expect(text, file).not.toContain("pull_request_target");
  });

  it("never interpolate event data straight into shell scripts", () => {
    const injections = workflows.flatMap(({ file, text }) =>
      [...text.matchAll(/\$\{\{\s*github\.(event|head_ref)[^}]*\}\}/g)].map((match) => `${file}: ${match[0]}`),
    );
    expect(injections).toEqual([]);
  });

  it("checks out without persisting the token", () => {
    for (const { file, text } of workflows) {
      const checkouts = text.match(/uses: actions\/checkout@/g)?.length ?? 0;
      const persisted = text.match(/persist-credentials: false/g)?.length ?? 0;
      expect(persisted, file).toBe(checkouts);
    }
  });
});
