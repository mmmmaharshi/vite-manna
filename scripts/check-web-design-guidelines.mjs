import { execFileSync, spawn } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const stagedFiles = execFileSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR"],
  { cwd: root, encoding: "utf8" }
)
  .split("\n")
  .filter((file) => file.trim() !== "");

const uiFiles = stagedFiles.filter(
  (file) =>
    (file === "index.html" || /^src\/.*\.(?:css|tsx?)$/u.test(file)) &&
    !/\.test\./u.test(file)
);

if (uiFiles.length === 0) {
  process.stdout.write(
    "web-design-guidelines: no staged UI files, skipping UI review.\n"
  );
  process.exit(0);
}

const prompt = [
  "Use the @web-design-guidelines skill from .agents/skills/web-design-guidelines/SKILL.md.",
  "Fetch the latest guidelines from https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md.",
  `Review only these staged UI files, using src/index.css for shared tokens, utilities, safe-area rules, and global focus styles: ${uiFiles.join(", ")}.`,
  "Do not inspect node_modules, do not read unrelated app files, and do not modify or create any files.",
  "Output findings in the terse file:line format from the skill. If and only if there are zero findings, end your final response with exactly: WEB_DESIGN_GUIDELINES: PASS",
  "If there are any findings, end your final response with exactly: WEB_DESIGN_GUIDELINES: FAIL",
].join(" ");

const opencodeBin = process.env.OPENCODE_BIN ?? "opencode";
const child = spawn(
  opencodeBin,
  ["run", "--standalone", "--auto", "--archived", "--agent", "plan", prompt],
  { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] }
);

let output = "";
let timedOut = false;

const timeout = setTimeout(() => {
  timedOut = true;
  child.kill("SIGTERM");
}, 180_000);

child.stdout.on("data", (chunk) => {
  const text = chunk.toString();

  output += text;
  process.stdout.write(text);
});

child.stderr.on("data", (chunk) => {
  const text = chunk.toString();

  output += text;
  process.stderr.write(text);
});

const exitCode = await new Promise((resolve) => {
  child.on("error", (error) => {
    process.stderr.write(
      `Failed to run OpenCode for web-design-guidelines: ${String(error)}\n`
    );
    resolve(1);
  });
  child.on("close", (code) => {
    resolve(code ?? 1);
  });
});

clearTimeout(timeout);

const passed =
  !timedOut &&
  exitCode === 0 &&
  /WEB_DESIGN_GUIDELINES:\s*PASS\b/u.test(output) &&
  !/WEB_DESIGN_GUIDELINES:\s*FAIL\b/u.test(output);

if (!passed) {
  process.stderr.write(
    `${
      timedOut
        ? "web-design-guidelines timed out."
        : "web-design-guidelines did not pass; commit blocked."
    }\n`
  );
  process.exit(1);
}
