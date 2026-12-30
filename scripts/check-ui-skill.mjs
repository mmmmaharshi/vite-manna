import { execFileSync, spawn } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const SKILLS = {
  "mobile-native": {
    intro:
      "Use the @mobile-native skill from .agents/skills/mobile-native/SKILL.md.",
    marker: "MOBILE_NATIVE",
    passNote:
      "If there are no actionable code findings (hardware-only verification notes are allowed),",
  },
  "web-design-guidelines": {
    intro:
      "Use the @web-design-guidelines skill from .agents/skills/web-design-guidelines/SKILL.md. Fetch the latest guidelines from https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md.",
    marker: "WEB_DESIGN_GUIDELINES",
    passNote: "If and only if there are zero findings,",
  },
};

const skillName = process.argv[2];
const skill = SKILLS[skillName];

if (skill === undefined) {
  process.stderr.write(
    `Usage: node scripts/check-ui-skill.mjs <${Object.keys(SKILLS).join("|")}>\n`
  );
  process.exit(1);
}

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
    `${skillName}: no staged UI files, skipping UI review.\n`
  );
  process.exit(0);
}

const prompt = [
  skill.intro,
  `Review only these staged UI files: ${uiFiles.join(", ")}.`,
  "Use src/index.css only as context for shared tokens, utilities, safe-area rules, and global focus styles; do not report pre-existing findings in unstaged files.",
  "Do not inspect node_modules, do not read unrelated app files, and do not modify or create any files.",
  "Keep the review brief: inspect only the staged changes and their immediate context; avoid rereading long unchanged inline sections.",
  "Report findings only in the staged UI files, in the terse file:line format required by the skill.",
  `End your final response with exactly ${skill.marker}: PASS or ${skill.marker}: FAIL. ${skill.passNote} end with ${skill.marker}: PASS. Otherwise end with ${skill.marker}: FAIL.`,
].join(" ");

const opencodeBin = process.env.OPENCODE_BIN ?? "opencode";
const designModel = process.env.DESIGN_MODEL ?? "opencode-go/hy4-flash";
const child = spawn(
  opencodeBin,
  [
    "run",
    "--standalone",
    "--auto",
    "--archived",
    "--agent",
    "plan",
    "--model",
    designModel,
    prompt,
  ],
  { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] }
);

let output = "";
let timedOut = false;

const timeout = setTimeout(() => {
  timedOut = true;
  child.kill("SIGTERM");
}, 300_000);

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
      `Failed to run OpenCode for ${skillName}: ${String(error)}\n`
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
  new RegExp(`${skill.marker}:\\s*PASS\\b`, "u").test(output) &&
  !new RegExp(`${skill.marker}:\\s*FAIL\\b`, "u").test(output);

if (!passed) {
  process.stderr.write(
    `${
      timedOut
        ? `${skillName} timed out.`
        : `${skillName} did not pass; commit blocked.`
    }\n`
  );
  process.exit(1);
}
