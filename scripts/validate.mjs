import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";

const market = "yeezy-plugins";
const builtins = new Set(["coding", "docs", "reviewer", "open-computer-use"]);
const temp = mkdtempSync(join(realpathSync(tmpdir()), "yeezy-check-"));
const workspace = join(temp, "workspace");
const state = join(temp, "state");

function yeezy(...args) {
  const run = spawnSync("yeezy", [...args, "--cwd", workspace, "--state-dir", state, "--json"], {
    cwd: workspace,
    env: { PATH: process.env.PATH, HOME: temp, YEEZY_HOME: state },
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  if (run.error) throw run.error;
  const label = "yeezy " + args.join(" ");
  if (run.status !== 0) {
    throw new Error(label + " failed: " + (run.stdout + run.stderr || run.signal));
  }
  const report = JSON.parse(run.stdout);
  if (report.diagnostics?.length) {
    throw new Error(label + ": " + JSON.stringify(report.diagnostics));
  }
  return report;
}

function validate(dir) {
  const report = yeezy("plugin", "validate", dir);
  assert.equal(report.valid, true, "Invalid YEEZY manifest in " + dir);
  return report;
}

function checkTree(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (item.name === ".git") continue;
    const path = join(dir, item.name);
    assert(!item.isSymbolicLink(), "Symbolic link in marketplace: " + path);
    if (item.isDirectory()) checkTree(path);
  }
}

function checkPackage(root, entry) {
  const { name, source } = entry;
  assert(!builtins.has(name), "Reserved built-in name: " + name);
  assert.equal(source, "./plugins/" + name, "Expected local source ./plugins/" + name);
  const dir = join(root, source);
  const file = join(dir, ".yeezy-plugin/plugin.json");
  assert(existsSync(file), "Missing " + file);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(manifest.name, name, "Plugin name mismatch in " + file);
  for (const key of ["version", "description"]) {
    assert(typeof manifest[key] === "string" && manifest[key].trim(), "Missing " + key + " in " + file);
  }
  if (entry.version !== undefined) {
    assert.equal(entry.version, manifest.version, "Catalog version mismatch for " + name);
  }
  const { plugin } = validate(dir);
  assert.equal(plugin?.name, name, "Expected a plugin package at " + dir);
  const components = plugin.commands.count + plugin.agents.count + plugin.hooks.length
    + plugin.mcpServers.length + plugin.acceptance.length + plugin.skillDirs.length;
  assert(components > 0, "Missing components for " + name);
  return plugin;
}

function skillFiles(root) {
  if (statSync(root).isFile()) return [root];
  if (existsSync(join(root, "SKILL.md"))) return [join(root, "SKILL.md")];
  return readdirSync(root, { recursive: true })
    .filter(file => basename(file) === "SKILL.md" || (dirname(file) === "." && file.endsWith(".md")))
    .map(file => join(root, file));
}

function checkSkills(plugin, installed, entries) {
  const expected = new Set();
  for (const dir of plugin.skillDirs) {
    for (const path of skillFiles(join(plugin.root, dir))) {
      const text = readFileSync(path, "utf8").trim();
      const body = text.replace(/^---[ \t]*\r?\n[\s\S]*?\n---[ \t]*(?:\r?\n|$)/, "").trim();
      assert(body, "Empty skill body in " + path);
      expected.add(relative(plugin.root, path));
    }
  }
  assert(expected.size > 0, "No skill found for " + installed.id);
  const actual = entries.filter(entry => entry.pluginId === installed.id).map(entry => {
    assert.equal(entry.status, "available", "Invalid skill: " + entry.path);
    return relative(installed.root, entry.path);
  });
  assert.deepEqual(actual.sort(), [...expected].sort(), "Missing skill or duplicate for " + installed.id);
}

function checkMarketplace(root) {
  checkTree(root);
  const { marketplace } = validate(root);
  assert.equal(marketplace?.name, market, "Unexpected marketplace name");
  assert.equal(marketplace.owner.name, "yeezycode", "Unexpected marketplace owner");
  const packages = marketplace.plugins.map(entry => checkPackage(root, entry));
  const names = new Set(packages.map(plugin => plugin.name));
  const folder = join(root, "plugins");
  if (existsSync(folder)) {
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      if (item.isDirectory()) assert(names.has(item.name), "Unlisted plugin: " + item.name);
    }
  }

  // Exercise the same local catalog and installation commands that users run.
  const added = yeezy("plugin", "marketplace", "add", root);
  assert.equal(added.added, market, "Failed to register the marketplace");
  const ids = packages.map(plugin => plugin.name + "@" + market);
  assert.deepEqual(added.plugins.toSorted(), ids.toSorted(), "Unexpected catalog entries");
  for (const [i, id] of ids.entries()) {
    const result = yeezy("plugin", "install", id, "--scope", "user");
    assert.equal(result.installed, id);
    assert.equal(result.version, packages[i].version, "Installed version mismatch for " + id);
  }
  if (ids.length) {
    const { plugins } = yeezy("plugin", "list");
    const skills = packages.some(plugin => plugin.skillDirs.length) ? yeezy("skills").entries : [];
    for (const [i, id] of ids.entries()) {
      const plugin = packages[i];
      const found = plugins.find(item => item.id === id);
      assert(found?.installed && found.enabled && found.status === "enabled", "Inactive plugin: " + id);
      assert.equal(found.version, plugin.version, "Listed version mismatch for " + id);
      if (plugin.skillDirs.length) checkSkills(plugin, found, skills);
    }
  }
  console.log("Validated " + market + " and installed " + ids.length + " plugin(s) in temporary state.");
}

try {
  mkdirSync(workspace);
  checkMarketplace(realpathSync(process.argv[2] ?? "."));
} catch (error) {
  console.error("Marketplace validation failed:", JSON.stringify(error.message));
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
