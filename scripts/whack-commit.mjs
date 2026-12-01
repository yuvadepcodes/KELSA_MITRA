#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

export const WHACK_CATEGORIES = [
  { prefix: 'whack', purpose: 'New features' },
  { prefix: 'unbreak', purpose: 'Bug fixes' },
  { prefix: 'polish', purpose: 'UI/UX improvements' },
  { prefix: 'brainwave', purpose: 'AI/ML implementations' },
  { prefix: 'experiment', purpose: 'Experiments and prototypes' },
  { prefix: 'blueprint', purpose: 'Architecture and refactoring' },
  { prefix: 'scribble', purpose: 'Documentation' },
  { prefix: 'tune', purpose: 'Performance improvements' },
  { prefix: 'checkpoint', purpose: 'Testing and validation' },
];

const VALID_PREFIXES = new Set(WHACK_CATEGORIES.map((c) => c.prefix));
const PREFIX_LINE_RE = new RegExp(`^(${WHACK_CATEGORIES.map((c) => c.prefix).join('|')}):\\s+\\S+`, 'i');

function runGit(args) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trimEnd();
  } catch {
    return '';
  }
}

function isInsideGitRepo() {
  return runGit(['rev-parse', '--is-inside-work-tree']) === 'true';
}

function getStagedSnapshot() {
  const statusOut = runGit(['diff', '--cached', '--name-status']);
  const statOut = runGit(['diff', '--cached', '--stat']);
  const diffOut = runGit(['diff', '--cached', '--unified=2']);

  const files = statusOut
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s+/);
      return { status: parts[0] || 'M', file: parts[parts.length - 1] || '' };
    });

  return { files, stat: statOut, diff: diffOut };
}

function addScore(scores, reasons, prefix, points, reason) {
  scores[prefix] = (scores[prefix] || 0) + points;
  if (reason) {
    reasons[prefix] = reasons[prefix] || [];
    if (!reasons[prefix].includes(reason)) reasons[prefix].push(reason);
  }
}

function extractAddedHunkTerms(diffText) {
  const addedLines = diffText
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => line.slice(1).trim());

  const fnNames = [];
  for (const line of addedLines) {
    const m =
      line.match(/(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z0-9_]+)/) ||
      line.match(/(?:export\s+)?const\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\(/) ||
      line.match(/app\.(?:get|post|put|delete|all)\(['"`]([^'"`]+)/);
    if (m && m[1]) fnNames.push(m[1]);
  }
  return { addedCount: addedLines.length, fnNames: [...new Set(fnNames)].slice(0, 4) };
}

function buildDescriptionFromFiles(prefix, files, diffText) {
  if (files.length === 0) return 'update repository changes';

  const { fnNames } = extractAddedHunkTerms(diffText);
  const fileNames = files.map((f) => path.basename(f.file));
  const primaryFile = fileNames[0] || 'project';
  const stem = primaryFile.replace(/\.[^.]+$/, '');
  const addedFiles = files.filter((f) => f.status.startsWith('A')).map((f) => path.basename(f.file));
  const allMd = files.every((f) => /\.(md|txt|rst)$/i.test(f.file));

  if (prefix === 'scribble' || allMd) {
    if (fileNames.some((n) => n.toLowerCase() === 'readme.md')) {
      return 'update project README documentation';
    }
    return `update documentation in ${fileNames.slice(0, 2).join(' and ')}`;
  }

  if (prefix === 'checkpoint') {
    return `add and update validation checks for ${stem}`;
  }

  if (prefix === 'brainwave') {
    if (fnNames.length > 0) {
      return `enhance AI pipeline (${fnNames.slice(0, 2).join(', ')})`;
    }
    return `update AI/voice integration in ${primaryFile}`;
  }

  if (prefix === 'polish') {
    return `refine UI layout and styling in ${fileNames.slice(0, 2).join(', ')}`;
  }

  if (prefix === 'unbreak') {
    if (fnNames.length > 0) {
      return `resolve issue in ${fnNames[0]} (${primaryFile})`;
    }
    return `fix edge-case handling in ${fileNames.slice(0, 2).join(', ')}`;
  }

  if (prefix === 'tune') {
    return `optimize caching and runtime performance in ${primaryFile}`;
  }

  if (prefix === 'blueprint') {
    if (files.some((f) => f.file.includes('.githooks') || f.file.includes('.github') || f.file.includes('scripts'))) {
      return 'add repository workflow hooks and automation scripts';
    }
    return `refactor architecture across ${fileNames.slice(0, 2).join(' and ')}`;
  }

  if (prefix === 'experiment') {
    return `prototype experimental workflow in ${primaryFile}`;
  }

  // Default: whack (New features)
  if (addedFiles.length > 0) {
    const label = addedFiles.slice(0, 2).map((n) => n.replace(/\.[^.]+$/, '')).join(' and ');
    return `add ${label} capability`;
  }
  if (fnNames.length > 0) {
    return `implement ${fnNames.slice(0, 2).join(' and ')} in ${stem}`;
  }
  return `add new functionality in ${fileNames.slice(0, 2).join(', ')}`;
}

export function classifyHeuristic(snapshot) {
  const { files, diff } = snapshot;
  const scores = {};
  const reasons = {};
  for (const cat of WHACK_CATEGORIES) {
    scores[cat.prefix] = 0;
    reasons[cat.prefix] = [];
  }

  const lowerDiff = diff.toLowerCase();

  for (const { status, file } of files) {
    const f = file.toLowerCase();

    if (/\.(md|mdx|txt|rst)$/.test(f) || f.startsWith('docs/')) {
      addScore(scores, reasons, 'scribble', 5, `docs file (${file})`);
    }
    if (/\.(test|spec)\.[jt]sx?$/.test(f) || /__tests__|pytest|cypress|playwright/.test(f)) {
      addScore(scores, reasons, 'checkpoint', 6, `test file (${file})`);
    }
    if (/(^|\/)(ai|ml|llm|model|gemini|voice|stt|tts|embed|predict|train)/.test(f)) {
      addScore(scores, reasons, 'brainwave', 5, `AI/voice module (${file})`);
    }
    if (/\.(css|scss|svg|png)$/.test(f) || /components\/|styles\/|tailwind|icon/.test(f)) {
      addScore(scores, reasons, 'polish', 4, `UI component/asset (${file})`);
    }
    if (/schema\.sql|tsconfig|vite\.config|vercel\.json|\.github\/|\.githooks\/|scripts\/|client\.[jt]s$/.test(f)) {
      addScore(scores, reasons, 'blueprint', 4, `architecture/config (${file})`);
    }
    if (/experiment|proto|sandbox|scratch|poc/.test(f)) {
      addScore(scores, reasons, 'experiment', 5, `prototype path (${file})`);
    }
    if (status.startsWith('A') && !/\.(md|test\.|spec\.)/.test(f)) {
      addScore(scores, reasons, 'whack', 4, `new file added (${file})`);
    }
    if (status.startsWith('R')) {
      addScore(scores, reasons, 'blueprint', 3, `renamed/moved (${file})`);
    }
  }

  // Diff content signals
  const patternRules = [
    { prefix: 'unbreak', re: /\b(fix|fixed|bug|error|null|undefined|fallback|catch|crash|timeout|race|guard|invalid)\b/g, weight: 2, label: 'error/fix keywords in diff' },
    { prefix: 'brainwave', re: /\b(gemini|elevenlabs|openai|anthropic|llm|prompt|transcrib|embedding|tensor|torch|sklearn|model_id)\b/g, weight: 2, label: 'AI/ML terms in diff' },
    { prefix: 'tune', re: /\b(cache|workbox|memo|usememo|usecallback|debounce|throttle|lazy|chunk|optimize|index|maxentries)\b/g, weight: 2, label: 'caching/performance terms' },
    { prefix: 'polish', re: /\b(classname|rounded-|px-|py-|text-|bg-|motion\.|animate|aria-|label|toast|modal|responsive)\b/g, weight: 1.5, label: 'UI/UX styling terms' },
    { prefix: 'checkpoint', re: /\b(describe\(|it\(|test\(|expect\(|assert|validate|verify|lint|tsc)\b/g, weight: 2, label: 'test/validation assertions' },
    { prefix: 'blueprint', re: /\b(refactor|extract|interface|schema|alter table|middleware|provider|workflow)\b/g, weight: 1.5, label: 'structural/schema keywords' },
    { prefix: 'experiment', re: /\b(experiment|prototype|wip|trial|beta)\b/g, weight: 2, label: 'experimental markers' },
    { prefix: 'whack', re: /\b(export (async )?function|app\.(get|post|all)|create|feature|webhook|endpoint|install)\b/g, weight: 1.5, label: 'new handler/feature exports' },
  ];

  for (const rule of patternRules) {
    const matches = lowerDiff.match(rule.re);
    if (matches && matches.length > 0) {
      addScore(scores, reasons, rule.prefix, Math.min(8, matches.length * rule.weight), rule.label);
    }
  }

  if (Object.values(scores).every((v) => v === 0)) {
    addScore(scores, reasons, 'whack', 2, 'general code update');
  }

  const ranked = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .filter(([, score]) => score > 0)
    .map(([prefix, score]) => ({
      prefix,
      score,
      reasons: reasons[prefix] || [],
      description: buildDescriptionFromFiles(prefix, files, diff),
    }));

  const top = ranked[0];
  const second = ranked[1];
  const totalTopTwo = (top?.score || 0) + (second?.score || 0);
  const isAmbiguous = Boolean(
    second &&
      top &&
      second.score >= top.score * 0.65 &&
      totalTopTwo > 0
  );

  return {
    source: 'heuristic',
    primaryPrefix: top?.prefix || 'whack',
    description: top?.description || 'update codebase',
    isAmbiguous,
    candidates: ranked.slice(0, 3),
  };
}

async function classifyWithGemini(snapshot, heuristic) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const fileList = snapshot.files.map((f) => `${f.status} ${f.file}`).join('\n').slice(0, 1500);
  const diffExcerpt = snapshot.diff.slice(0, 6500);

  const prompt = [
    'You are an intelligent Git commit classifier for the wHACKiest commit convention.',
    'Allowed prefixes (ONLY pick from these 9 exact lowercase prefixes):',
    WHACK_CATEGORIES.map((c) => `- ${c.prefix}: ${c.purpose}`).join('\n'),
    '',
    'Analyze the staged files and git diff below.',
    'Return strictly valid JSON (no markdown fences) with this exact shape:',
    '{"primaryPrefix":"<one of 9>","description":"<concise imperative lowercase description without prefix, max 68 chars>","isAmbiguous":true|false,"reasoning":"<1 short sentence>","candidates":[{"prefix":"<prefix>","description":"<description>","confidence":0.0}]}',
    '',
    'Staged Files:',
    fileList || '(none)',
    '',
    'Diff Excerpt:',
    diffExcerpt || '(empty)',
  ].join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    const primary = String(parsed.primaryPrefix || '').toLowerCase().trim();
    if (!VALID_PREFIXES.has(primary)) return null;

    const cleanDesc = String(parsed.description || heuristic.description)
      .replace(/^[a-z]+:\s*/i, '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 72);

    const candidates = Array.isArray(parsed.candidates)
      ? parsed.candidates
          .filter((c) => VALID_PREFIXES.has(String(c?.prefix || '').toLowerCase()))
          .slice(0, 3)
          .map((c) => ({
            prefix: String(c.prefix).toLowerCase(),
            description: String(c.description || cleanDesc)
              .replace(/^[a-z]+:\s*/i, '')
              .trim()
              .slice(0, 72),
            reasons: parsed.reasoning ? [String(parsed.reasoning)] : [],
            confidence: Number(c.confidence || 0),
          }))
      : heuristic.candidates;

    return {
      source: 'gemini',
      primaryPrefix: primary,
      description: cleanDesc || heuristic.description,
      isAmbiguous: Boolean(parsed.isAmbiguous ?? heuristic.isAmbiguous),
      reasoning: String(parsed.reasoning || ''),
      candidates: candidates.length > 0 ? candidates : heuristic.candidates,
    };
  } catch {
    return null;
  }
}

async function analyzeStaged() {
  const snapshot = getStagedSnapshot();
  if (snapshot.files.length === 0) {
    return { empty: true, snapshot, result: null };
  }
  const heuristic = classifyHeuristic(snapshot);
  const aiResult = await classifyWithGemini(snapshot, heuristic);
  return { empty: false, snapshot, result: aiResult || heuristic };
}

function promptInteractiveReview(analysis) {
  return new Promise((resolve) => {
    let ttyInput;
    try {
      ttyInput = fs.createReadStream('/dev/tty');
    } catch {
      resolve({ action: 'accept', message: `${analysis.primaryPrefix}: ${analysis.description}` });
      return;
    }

    const rl = readline.createInterface({
      input: ttyInput,
      output: process.stdout,
    });

    const candidates = analysis.candidates || [
      { prefix: analysis.primaryPrefix, description: analysis.description, reasons: [] },
    ];
    let selectedPrefix = analysis.primaryPrefix;
    let selectedDesc = analysis.description;

    const printBanner = () => {
      console.log('\n───────────────────────────────────────────────────────');
      console.log(`wHACKiest Commit Classifier (${analysis.source === 'gemini' ? 'AI' : 'Smart Static'})`);
      if (analysis.isAmbiguous && candidates.length > 1) {
        console.log('Multi-category / ambiguous diff detected! Top suggestions:');
        candidates.forEach((c, idx) => {
          const why = c.reasons?.length ? ` (${c.reasons.slice(0, 2).join(', ')})` : '';
          console.log(`  [${idx + 1}] ${c.prefix}: ${c.description}${why}`);
        });
      } else if (candidates[0]?.reasons?.length) {
        console.log(`Signals: ${candidates[0].reasons.slice(0, 2).join(', ')}`);
      }
      console.log(`\nSuggested commit:\n  ${selectedPrefix}: ${selectedDesc}`);
      console.log('───────────────────────────────────────────────────────');
    };

    printBanner();

    const askChoice = () => {
      rl.question(
        'Action — [Y] Approve | [e] Edit description | [1/2/3] Switch suggestion | [c] Pick prefix | [n] Abort: ',
        (answer) => {
          const cmd = (answer || '').trim().toLowerCase();
          if (cmd === '' || cmd === 'y' || cmd === 'yes') {
            rl.close();
            ttyInput.destroy();
            resolve({ action: 'accept', message: `${selectedPrefix}: ${selectedDesc}` });
            return;
          }
          if (cmd === 'n' || cmd === 'abort' || cmd === 'q') {
            rl.close();
            ttyInput.destroy();
            resolve({ action: 'abort', message: '' });
            return;
          }
          if (cmd === '1' || cmd === '2' || cmd === '3') {
            const pick = candidates[Number(cmd) - 1];
            if (pick) {
              selectedPrefix = pick.prefix;
              selectedDesc = pick.description;
              console.log(`Switched to -> ${selectedPrefix}: ${selectedDesc}`);
            }
            askChoice();
            return;
          }
          if (cmd === 'e' || cmd === 'edit') {
            rl.question(`Enter description for "${selectedPrefix}": `, (customDesc) => {
              const cleaned = (customDesc || '').trim();
              if (cleaned) {
                if (PREFIX_LINE_RE.test(cleaned)) {
                  const [p, ...rest] = cleaned.split(':');
                  selectedPrefix = p.trim().toLowerCase();
                  selectedDesc = rest.join(':').trim();
                } else {
                  selectedDesc = cleaned;
                }
              }
              console.log(`Updated -> ${selectedPrefix}: ${selectedDesc}`);
              askChoice();
            });
            return;
          }
          if (cmd === 'c' || cmd === 'category') {
            console.log(
              WHACK_CATEGORIES.map((c, i) => `  ${i + 1}) ${c.prefix.padEnd(11)} - ${c.purpose}`).join('\n')
            );
            rl.question('Choose number (1-9) or prefix name: ', (pickInput) => {
              const norm = (pickInput || '').trim().toLowerCase();
              const byNum = Number(norm);
              if (byNum >= 1 && byNum <= WHACK_CATEGORIES.length) {
                selectedPrefix = WHACK_CATEGORIES[byNum - 1].prefix;
              } else if (VALID_PREFIXES.has(norm)) {
                selectedPrefix = norm;
              }
              console.log(`Updated -> ${selectedPrefix}: ${selectedDesc}`);
              askChoice();
            });
            return;
          }
          askChoice();
        }
      );
    };

    askChoice();
  });
}

async function handleHook(msgFile, commitSource) {
  if (!msgFile) process.exit(0);
  if (['merge', 'squash', 'commit'].includes(commitSource)) {
    process.exit(0);
  }

  const existingMsg = fs.existsSync(msgFile) ? fs.readFileSync(msgFile, 'utf8') : '';
  const firstLine = existingMsg.split('\n')[0]?.trim() || '';

  // If developer explicitly passed `-m "whack: ..."` with valid prefix, keep it
  if (commitSource === 'message' && PREFIX_LINE_RE.test(firstLine)) {
    process.exit(0);
  }

  const { empty, result } = await analyzeStaged();
  if (empty || !result) process.exit(0);

  let finalMessage = `${result.primaryPrefix}: ${result.description}`;

  // If developer passed `-m "some custom msg"` without prefix, prepend classified prefix
  if (commitSource === 'message' && firstLine && !firstLine.startsWith('#')) {
    finalMessage = `${result.primaryPrefix}: ${firstLine}`;
  }

  const hasTty = fs.existsSync('/dev/tty');
  if (hasTty && process.env.WHACK_NON_INTERACTIVE !== '1') {
    const decision = await promptInteractiveReview({
      ...result,
      description: finalMessage.replace(/^[a-z]+:\s*/i, ''),
    });
    if (decision.action === 'abort') {
      console.error('Commit aborted by developer.');
      process.exit(1);
    }
    finalMessage = decision.message;
  }

  const comments = existingMsg
    .split('\n')
    .filter((l) => l.startsWith('#'))
    .join('\n');

  const nextContent = comments ? `${finalMessage}\n\n${comments}\n` : `${finalMessage}\n`;
  fs.writeFileSync(msgFile, nextContent, 'utf8');
}

function handleValidate(msgFile) {
  if (!msgFile || !fs.existsSync(msgFile)) process.exit(0);
  const content = fs.readFileSync(msgFile, 'utf8');
  const firstLine = content
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#'));

  if (!firstLine) {
    console.error('Empty commit message. Expected format: <prefix>: <description>');
    process.exit(1);
  }
  if (/^Merge\b/i.test(firstLine) || /^Revert\b/i.test(firstLine)) {
    process.exit(0);
  }
  if (!PREFIX_LINE_RE.test(firstLine)) {
    console.error(
      `Invalid commit prefix in "${firstLine}".\nExpected <prefix>: <description> where prefix is one of: ${[
        ...VALID_PREFIXES,
      ].join(', ')}`
    );
    process.exit(1);
  }
}

async function handleAnalyzeCli() {
  if (!isInsideGitRepo()) {
    console.log('Not inside a `.git` repository yet. Run `git init` (or run inside your cloned GitHub repo) and stage files with `git add` to classify.');
    return;
  }

  let { empty, snapshot, result } = await analyzeStaged();
  if (empty) {
    // Fallback preview against working tree changes for easy hackathon demo
    const statusOut = runGit(['status', '--short']);
    const diffOut = runGit(['diff', '--unified=2']);
    const files = statusOut
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const parts = l.split(/\s+/);
        return { status: parts[0] || 'M', file: parts[parts.length - 1] || '' };
      });

    if (files.length === 0) {
      console.log('No staged or unstaged changes found. Stage files with `git add` to classify.');
      return;
    }
    snapshot = { files, stat: statusOut, diff: diffOut };
    const heuristic = classifyHeuristic(snapshot);
    const aiResult = await classifyWithGemini(snapshot, heuristic);
    result = aiResult || heuristic;
    console.log('(Previewing unstaged workspace changes — run `git add` before committing)\n');
  }

  console.log('=== wHACKiest Commit Classification Report ===');
  console.log(`Files inspected : ${snapshot.files.map((f) => `${f.status} ${f.file}`).join(', ')}`);
  console.log(`Classifier mode : ${result.source}`);
  console.log(`Ambiguous/Multi : ${result.isAmbiguous ? 'Yes (multiple categories matched)' : 'No'}`);
  console.log(`Primary Message : ${result.primaryPrefix}: ${result.description}`);
  console.log('\nRanked Candidates:');
  result.candidates.forEach((c, idx) => {
    const why = c.reasons?.length ? ` — ${c.reasons.join('; ')}` : '';
    console.log(`  ${idx + 1}. ${c.prefix}: ${c.description}${why}`);
  });
}

const args = process.argv.slice(2);
if (args[0] === '--hook') {
  handleHook(args[1], args[2] || '').catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else if (args[0] === '--validate') {
  handleValidate(args[1]);
} else {
  handleAnalyzeCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
