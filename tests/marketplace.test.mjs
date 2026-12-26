import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const validator = fileURLToPath(new URL("../scripts/validate.mjs", import.meta.url));
const entry = { name: "field-notes", source: "./plugins/field-notes" };
const manifest = { name: entry.name, version: "1.0.0", description: "Extract decisions from meeting notes." };

async function put(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof value === "string" ? value : JSON.stringify(value));
}

async function fixture(t) {
  const base = await mkdtemp(join(await realpath(tmpdir()), "yeezy-catalog-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  return join(base, "market");
}

async function addSkill(root, plugin = manifest) {
  await put(join(root, ".yeezy-plugin/plugin.json"), plugin);
  await put(join(root, "skills/decisions/SKILL.md"), `---
name: decisions
description: List decisions explicitly recorded in meeting notes.
---
Read the supplied notes and list each decision with its supporting sentence.
`);
}

async function check(root, plugins, rejection) {
  await put(join(root, ".yeezy-plugin/marketplace.json"), {
    name: "yeezy-plugins", owner: { name: "yeezycode" }, plugins,
  });
  const run = spawnSync(process.execPath, [validator, root], { encoding: "utf8", timeout: 90_000 });
  assert.ifError(run.error);
  const log = run.stdout + run.stderr;
  assert.equal(run.status, rejection ? 1 : 0, log);
  if (rejection) {
    assert.doesNotMatch(log, /MODULE_NOT_FOUND|spawn(?:Sync)? .*ENOENT|command not found/i);
    assert.match(log, rejection);
  }
}

test("accept an empty catalog and a local plugin with one installable skill", async t => {
  const root = await fixture(t);
  await check(root, []);
  await addSkill(join(root, entry.source));
  await check(root, [entry]);
});

test("reject invalid marketplace submissions", async t => {
  await t.test("missing source", async t => {
    await check(await fixture(t), [entry], /missing|not found|ENOENT|does not exist/i);
  });
  await t.test("source outside the repository", async t => {
    const root = await fixture(t);
    await addSkill(join(root, "../field-notes"));
    await check(root, [{ ...entry, source: "./../field-notes" }], /source|outside|relative path/i);
  });
  await t.test("duplicate plugin name", async t => {
    const root = await fixture(t);
    await addSkill(join(root, entry.source));
    await check(root, [entry, entry], /duplicate/i);
  });
  await t.test("catalog and plugin versions disagree", async t => {
    const root = await fixture(t);
    await addSkill(join(root, entry.source));
    await check(root, [{ ...entry, version: "2.0.0" }], /version/i);
  });
  await t.test("plugin references a nonexistent component", async t => {
    const root = await fixture(t);
    await addSkill(join(root, entry.source), { ...manifest, skills: "./absent" });
    await check(root, [entry], /absent|does not exist|missing component/i);
  });
});

test("reject an unlisted package", async t => {
  const root = await fixture(t);
  await addSkill(join(root, entry.source));
  await check(root, [], /unlisted/i);
});

test("reject a reserved built-in name", async t => {
  const root = await fixture(t);
  await addSkill(join(root, "plugins/coding"), { ...manifest, name: "coding" });
  await check(root, [{ name: "coding", source: "./plugins/coding" }], /reserved/i);
});

test("reject a broken skill alongside a valid one", async t => {
  const root = await fixture(t);
  await addSkill(join(root, entry.source));
  await put(join(root, entry.source, "skills/invalid/SKILL.md"), "---\nname: invalid\n---\nNo description.");
  await check(root, [entry], /description|invalid skill|missing skill/i);
});

test("reject a skill without instructions", async t => {
  const root = await fixture(t);
  await addSkill(join(root, entry.source));
  await put(join(root, entry.source, "skills/decisions/SKILL.md"), "---\nname: decisions\ndescription: List decisions.\n---\n  \n");
  await check(root, [entry], /empty skill|missing instructions/i);
});

test("accept a standalone Markdown skill", async t => {
  const root = await fixture(t);
  const dir = join(root, entry.source);
  await put(join(dir, ".yeezy-plugin/plugin.json"), { ...manifest, skills: "./decisions.md" });
  await put(join(dir, "decisions.md"), "---\nname: decisions\ndescription: List decisions.\n---\nSummarize decisions in the notes.");
  await check(root, [entry]);
});
