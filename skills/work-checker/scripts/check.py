#!/usr/bin/env python3
"""The work-checker skill's code half for Build and Sell Self Improving AI
Workers (The CCDV-F Bootcamp Part II): a fixed, rule-based check of one step
folder of a learner's fork.

There is no AI inside it, so the same folder always gives the same report.
It never changes a file except the report you ask it to save with --save.
Python standard library only. It runs git and, with --run, npm, when they
are installed.

Run it from the root of the learner's fork, for example:

    python3 scripts/check.py stepcheck step-12-action-layer --run --save step-12-action-layer/step-check.md

(Use the path to this file wherever the skill is installed.)

Commands (see references/commands.md for each one in full):

    stepcheck  before you commit a step: the files and run evidence its checklist
               names, NOTES.md, the design call committed before the code, secrets,
               git hygiene, the bootcamp's stack, tenancy and safety rules, and
               (with --run) the typecheck, the tests and the architecture check
               in each part, (with --eval) the eval, and (with --live) whether the
               deployed connector refuses a caller who hasn't signed in and the
               portal answers
    secrets    look for keys, tokens, passwords and connection strings in a folder
    rules      only the stack, tenancy and safety rules, for one step folder
    selftest   build a tiny fork with planted mistakes and show each is caught
"""
import argparse, glob, hashlib, json, os, re, shutil, subprocess, sys, tempfile

TOOL = "the work-checker skill (scripts/check.py)"
MILESTONE_STEPS = {4, 7, 11, 16, 20, 25}   # steps that end a milestone and need a defence video
BUILD_STEPS = range(1, 26)                  # steps 1 to 25 build the worker
EXAM_STEPS = {26, 27, 28}                   # exam preparation: no worker code (step 27's drills aside)
PARTS = ("worker", "connector", "agent", "portal", "actions")
WORKER_PARTS = ("connector", "portal", "actions")   # the parts deployed as Cloudflare Workers
SKIP_DIRS = {"node_modules", ".git", ".wrangler", ".cloudflare", "dist", ".vite", "coverage", ".turbo"}
TEXT_EXT = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".jsonc", ".toml", ".md", ".sql", ".yaml", ".yml", ".env", ".txt", ".sh", ".html", ".css"}

# ---------- the report ----------

class Report:
    def __init__(self, title, read):
        self.title, self.read, self.lines, self.flags = title, read, [], []
    def add(self, line=""): self.lines.append(line)
    def flag(self, text): self.flags.append(text)
    def text(self):
        out = [f"# Checker report: {self.title}", "",
               f"Made by {TOOL}. No AI: the same files always give the same report. Saved unedited; to change it, run the check again.", "",
               "**Read:** " + "; ".join(self.read), ""]
        out += [f"## Exceptions to look into ({len(self.flags)})", ""]
        out += [f"- [ ] {f}" for f in self.flags] if self.flags else ["None found. That means these rules hold, not that the step is right: the review and your own checks still decide."]
        out += ["", "## What the code checked", ""] + self.lines + [""]
        body = "\n".join(out)
        return body + "\n" + SEAL + seal(body) + "\n"

SEAL = "Seal (lets `stepcheck` confirm this report is unedited): "
def seal(body):
    return hashlib.sha256(body.strip().encode("utf-8")).hexdigest()[:16]

def sealed_ok(text):
    """True if a saved report still matches its seal, None if it has no seal."""
    i = text.rfind(SEAL)
    if i < 0: return None
    return text[i + len(SEAL):i + len(SEAL) + 16] == seal(text[:i])

def finish(rep, save):
    t = rep.text()
    print(t)
    if save:
        os.makedirs(os.path.dirname(save) or ".", exist_ok=True)
        open(save, "w", encoding="utf-8").write(t)
        print(f"\nSaved to {save}")

# ---------- helpers ----------

def step_number(step):
    m = re.search(r"step-(\d\d)-", os.path.basename(step.rstrip("/")) + "-")
    if not m: sys.exit(f"{step} isn't a step folder (step-NN-name). Run from the root of your fork.")
    return int(m.group(1))

def braced(t, i):
    """The text of the {...} block that opens at t[i], or the next 1,500 characters if it never closes."""
    depth = 0
    for j in range(i, min(len(t), i + 20000)):
        if t[j] == "{": depth += 1
        elif t[j] == "}":
            depth -= 1
            if depth == 0: return t[i:j + 1]
    return t[i:i + 1500]

def fork_root(start):
    """The fork's root: the nearest folder at or above start that holds SUBMITTING.md and step folders."""
    d = os.path.abspath(start)
    while True:
        if os.path.exists(os.path.join(d, "SUBMITTING.md")) and glob.glob(os.path.join(d, "step-00-*")): return d
        up = os.path.dirname(d)
        if up == d: return None
        d = up

def resolve(step):
    """Lets "step 7" or "7" stand for the step folder."""
    if os.path.isdir(step): return step.rstrip("/")
    m = re.fullmatch(r"(?:step\s*)?0*(\d{1,2})", step.strip().lower())
    if m:
        hits = [h for h in sorted(glob.glob(f"step-{int(m.group(1)):02d}-*")) if os.path.isdir(h)]
        if hits: return hits[0]
    sys.exit(f"Can't find the step folder for '{step}'. Run from the root of your fork, for example: stepcheck step-12-action-layer")

def git(*args):
    try:
        r = subprocess.run(["git", *args], capture_output=True, text=True, timeout=60)
        return r.returncode, r.stdout
    except (OSError, subprocess.TimeoutExpired):
        return 1, ""

def walk(folder):
    """Every file under folder, skipping installed and built folders."""
    for root, dirs, files in os.walk(folder):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in sorted(files):
            yield os.path.join(root, f)

def read(p):
    try: return open(p, encoding="utf-8", errors="replace").read()
    except OSError: return ""

def code_files(folder):
    return [p for p in walk(folder) if os.path.splitext(p)[1] in (".ts", ".tsx", ".js", ".mjs")]

def is_test(p):
    return bool(re.search(r"(\.test\.|\.spec\.|/tests?/|/evals?/)", p))

def source_files(step, parts=None):
    """The worker's own code in the step's parts, without tests, evals and local scripts."""
    out = []
    for p in code_files(step):
        rel = os.path.relpath(p, step)
        top = rel.split(os.sep)[0]
        if parts is not None and top not in parts: continue
        if is_test(p) or "/scripts/" in "/" + rel or rel.startswith("scripts/") or rel.endswith((".config.ts", ".config.js")): continue
        out.append(p)
    return out

def test_files(step):
    return [p for p in code_files(step) if re.search(r"(\.test\.|\.spec\.|/tests?/)", p)]

def package_jsons(step):
    return [p for p in walk(step) if os.path.basename(p) == "package.json"]

def strip_comments(t):
    """Blank out // and /* */ comments, keeping line numbers, so a comment that names McpAgent isn't a use of it."""
    t = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), t, flags=re.S)
    return re.sub(r"(?m)(^|[^:'\"])//[^\n]*", r"\1", t)

def ln(text, i):
    return text.count("\n", 0, i) + 1

# ---------- secrets ----------

SECRET_PATTERNS = [
    ("an Anthropic API key", r"sk-ant-[A-Za-z0-9_\-]{20,}"),
    ("an OpenAI API key", r"sk-(?:proj-)?[A-Za-z0-9]{32,}"),
    ("a Stripe secret key", r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}"),
    ("a Stripe webhook secret", r"\bwhsec_[A-Za-z0-9]{16,}"),
    ("a Postgres connection string with a password", r"postgres(?:ql)?://[^\s:/@'\"]+:[^\s@'\"]{6,}@[^\s'\"]+"),
    ("a GitHub token", r"\bgh[pousr]_[A-Za-z0-9]{30,}"),
    ("a private key", r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    ("a Cloudflare API token", r"(?i)cloudflare_api_token\s*[=:]\s*['\"]?[A-Za-z0-9_\-]{30,}"),
    ("a secret assigned in code or config", r"(?i)\b(?:BETTER_AUTH_SECRET|STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|ANTHROPIC_API_KEY|OPENAI_API_KEY|WEBHOOK_SECRET|CONFIRM_SECRET|HMAC_SECRET|[A-Z_]*SIGNING_KEY)\s*[=:]\s*['\"]?(?!\$\{|<|your|change|placeholder|xxx|\.\.\.|replace|example|test-only|dummy)[A-Za-z0-9+/=_\-]{16,}"),
]

def find_secrets(folder, only=None):
    """Returns [(path, line, what)]. Placeholders in .example files are fine; their real values are not."""
    hits = []
    files = only if only is not None else list(walk(folder))
    for p in files:
        if os.path.splitext(p)[1] not in TEXT_EXT and not os.path.basename(p).startswith(".dev.vars") and not os.path.basename(p).startswith(".env"): continue
        t = read(p)
        for what, pat in SECRET_PATTERNS:
            for m in re.finditer(pat, t):
                s = m.group(0)
                if re.search(r"(?i)(example|placeholder|your[-_]|xxxx|yyyy|\.\.\.|<[^>]+>|changeme|localhost:5432/|:password@|:pass@|:\*+@|postgres:postgres@|\$\{)", s): continue
                hits.append((p, ln(t, m.start()), what))
    return hits

def cmd_secrets(a):
    folder = a.folder.rstrip("/")
    rep = Report(f"secrets in {folder}", [f"every text file in `{folder}` except installed and built folders"])
    hits = find_secrets(folder)
    if not hits: rep.add("No key, token, password or connection string pattern found.")
    else:
        rep.add("| File | Line | Looks like |"); rep.add("| --- | --- | --- |")
        for p, n, what in hits:
            rep.add(f"| `{p}` | {n} | {what} |")
            rep.flag(f"`{p}` line {n} looks like {what}: if it is real and was ever committed, rotate it, then remove it")
    finish(rep, a.save)

# ---------- the bootcamp's rules ----------
# ---------- the bootcamp's rules ----------

ID_FIELD = r"\b(org_?[iI]d|orgId|companyId|company_id|tenantId|tenant_id|organizationId|userId|user_id|ownerId|personId)\b"

def rules_findings(step, n):
    """The stack, tenancy and safety rules (AGENTS.md: Tech stack, Multi-tenancy, Safety rules for the worker). Returns [(ok, label, detail)]."""
    out = []
    pkgs = {}
    for p in package_jsons(step):
        try: pkgs[p] = json.loads(read(p))
        except ValueError: out.append((False, f"`{p}` is valid JSON", "it doesn't parse"))
    deps = {}
    for p, j in pkgs.items():
        for k, v in {**j.get("dependencies", {}), **j.get("devDependencies", {})}.items(): deps.setdefault(k, []).append((p, v))
    scripts = set()
    for j in pkgs.values(): scripts |= set(j.get("scripts", {}))
    srcs = source_files(step)
    alltext = {p: strip_comments(read(p)) for p in srcs}
    cfgs = [p for p in walk(step) if os.path.basename(p) == "cloudflare.config.ts"]
    cfgtext = "\n".join(read(p) for p in cfgs)

    out.append((bool(pkgs), "The step has its own package.json files", "no package.json in the step: each part has its own (worker/, connector/, agent/, portal/, actions/)"))
    wcfg = [p for p in walk(step) if os.path.basename(p) in ("wrangler.jsonc", "wrangler.json", "wrangler.toml")]
    out.append((not wcfg, "No wrangler config: Workers are configured in cloudflare.config.ts", "still there: " + ", ".join(f"`{p}`" for p in wcfg[:3]) + " (convert with cf migrate, AGENTS.md Tech stack)"))
    out.append(("wrangler" not in deps, "No wrangler dependency", "wrangler is in " + ", ".join(f"`{p}`" for p, _ in deps.get("wrangler", [])[:3])))
    for p in cfgs:
        c = read(p)
        out.append((bool(re.search(r"compatibilityDate\s*:\s*['\"]\d{4}-\d{2}-\d{2}['\"]", c)), f"`{p}` sets compatibilityDate", "no compatibilityDate found"))
        out.append(("nodejs_compat" not in c, f"`{p}` has no nodejs_compat flag", "it still sets nodejs_compat (on by default from 2026-08-04)"))
        part = os.path.relpath(p, step).split(os.sep)[0]
        want = f"lsiw-step-{n:02d}-{part}" if part in PARTS else f"lsiw-step-{n:02d}"
        out.append((want in c or n == 25, f"`{p}` names the Worker {want}" if n != 25 else f"`{p}`: Worker name (the capstone may use its own)", f"`{want}` isn't in it: a name copied from an earlier step deploys over that step"))
    old = sorted({m for m in re.findall(r"lsiw-step-(\d\d)", cfgtext + "\n".join(json.dumps(j) for j in pkgs.values())) if int(m) != n})
    out.append((not old, "No earlier step's Worker name left in the config", f"still names lsiw-step-{', lsiw-step-'.join(old)}: rename everything to step {n:02d}"))
    zods = deps.get("zod", [])
    badz = [(p, v) for p, v in zods if not re.match(r"[\^~]?4\.", v)]
    out.append((bool(zods) and not badz, "Zod 4 in every part that uses it", ("zod is missing from every package.json" if not zods else "not Zod 4: " + ", ".join(f"`{p}` has {v}" for p, v in badz[:3]))))
    need = ["dev", "test", "typecheck"] + (["deploy"] if n >= 5 else []) + (["eval"] if n >= 8 else [])
    for s in need:
        out.append((s in scripts, f"A `{s}` script", f"no package.json in the step has a `{s}` script (AGENTS.md, Working in a step)"))
    for p, j in pkgs.items():
        d = j.get("scripts", {}).get("deploy", "")
        if "wrangler" in d: out.append((False, f"`{p}` deploys with cf", f"its deploy script runs wrangler: {d}"))
    if n >= 3:
        out.append(("@modelcontextprotocol/sdk" not in deps, "MCP SDK v2 (@modelcontextprotocol/server), not v1", "@modelcontextprotocol/sdk (v1) is a dependency"))
        mcpagent = [p for p, t in alltext.items() if re.search(r"\bMcpAgent\b", t)]
        out.append((not mcpagent, "No deprecated McpAgent class", "McpAgent appears in " + ", ".join(f"`{p}`" for p in mcpagent[:3])))
        conn = {p: t for p, t in alltext.items() if os.path.relpath(p, step).startswith("connector")}
        out.append((any("createMcpHandler" in t for t in conn.values()), "The connector uses createMcpHandler", "createMcpHandler isn't used in connector/"))
    # data kept in a Worker's memory between requests
    mem = []
    for p, t in alltext.items():
        if os.path.relpath(p, step).split(os.sep)[0] not in WORKER_PARTS: continue
        for m in re.finditer(r"^(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*(?:new\s+(?:Map|Set)\s*[<(]|\[\s*\])", t, re.M):
            name = m.group(1)
            if re.search(rf"\b{name}\.(?:set|push|add)\(", t): mem.append(f"`{p}` line {ln(t, m.start())} (`{name}`)")
    out.append((not mem, "No data kept in a deployed Worker's memory between requests", "a module-level collection is written to: " + "; ".join(mem[:3]) + " (check it is a constant, not data)"))
    if n >= 2:
        budget = [p for p, t in alltext.items() if re.search(r"(?i)(budget|max_?turns|maxTurns|max_?cost|spend_?limit|maxBudget)", t)]
        out.append((bool(budget), "A run budget in the code (turns, dollars, time)", "no budget, max turns or spend limit found in the code: every run needs one (Safety rules)"))
    if n >= 1:
        bad = []
        for p, t in alltext.items():
            for m in re.finditer(r"(?:input_schema|inputSchema|parameters)\s*[:=]\s*(?:z\.object\s*\()?\s*\{", t):
                win = braced(t, m.end() - 1)  # only this tool's schema, not the next tool's
                for f in re.findall(ID_FIELD + r"\s*:", win):
                    bad.append(f"`{p}` line {ln(t, m.start())} (`{f}`)")
        out.append((not bad, "No tool input takes a company or user ID", "a tool's input may let the model choose the company or person: " + "; ".join(sorted(set(bad))[:4]) + " (the tenant comes from identity, never from input)"))
    if n >= 3:
        sql = "\n".join(re.sub(r"--[^\n]*", "", read(p)) for p in walk(step) if p.endswith(".sql"))
        out.append(("FORCE ROW LEVEL SECURITY" in sql.upper(), "Migrations force row-level security", "no FORCE ROW LEVEL SECURITY in the step's .sql files"))
        out.append(("BYPASSRLS" not in re.sub(r"NOBYPASSRLS", "", sql.upper()), "No role is given BYPASSRLS", "a migration grants BYPASSRLS"))
        out.append((any("set_config" in t for t in alltext.values()), "The company is set per transaction with set_config", "set_config isn't used in the code"))
        out.append((os.path.exists(os.path.join(step, "ARCHITECTURE.md")), "ARCHITECTURE.md is in the step", "ARCHITECTURE.md is missing: you write it and keep it from step 3"))
    if n >= 6:
        cross = [p for p in test_files(step) if re.search(r"(?i)(cross[-_ ]?tenant|tenant[-_ ]?isolation|other company|another company|session[-_ ]?matrix|isolation)", read(p) + p)]
        out.append((bool(cross), "A cross-tenant test suite is in the step", "no test file mentions cross-tenant, isolation or the session matrix"))
    if n >= 12:
        out.append((os.path.isdir(os.path.join(step, "actions")), "The action layer (actions/) is in the step", "no actions/ folder: every governed action goes through the action layer"))
        arch = [p for p in walk(step) if p.endswith(os.path.join("scripts", "check-architecture.sh"))]
        out.append((bool(arch), "scripts/check-architecture.sh is in the step", "scripts/check-architecture.sh is missing (from step 12, CI runs it)"))
        writes = []
        for p, t in alltext.items():
            if os.path.relpath(p, step).startswith("actions"): continue
            for m in re.finditer(r"(?i)\b(?:insert\s+into|update|delete\s+from)\s+[\"'`]?(?:\w+\.)?(ledger|outbox|approvals?)\b", t):
                writes.append(f"`{p}` line {ln(t, m.start())} ({m.group(1)})")
        out.append((not writes, "Only actions/ writes ledger, outbox or approvals rows", "written outside the action layer: " + "; ".join(writes[:4])))
        inj = [p for p in test_files(step) if re.search(r"(?i)inject", read(p) + p)]
        out.append((bool(inj), "Injection tests built from supplier documents", "no test file mentions injection (every step from 12 keeps them)"))
    return out

# ---------- files and NOTES.md ----------

SKIP_FILES = {"NOTES.md", "README.md", "SUBMITTING.md", ".env", ".dev.vars", "work/trend.md", "output.md"}

def checklist(step):
    t = read(os.path.join(step, "README.md"))
    s = t.find("## Submission checklist")
    if s < 0: return ""
    e = t.find("\n## ", s + 5)
    return t[s:e if e > 0 else len(t)]

def required_files(step, n):
    """The files and run evidence the step's submission checklist names, plus NOTES.md."""
    out = [("NOTES.md", False)] + ([("run.md", False), ("trace.png", False)] if n in BUILD_STEPS else [])
    for item in checklist(step).splitlines():
        # A line that offers another way ("or, if you met Part I's gate, ...") makes its files optional.
        optional = bool(re.search(r"(?i)(\bor\b[^`]*\bif you\b|\(or your )", item))
        for p in re.findall(r"`([^`\s<>*]+)`", item):
            if p in SKIP_FILES or p.startswith("step-") or p in [x for x, _ in out]: continue
            if re.fullmatch(r"[\w./-]+\.(md|png|json|example|ts|sh)", p) or (p.endswith("/") and "/" in p[:-1] + "/"):
                out.append((p, optional and p.endswith(".png")))
    return out

def find_file(step, rel):
    """True if the file or folder is at that path in the step, or at that path inside one of its folders."""
    rel = rel.rstrip("/")
    if os.path.exists(os.path.join(step, rel)): return True
    for root, dirs, files in os.walk(step):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        cand = os.path.join(root, rel)
        if os.path.exists(cand): return True
    return False

URL_RE = re.compile(r"https://[^\s)>\]`]+")
VIDEO_RE = re.compile(r"https?://(?:www\.)?(?:youtu\.be|youtube\.com|loom\.com|drive\.google\.com|vimeo\.com)/\S+")

def notes_findings(step, n):
    p = os.path.join(step, "NOTES.md")
    if not os.path.exists(p): return [(False, "NOTES.md is in the step", "NOTES.md is missing")]
    t = read(p); out = []
    def line(name):
        m = re.search(rf"^\**{name}:?\**:?\s*(.+)$", t, re.M | re.I); return m.group(1).strip() if m else ""
    route, hours = line("Route"), line("Hours")
    out.append((bool(route) and "/" not in route, "A Route line (one route kept)", "no `Route:` line, or more than one route left in it (layout in docs/notes-template.md)"))
    out.append((bool(hours) and "___" not in hours and bool(re.search(r"\d", hours)), "An Hours line with your hours", "no `Hours:` line with numbers (layout in docs/notes-template.md)"))
    if n in BUILD_STEPS:
        model = line("Model")
        out.append((bool(model) and "..." not in model, "A Model line naming the model the worker ran on", "no `Model:` line (the model you ran the worker on, docs/notes-template.md)"))
    if 6 <= n <= 25:
        portal = line("Portal")
        out.append((bool(URL_RE.search(portal)), "A Portal line with this step's portal URL", "no `Portal:` line with an https URL (from step 6 the form asks for it)"))
        if URL_RE.search(portal) and "workers.dev" in portal and n != 25:
            out.append((f"step-{n:02d}" in portal, "The portal URL is this step's", f"`{portal}` names another step"))
    if n in BUILD_STEPS:
        pr = re.search(r"(?im)^practice:\s*(\d+)\s+of\s+(\d+)", t)
        out.append((bool(pr), "A practice record (`Practice: 11 of 13 (...)`)", "no `Practice: N of M` line: step 26 gathers it (the score is not graded)"))
        if pr and int(pr.group(1)) < int(pr.group(2)):
            out.append((bool(re.search(r"(?im)^missed:\s*\S", t)), "A `Missed:` line with each miss's domain and the section you re-read", "you missed some questions but there is no `Missed:` line"))
    if n >= 1:
        dec = t[t.lower().find("## decisions"):] if "## decisions" in t.lower() else ""
        out.append((bool(dec), "A Decisions table", "no `## Decisions` section in NOTES.md"))
        if dec:
            out.append((bool(re.search(r"(?im)^\|[^\n]*\|\s*Me\s*\|", dec)), "The Decisions table has a row marked **Me**", "no row with `Me` in its Who decided column: your design call is yours"))
    if n in MILESTONE_STEPS:
        out.append((bool(VIDEO_RE.search(t)), "A defence video link", "no YouTube, Loom, Google Drive or Vimeo link: this step ends a milestone and needs its defence"))
    if n == 25:
        out.append((len(set(VIDEO_RE.findall(t))) >= 2, "Two video links (defence and demo)", "the capstone needs a defence and a demo video"))
    refl = t[t.lower().rfind("reflection"):] if "reflection" in t.lower() else t[-1500:]
    for label, pat in (("what you learned", r"(?i)learn(?:ed|t)"), ("what was hard and how you got past it", r"(?i)hard"), ("what you will learn next on your own", r"(?i)next")):
        m = re.search(pat + r"[^\n]*?:[ \t]*(\S.{3,})", refl)
        out.append((bool(m), f"Reflection: {label}", f"the reflection line on {label} is missing or empty"))
    return out

def git_findings(step, n):
    out = []
    code, tracked = git("ls-files", "--", step)
    if code != 0:
        return [(None, "Git checks", "git isn't available here, so tracked files, tags and the design-call commit weren't checked")]
    files = tracked.splitlines()
    for bad, why in ((r"(^|/)\.dev\.vars$", "`.dev.vars` (local secrets)"), (r"(^|/)\.env$", "`.env` (local secrets)"), (r"(^|/)node_modules/", "`node_modules/`"),
                     (r"(^|/)\.wrangler/", "`.wrangler/`"), (r"(^|/)\.cloudflare/", "`.cloudflare/`"), (r"(^|/)dist/", "`dist/` (build output)")):
        hit = [f for f in files if re.search(bad, f)]
        out.append((not hit, f"{why} is not committed", f"{why} is tracked by git ({len(hit)} file(s), e.g. `{hit[0]}`)" if hit else ""))
    for pj in [f for f in files if os.path.basename(f) == "package.json"]:
        d = os.path.dirname(pj)
        lock = any(os.path.dirname(f) == d and os.path.basename(f) in ("package-lock.json", "pnpm-lock.yaml", "yarn.lock") for f in files)
        out.append((lock, f"A lockfile is committed beside `{pj}`", "no lockfile committed: pin versions"))
    if n >= 1:
        code, log = git("log", "--reverse", "--format=%H\t%s", "--", step)
        commits = [l.split("\t", 1) for l in log.splitlines() if "\t" in l]
        dc = [i for i, (h, s) in enumerate(commits) if re.search(r"(?i)design[ -]call", s)]
        if not commits:
            out.append((None, "The design call committed first", "nothing in this step is committed yet"))
        elif not dc:
            out.append((False, "A commit for the design call", f"no commit whose message names the design call (`step-{n:02d}: design call`): it is committed, AI closed, before Claude challenges it"))
        else:
            h = commits[dc[0]][0]
            code, files_dc = git("show", "--name-only", "--format=", h, "--", step)
            code_in_dc = [f for f in files_dc.splitlines() if re.search(r"\.(ts|tsx|js|mjs|sql)$", f)]
            out.append((not code_in_dc, "The design-call commit holds the decision, not code", f"commit `{h[:7]}` ({commits[dc[0]][1]}) also adds code: " + ", ".join(f"`{f}`" for f in code_in_dc[:3])))
            out.append(("NOTES.md" in files_dc, "The design-call commit changes NOTES.md", f"commit `{h[:7]}` doesn't touch the step's NOTES.md, where the Decisions table is"))
            if n in BUILD_STEPS:
                later = []
                for hh, _ in commits[dc[0] + 1:]:
                    c2, f2 = git("show", "--name-only", "--format=", hh, "--", step)
                    if any(re.search(r"\.(ts|tsx|js|mjs|sql)$", f) for f in f2.splitlines()): later.append(hh)
                out.append((bool(later), "Code was committed after the design call", "no commit after the design call changes the step's code: was the code committed with or before the decision?"))
    code, tags = git("tag", "-l", f"step-{n:02d}-done")
    out.append((None if not tags.strip() else True, f"Tag step-{n:02d}-done", "not tagged yet: tag the commit in GitHub Desktop once the step is finished" if not tags.strip() else ""))
    code, st = git("status", "--porcelain", "--", step)
    changed = [l for l in st.splitlines() if l.strip()]
    out.append((None if changed else True, "Everything is committed", f"{len(changed)} changed or new file(s) not committed yet (review them in GitHub Desktop)" if changed else ""))
    return out

def run_cmd(cmd, cwd, timeout=900):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, shell=isinstance(cmd, str))
        return r.returncode, (r.stdout + r.stderr)
    except subprocess.TimeoutExpired:
        return 124, "timed out"
    except OSError as e:
        return 127, str(e)

def tail(text, k=12):
    lines = [l for l in re.sub(r"\x1b\[[0-9;]*m", "", text).splitlines() if l.strip()]
    return lines[-k:]

def error_lines(text):
    """The lines that say what went wrong (errors, failed tests), not the stack trace under them."""
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    hits = [l for l in lines if re.search(r"(?i)(error|fail|✗|×|expected|assert)", l) and not l.startswith("at ")]
    if hits: return "What it said: " + " | ".join(dict.fromkeys(hits))[:500]
    return "Last lines: " + " | ".join(lines[-6:])[:500]

def run_findings(step, n, do_eval=False):
    out = []
    if not shutil.which("npm"):
        return [(None, "Typecheck and tests", "npm isn't installed here (the chat tab can't run them): run the check in your project thread or the Code tab")]
    pkgs = [p for p in package_jsons(step)]
    if not pkgs: return [(None, "Typecheck and tests", "no package.json in the step")]
    for pj in pkgs:
        d = os.path.dirname(pj)
        try: sc = json.loads(read(pj)).get("scripts", {})
        except ValueError: continue
        if not os.path.isdir(os.path.join(d, "node_modules")):
            out.append((None, f"`{d}`: typecheck and tests", "node_modules is missing: approve `npm install` there first (or run the check without --run)")); continue
        for s in ("typecheck", "test") + (("eval",) if do_eval else ()):
            if s not in sc: continue
            cmd = ["npm", "test", "--", "--run"] if s == "test" else ["npm", "run", s]
            code, text = run_cmd(cmd, d)
            out.append((code == 0, f"`{d}`: `npm {'run ' if s != 'test' else ''}{s}` passes", f"`npm {s}` in `{d}` exited with code {code}. " + error_lines(text)))
            summary = " / ".join(l.strip() for l in tail(text, 40) if re.search(r"(?i)(tests?\s+\d|passed|failed|error TS|Test Files|accuracy|score)", l))[:400]
            if code == 0 and summary: out.append((True, f"`{d}`: `{s}` summary", summary))
    if not do_eval and n >= 8:
        out.append((None, "The eval", "not run: it calls the model and spends from your workspace, so run `npm run eval` yourself, or ask for the check with --eval, and save `eval-report.md`"))
    for arch in [p for p in walk(step) if p.endswith(os.path.join("scripts", "check-architecture.sh"))]:
        d = os.path.dirname(os.path.dirname(arch))
        code, text = run_cmd(["bash", os.path.relpath(arch, d)], d, 300)
        out.append((code == 0, f"`{arch}` passes", f"it exited with code {code}: " + " | ".join(tail(text, 4))[:400]))
    return out

def mock_stems(root):
    stems = []
    for mf in glob.glob(os.path.join(root, "step-28-*", "mock-*", "questions.md")):
        for m in re.finditer(r"^\*\*\d+\.\*\* (.{40,}?)(?:\?|\*Choose)", read(mf), re.M):
            stems.append(m.group(1).strip().lower()[:70])
    return stems

def exam_findings(step, n):
    """No mock question copied into a file the learner wrote."""
    stems = mock_stems(os.path.dirname(os.path.abspath(step)) or ".")
    copied = []
    for p in walk(step):
        if not p.endswith(".md") or os.path.basename(p) == "README.md": continue
        if re.search(r"/step-28-[^/]+/mock-[ab]/", os.path.abspath(p)): continue
        low = read(p).lower()
        for st in stems:
            if st and st in low: copied.append(p); break
    return [(not copied, "No Mock A or Mock B question copied into a file you wrote", "a mock question appears in " + ", ".join(f"`{p}`" for p in copied[:3]) + ": record question numbers, domains and book sections only")]

def reports_findings(step):
    out = []
    for p in walk(step):
        if not p.endswith(".md"): continue
        t = read(p)
        if t.startswith("# Checker report:"):
            ok = sealed_ok(t)
            out.append((ok is not False, f"`{p}` is unedited", f"`{p}` was changed after the checker saved it: run that check again"))
    return out

# ---------- the live server (--live) ----------

LIVE_PROTOCOL = "2026-07-28"
AUTH_FROM = 4   # from step 4 the server is behind sign-in

def mcp_body(method, rid=1):
    return json.dumps({"jsonrpc": "2.0", "id": rid, "method": method, "params": {"_meta": {
        "io.modelcontextprotocol/protocolVersion": LIVE_PROTOCOL,
        "io.modelcontextprotocol/clientInfo": {"name": "work-checker", "version": "1"},
        "io.modelcontextprotocol/clientCapabilities": {}}}}).encode()

def http(url, data=None, headers=None, timeout=20):
    """One request with no retries. Returns (status, headers, body text), or (None, {}, reason) if it never reached a server."""
    import urllib.request, urllib.error
    req = urllib.request.Request(url, data=data, headers=headers or {}, method="POST" if data is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read(200000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), e.read(20000).decode("utf-8", "replace")
    except Exception as e:  # DNS, TLS, timeout, refused: the server wasn't reached
        return None, {}, f"{type(e).__name__}: {e}"[:200]

def mcp_json(body):
    """The JSON-RPC message in a plain JSON or an SSE (data:) response."""
    for chunk in [body] + [l[5:].strip() for l in body.splitlines() if l.startswith("data:")]:
        try:
            v = json.loads(chunk)
            if isinstance(v, dict) and ("result" in v or "error" in v): return v
        except ValueError:
            pass
    return None

MCP_URL_RE = re.compile(r"https://[^\s)>\]`]+/mcp\b")

def live_urls(step):
    """The connector's /mcp URL and the portal URL from NOTES.md."""
    t = read(os.path.join(step, "NOTES.md"))
    m = MCP_URL_RE.search(t)
    pm = re.search(r"^\**Portal:?\**:?\s*(https://\S+)", t, re.M | re.I)
    return (m.group(0) if m else None), (pm.group(1).rstrip(".,)") if pm else None)

def live_findings(step, n, url=None, portal=None):
    """Calls the deployed connector the way a client does, without signing in, and the portal's front page. Never sends a secret."""
    u0, p0 = live_urls(step)
    url, portal = url or u0, portal or p0
    out = []
    if n >= 3:
        if not url:
            out.append((False, "A connector /mcp URL to call", "no https://…/mcp URL in NOTES.md (the connector you deployed, `lsiw-step-NN-connector`), so it wasn't called"))
        else:
            h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream",
                 "MCP-Protocol-Version": LIVE_PROTOCOL, "Mcp-Method": "tools/list"}
            st, hd, body = http(url, mcp_body("tools/list"), h)
            if st is None:
                out.append((False, f"The connector answers at `{url}`", f"it couldn't be reached ({body}): is it deployed, and is the URL in NOTES.md right? (If the computer running the check has no network access, this line says nothing about the connector.)"))
            else:
                hd = {k.lower(): v for k, v in hd.items()}
                msg = mcp_json(body)
                tools = [x.get("name", "?") for x in (msg or {}).get("result", {}).get("tools", [])] if msg and "result" in msg else None
                out.append((tools is None, "The connector refuses a call without sign-in",
                            f"it answered HTTP {st} and listed {len(tools or [])} tool(s) to a caller who never signed in: anyone can read your companies' invoices" if tools is not None else f"it answered HTTP {st} to a caller who never signed in"))
                if tools is None:
                    out.append((st == 401, "It answers 401 without a token", f"it answered HTTP {st}, not 401: clients only start sign-in on a 401"))
                    www = hd.get("www-authenticate", "")
                    rm = re.search(r'resource_metadata="([^"]+)"', www)
                    out.append((bool(rm), "The 401 names its resource metadata (WWW-Authenticate)", "no `resource_metadata=\"…\"` in the WWW-Authenticate header" + (f" (header: `{www[:120]}`)" if www else "")))
                    if rm:
                        st2, _, b2 = http(rm.group(1), None, {"Accept": "application/json"})
                        try: meta = json.loads(b2) if st2 == 200 else {}
                        except ValueError: meta = {}
                        out.append((bool(meta.get("authorization_servers")), "The resource metadata names an authorization server", f"`{rm.group(1)}` answered HTTP {st2}" + ("" if st2 != 200 else " without `authorization_servers`")))
                    st3, _, b3 = http(url, mcp_body("tools/list"), {**h, "Authorization": "Bearer not-a-real-token"})
                    m3 = mcp_json(b3) if st3 else None
                    leaked = st3 == 200 and m3 is not None and "result" in m3
                    out.append((st3 is not None and not leaked, "It refuses a made-up token", f"it answered HTTP {st3} and a result to the token `not-a-real-token`" if leaked else f"the second call didn't reach the connector ({b3})"))
    if 6 <= n <= 25:
        if not portal:
            out.append((False, "A portal URL to call", "no `Portal:` line with an https URL in NOTES.md, so the portal wasn't called"))
        else:
            st, hd, body = http(portal, None, {"Accept": "text/html,application/json"})
            out.append((st is not None and st < 500, f"The portal answers at `{portal}`", f"it couldn't be reached ({body})" if st is None else f"it answered HTTP {st}"))
    out.append((None, "Anything behind sign-in", "the checker never signs in, so the worker's runs, the portal's pages and each company's data are yours to test, signed in as two different companies (your run.md, trace.png and portal.png)"))
    return out

def stepcheck_report(step, run, live=False, url=None, portal=None, do_eval=False):
    step = resolve(step); n = step_number(step)
    readme = os.path.join(step, "README.md")
    if not os.path.exists(readme): sys.exit(f"Can't find {readme}: run from the root of your fork.")
    rep = Report(f"step check of {step}", [f"`{readme}` (its Submission checklist)", f"the files in `{step}`", "git (tracked files, the design-call commit, tags, changes)"]
                 + (["`npm run typecheck`, `npm test` in each part, and the architecture check"] if run else []) + (["`npm run eval`"] if do_eval else [])
                 + (["the deployed connector and portal, called without signing in"] if live else []))
    sections = []
    rows = []
    for f, optional in required_files(step, n):
        ok = find_file(step, f)
        rows.append((True if ok else (None if optional else False), f"`{f}`", f"missing: fine only if the checklist's other way applies to you (see its line)" if optional else f"`{f}` is missing"))
    sections.append(("Files and run evidence the step asks for", rows))
    sections.append(("NOTES.md", notes_findings(step, n)))
    sections.append(("Git and the design call", git_findings(step, n)))
    hits = find_secrets(step)
    sections.append(("Secrets", ([(True, "No key, token, password or connection string in the step's files", "")] if not hits else []) + [(False, f"`{p}` line {k}", f"looks like {what}: if it is real and was ever committed, rotate it, then remove it") for p, k, what in hits]))
    if n in BUILD_STEPS:
        sections.append(("The bootcamp's stack, tenancy and safety rules (AGENTS.md)", rules_findings(step, n)))
    if n >= 1:
        sections.append(("Exam rules", exam_findings(step, n)))
    if n in BUILD_STEPS or n == 27:
        if run: sections.append(("Typecheck, tests, eval and architecture (--run)", run_findings(step, n, do_eval)))
        else: sections.append(("Typecheck, tests, eval and architecture", [(None, "Not run", "run again with --run in your project thread or the Code tab, after `npm install`")]))
    if live and n in BUILD_STEPS:
        sections.append(("The live connector and portal (--live)", live_findings(step, n, url, portal)))
    reps = reports_findings(step)
    if reps: sections.append(("Saved checker reports", reps))
    for title, items in sections:
        rep.add(f"**{title}**"); rep.add(""); rep.add("| Check | Result |"); rep.add("| --- | --- |")
        for ok, label, detail in items:
            if ok is True: rep.add(f"| {label} | yes{(': ' + detail) if detail and label.endswith('summary') else ''} |")
            elif ok is None: rep.add(f"| {label} | not checked: {detail} |")
            else:
                rep.add(f"| {label} | **no**: {detail} |"); rep.flag(f"{title}: {detail or label}")
        rep.add("")
    return rep

def cmd_stepcheck(a):
    finish(stepcheck_report(a.step, a.run, a.live, a.url, a.portal, a.eval), a.save)

def cmd_rules(a):
    step = resolve(a.step); n = step_number(step)
    rep = Report(f"rules in {step}", [f"the files in `{step}`"])
    rep.add("| Rule | Holds? |"); rep.add("| --- | --- |")
    for ok, label, detail in rules_findings(step, n):
        rep.add(f"| {label} | {'yes' if ok else '**no**: ' + detail} |")
        if not ok: rep.flag(detail)
    finish(rep, a.save)

# ---------- self-test ----------

def cmd_selftest(a):
    """Build a tiny fork, plant known mistakes, and show each one is caught."""
    me = os.path.abspath(__file__); results = []
    def case(name, ok): results.append((name, bool(ok)))
    root = tempfile.mkdtemp(prefix="wc-selftest-")
    def w(path, text):
        p = os.path.join(root, path); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w", encoding="utf-8").write(text)
    def run(*args):
        r = subprocess.run([sys.executable, "-I", me, *args], cwd=root, capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr
    has_git = shutil.which("git") is not None
    def commit(msg):
        if not has_git: return
        subprocess.run(["git", "add", "-A"], cwd=root)
        subprocess.run(["git", "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", msg], cwd=root)
    try:
        if has_git: subprocess.run(["git", "init", "-q"], cwd=root)
        readme = "# Step 12\n\n## Submission checklist\n\n- [ ] `run.md` and `trace.png` show a run\n- [ ] `eval-report.md` meets the target\n- [ ] `portal.png` shows the approval\n- [ ] Tagged `step-12-done`\n\n## References\n"
        good = "step-12-action-layer"
        pkg = lambda name, extra=None: json.dumps({"name": name, "scripts": {"dev": "cf dev", "deploy": "cf deploy", "typecheck": "cf workers types && tsc", "test": "vitest", "eval": "tsx evals/run.ts", **(extra or {})}, "dependencies": {"zod": "^4.1.0", "postgres": "3.4.0"}})
        w(f"{good}/README.md", readme)
        for part in ("worker", "connector", "portal", "actions"):
            w(f"{good}/{part}/package.json", pkg(part)); w(f"{good}/{part}/package-lock.json", "{}"); w(f"{good}/{part}/tsconfig.json", "{}")
        for part in ("connector", "portal", "actions"):
            w(f"{good}/{part}/cloudflare.config.ts", f"export default {{ name: 'lsiw-step-12-{part}', compatibilityDate: '2026-12-15' }}\n")
        w(f"{good}/connector/src/index.ts", "import { createMcpHandler } from 'agents/mcp/server'\nimport { z } from 'zod'\nconst PLANS = new Map([['free', 1]])\nexport async function tx() { await sql`select set_config('app.tenant_id', ${'x'}, true)` }\n")
        w(f"{good}/worker/src/loop.ts", "const budget = { maxTurns: 12, maxUsd: 0.5 }\nexport const tools = [{ name: 'list_invoices', input_schema: { type: 'object', properties: { status: { type: 'string' } } } }]\nconst ctx = { userId: session.userId }\n")
        w(f"{good}/actions/src/ledger.ts", "export const q = `INSERT INTO ledger (org_id) VALUES ($1)`\n")
        w(f"{good}/connector/migrations/001.sql", "ALTER TABLE invoices FORCE ROW LEVEL SECURITY;\nCREATE ROLE app NOLOGIN NOBYPASSRLS;\n")
        w(f"{good}/actions/test/cross-tenant.test.ts", "// cross-tenant suite\n")
        w(f"{good}/worker/test/injection.test.ts", "// supplier-document injection set\n")
        w(f"{good}/scripts/check-architecture.sh", "exit 0\n")
        w(f"{good}/ARCHITECTURE.md", "# Architecture\n")
        w(f"{good}/worker/.env.example", "ANTHROPIC_API_KEY=<your key>\n")
        for f in ("run.md", "trace.png", "eval-report.md", "portal.png"): w(f"{good}/{f}", "x")
        notes0 = "# Step 12 notes\n\nPortal: https://lsiw-step-12-portal.me.workers.dev\nModel: claude-sonnet-5-5\nRoute: Semester edition\nHours: in class 3 · at home 5 · total 8\n\nConnector: https://lsiw-step-12-connector.me.workers.dev/mcp\n"
        w(f"{good}/NOTES.md", notes0)
        commit("step-12: copy step 11")
        notes1 = notes0 + "\n## Decisions\n\n| Decision | Options | Who decided | Why | What would change it |\n| --- | --- | --- | --- | --- |\n| Approval tiers (design call) | one tier; two tiers | Me | risk | evidence |\n"
        w(f"{good}/NOTES.md", notes1)
        commit("step-12: design call")
        w(f"{good}/actions/src/outbox.ts", "export const o = 1\n")
        w(f"{good}/NOTES.md", notes1 + "\nPractice: 11 of 12 (1 B, 2 C)\nMissed: 4 (Domain 2, re-read 28.3)\n\n## Reflection\n\n- What I learned: rows, not prompts, approve payments\n- What was hard, and how I got past it: the outbox, by reading 28.4\n- What I will learn next on my own: Durable Objects\n")
        commit("step-12: action layer")
        # Planted fake secrets, assembled at run time so no secret-shaped
        # literal sits in this file (GitHub push protection would block it).
        FAKE_PG = "postgresql://owner:" + "Sup3r" + "S3cretPw" + "@ep-cool-1.neon.tech/db"
        FAKE_ANT = "-".join(["sk", "ant", "api03"]) + "-" + "Zx9" * 10
        bad = "step-13-guardrails-and-injection"
        w(f"{bad}/README.md", readme.replace("- [ ] Tagged `step-12-done`", "- [ ] `SECURITY.md` has the threat model\n- [ ] Tagged `step-13-done`"))
        w(f"{bad}/worker/package.json", json.dumps({"scripts": {"dev": "wrangler dev", "deploy": "wrangler deploy"}, "dependencies": {"@modelcontextprotocol/sdk": "1.0.0", "zod": "^3.23.0", "wrangler": "4.0.0"}}))
        w(f"{bad}/connector/wrangler.jsonc", "{}")
        w(f"{bad}/portal/cloudflare.config.ts", "export default { name: 'lsiw-step-12-portal', compatibilityFlags: ['nodejs_compat'] }\n")
        w(f"{bad}/portal/src/index.ts", "import { McpAgent } from 'agents/mcp'\nconst seen = new Map()\nseen.set('a', 1)\nconst url = '" + FAKE_PG + "'\nexport const q = `INSERT INTO approvals (id) VALUES (1)`\n")
        w(f"{bad}/worker/src/tools.ts", "export const tools = [{ name: 'pay', input_schema: { type: 'object', properties: { orgId: { type: 'string' } } } }]\n")
        w(f"{bad}/connector/migrations/001.sql", "ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;\nALTER ROLE app BYPASSRLS;\n")
        w(f"{bad}/worker/.env", "ANTHROPIC_API_KEY=" + FAKE_ANT + "\n")
        w(f"{bad}/NOTES.md", "# Step 13\n\nRoute: Semester edition / On my own\nHours: ___\n\nPractice: 9 of 13\n\nSome notes.\n")
        w(f"{bad}/step-check.md", "# Checker report: x\n\nbody\n\n" + SEAL + "0000000000000000\n")
        w(f"{bad}/work.md", "## Decisions\n")
        commit("step-13: everything at once, design call included")
        ex = "step-28-timed-practice"
        w(f"{ex}/README.md", "# Step 28\n\n## Submission checklist\n\n- [ ] `exam-day.md`, written by you\n- [ ] `booking.md`: your decision\n\n## References\n")
        w(f"{ex}/mock-a/questions.md", "# Mock A\n\n**1.** A worker holds an Anthropic API key inside its agent definition for every session it runs. What should change? *Choose one.*\n")
        w(f"{ex}/exam-day.md", "My plan. I saw: a worker holds an anthropic api key inside its agent definition for every session it runs\n")
        w(f"{ex}/NOTES.md", "Route: On my own\nHours: 4\n")
        commit("step-28: plan")
        c, o = run("stepcheck", good)
        case("a clean step has no exceptions", "## Exceptions to look into (0)" in o)
        if has_git:
            case("finds the design call committed before the code", "Code was committed after the design call | yes" in o and "The design-call commit holds the decision, not code | yes" in o)
        c, o = run("stepcheck", "step 13")
        for label, needle in [("missing run evidence", "`run.md` is missing"), ("a missing SECURITY.md", "`SECURITY.md` is missing"),
                              ("a wrangler config left behind", "wrangler.jsonc"), ("a wrangler dependency", "wrangler is in"),
                              ("an earlier step's Worker name", "`lsiw-step-13-portal` isn't in"), ("the nodejs_compat flag", "nodejs_compat"),
                              ("MCP SDK v1", "@modelcontextprotocol/sdk"), ("McpAgent", "McpAgent appears"), ("no createMcpHandler", "createMcpHandler isn't used"),
                              ("Zod 3", "not Zod 4"), ("a missing eval script", "`eval` script"), ("data kept in a Worker's memory", "`seen`"),
                              ("no run budget", "no budget"), ("a company ID in a tool's input", "`orgId`"), ("RLS not forced", "FORCE ROW LEVEL SECURITY"),
                              ("a BYPASSRLS grant", "grants BYPASSRLS"), ("no ARCHITECTURE.md", "ARCHITECTURE.md is missing"), ("no cross-tenant suite", "session matrix"),
                              ("no action layer", "no actions/ folder"), ("an approvals row written outside actions/", "written outside the action layer"),
                              ("no injection tests", "mentions injection"), ("no architecture check", "check-architecture.sh is missing"),
                              ("a connection string with a password", "Postgres connection string"), ("an Anthropic key", "Anthropic API key"),
                              ("two routes kept", "`Route:` line"), ("hours left blank", "`Hours:` line"), ("no Model line", "`Model:` line"),
                              ("no Portal line", "`Portal:` line"), ("misses with no Missed line", "no `Missed:` line"), ("no Decisions table", "no `## Decisions`"),
                              ("an empty reflection", "reflection line"), ("an edited checker report", "was changed after the checker saved it")]:
            case(f"catches {label}", needle in o)
        if has_git:
            case("catches .env committed", "`.env` (local secrets) is tracked" in o)
            case("catches no lockfile", "no lockfile committed" in o)
            case("catches code committed with the design call", "also adds code" in o)
            case("catches no code after the design call", "was the code committed with or before the decision?" in o)
        c, o = run("stepcheck", ex)
        case("exam step: catches a copied mock question", "record question numbers, domains and book sections only" in o)
        case("exam step: no build rules applied", "stack, tenancy and safety rules" not in o)
        if shutil.which("npm"):
            r = "step-09-prompts-and-structured-output"
            w(f"{r}/README.md", readme); w(f"{r}/worker/node_modules/.keep", "")
            w(f"{r}/worker/package.json", json.dumps({"scripts": {"typecheck": "node -e \"process.exit(0)\"", "test": "node -e \"console.log('Tests 3 failed');process.exit(1)\"", "eval": "node -e \"process.exit(0)\""}}))
            c, o = run("stepcheck", r, "--run")
            case("--run reports a passing typecheck", "`npm run typecheck` passes | yes" in o)
            case("--run catches failing tests", "`npm test` in" in o and "exited with code" in o)
            case("--run doesn't spend on the eval unless asked", "not run: it calls the model" in o)
        # --live against a local stand-in server (no network needed)
        import http.server, threading
        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def send(self, code, body, ctype="application/json", extra=None):
                self.send_response(code); self.send_header("Content-Type", ctype)
                for k, v in (extra or {}).items(): self.send_header(k, v)
                self.end_headers(); self.wfile.write(body.encode())
            def do_GET(self):
                if self.path == "/auth/meta": self.send(200, json.dumps({"resource": "x", "authorization_servers": ["http://127.0.0.1/"]}))
                elif self.path == "/portal": self.send(200, "<html>Sign in</html>", "text/html")
                else: self.send(404, "{}")
            def do_POST(self):
                self.rfile.read(int(self.headers.get("Content-Length", 0)))
                tools = json.dumps({"jsonrpc": "2.0", "id": 1, "result": {"tools": [{"name": "list_invoices"}]}})
                bearer = self.headers.get("Authorization", "")
                meta = {"WWW-Authenticate": f'Bearer resource_metadata="http://127.0.0.1:{port}/auth/meta"'}
                if self.path == "/auth/mcp": self.send(401, '{"error":"unauthorized"}', extra=meta)
                elif self.path == "/leaky/mcp": self.send(200, "event: message\ndata: " + tools + "\n\n", "text/event-stream")
                elif self.path == "/anytoken/mcp":
                    if bearer: self.send(200, tools)
                    else: self.send(401, "{}", extra=meta)
                else: self.send(500, "boom")
        srv = http.server.HTTPServer(("127.0.0.1", 0), H); port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        env = {**os.environ, "NO_PROXY": "127.0.0.1,localhost", "no_proxy": "127.0.0.1,localhost"}
        def runl(*args):
            r = subprocess.run([sys.executable, "-I", me, *args], cwd=root, capture_output=True, text=True, env=env)
            return r.stdout + r.stderr
        base = f"http://127.0.0.1:{port}"
        o = runl("stepcheck", good, "--live", "--url", base + "/auth/mcp", "--portal", base + "/portal")
        sec = o[o.find("The live connector and portal (--live)"):]
        case("--live: a connector behind sign-in passes, with metadata", "**no**" not in sec[:sec.find("\n\n**")] and "names an authorization server | yes" in o)
        case("--live: the portal answers", "The portal answers at" in o and "| yes" in sec)
        o = runl("stepcheck", good, "--live", "--url", base + "/leaky/mcp", "--portal", base + "/portal")
        case("--live: catches a connector open without sign-in", "anyone can read your companies' invoices" in o)
        o = runl("stepcheck", good, "--live", "--url", base + "/anytoken/mcp", "--portal", base + "/portal")
        case("--live: catches a connector that takes a made-up token", "It refuses a made-up token | **no**" in o)
        o = runl("stepcheck", good, "--live", "--url", "http://127.0.0.1:9/mcp", "--portal", "http://127.0.0.1:9/")
        case("--live: an unreachable connector and portal are reported", "couldn't be reached" in o and o.count("couldn't be reached") >= 2)
        srv.shutdown()
        c, o = run("secrets", bad)
        case("secrets finds both planted secrets", o.count("looks like") >= 2)
        c, o = run("stepcheck", good, "--save", f"{good}/step-check.md")
        t = open(os.path.join(root, good, "step-check.md")).read()
        case("a saved report carries a valid seal", sealed_ok(t) is True)
        case("an edit above the seal is caught", sealed_ok(t.replace("Exceptions", "Exception")) is False)
        # Claude often runs the checker from inside the step folder.
        w("SUBMITTING.md", "# Submitting\n"); w("step-00-readiness-check/README.md", "# Step 00\n")
        r = subprocess.run([sys.executable, "-I", me, "stepcheck", "."], cwd=os.path.join(root, good), capture_output=True, text=True)
        case("Run from inside the step folder: finds the fork root and checks that step", f"step check of {good}" in r.stdout)
        r = subprocess.run([sys.executable, "-I", me, "stepcheck", "12"], cwd=os.path.join(root, good, "worker"), capture_output=True, text=True)
        case("Run from a part folder with a step number: still finds the step", f"step check of {good}" in r.stdout)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    print("# work-checker self-test\n\n| Test | Result |\n| --- | --- |")
    for name, ok in results: print(f"| {name} | {'passed' if ok else 'FAILED'} |")
    badn = sum(1 for _, ok in results if not ok)
    print(f"\n{len(results) - badn} of {len(results)} tests passed." + (" Don't trust the code half until this is fixed." if badn else ""))
    sys.exit(1 if badn else 0)

def main():
    ap = argparse.ArgumentParser(description="work-checker for Build and Sell Self Improving AI Workers: rule-based checks, no AI.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    def common(p): p.add_argument("--save", help="also save the report as this Markdown file")
    p = sub.add_parser("stepcheck"); p.add_argument("step"); p.add_argument("--run", action="store_true", help="also run the typecheck and tests in each part, and the architecture check")
    p.add_argument("--eval", action="store_true", help="with --run: also run `npm run eval` (it calls the model and spends)")
    p.add_argument("--live", action="store_true", help="also call the deployed connector and portal from NOTES.md, without signing in")
    p.add_argument("--url", help="with --live: the connector's /mcp URL to call instead of the one in NOTES.md"); p.add_argument("--portal", help="with --live: the portal URL to call instead of the one in NOTES.md"); common(p); p.set_defaults(f=cmd_stepcheck)
    p = sub.add_parser("secrets"); p.add_argument("folder"); common(p); p.set_defaults(f=cmd_secrets)
    p = sub.add_parser("rules"); p.add_argument("step"); common(p); p.set_defaults(f=cmd_rules)
    p = sub.add_parser("selftest"); p.set_defaults(f=cmd_selftest)
    a = ap.parse_args()
    # Claude often runs from inside the step folder: work from the fork's root, whatever the folder.
    root = fork_root(os.getcwd())
    if root and a.cmd != "selftest":
        if getattr(a, "save", None): a.save = os.path.abspath(a.save)
        for k in ("step", "folder"):
            v = getattr(a, k, None)
            if v and os.path.isdir(v): setattr(a, k, os.path.relpath(os.path.abspath(v), root))
        os.chdir(root)
    a.f(a)

if __name__ == "__main__":
    main()
