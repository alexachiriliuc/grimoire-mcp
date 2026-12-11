import process from "node:process";
// Conservative repository guard, not a substitute for GitHub secret scanning.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const patterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /AIza[0-9A-Za-z_-]{35}/,
  /gh[pousr]_[0-9A-Za-z]{30,}/,
  /GOCSPX-[0-9A-Za-z_-]{20,}/,
];
const findings = [];
for (const file of files) {
  if (
    /(^|\/)(\.dev\.vars|\.env)(\.|$)/.test(file) &&
    !file.endsWith(".example")
  ) {
    findings.push(file);
    continue;
  }
  if (file === "scripts/scan-secrets.mjs" || file === "package-lock.json")
    continue;
  if (patterns.some((pattern) => pattern.test(readFileSync(file, "utf8"))))
    findings.push(file);
}
if (findings.length) {
  process.stderr.write(
    "Potential credentials in: " + findings.join(", ") + "\n",
  );
  process.exitCode = 1;
} else process.stdout.write("Repository credential-pattern guard passed.\n");
