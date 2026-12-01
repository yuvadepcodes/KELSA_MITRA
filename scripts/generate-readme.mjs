#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dev-dist',
  '.next',
  '.vercel',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  'build',
  'coverage',
]);

function readFileSafe(filePath, maxChars = 12000) {
  try {
    if (!fs.existsSync(filePath)) return '';
    return fs.readFileSync(filePath, 'utf8').slice(0, maxChars);
  } catch {
    return '';
  }
}

function readJsonSafe(filePath) {
  const raw = readFileSafe(filePath, 60000);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function collectRepoFiles(rootDir, maxFiles = 180) {
  const results = [];
  function walk(dir, depth) {
    if (depth > 4 || results.length >= maxFiles) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        walk(fullPath, depth + 1);
      } else {
        results.push(relPath);
      }
    }
  }
  walk(rootDir, 0);
  return results;
}

function gatherContext(rootDir) {
  const pkg = readJsonSafe(path.join(rootDir, 'package.json'));
  const metadata = readJsonSafe(path.join(rootDir, 'metadata.json'));
  const requirementsTxt = readFileSafe(path.join(rootDir, 'requirements.txt'), 4000);
  const pyproject = readFileSafe(path.join(rootDir, 'pyproject.toml'), 4000);
  const goMod = readFileSafe(path.join(rootDir, 'go.mod'), 2000);
  const cargoToml = readFileSafe(path.join(rootDir, 'Cargo.toml'), 2000);

  const problemFiles = [
    'PROBLEM_STATEMENT.md',
    'HACKATHON.md',
    'PROJECT.md',
    'BRIEF.md',
  ];
  let problemStatement = '';
  for (const name of problemFiles) {
    const content = readFileSafe(path.join(rootDir, name), 6000);
    if (content) {
      problemStatement = content;
      break;
    }
  }

  const existingReadme = readFileSafe(path.join(rootDir, 'README.md'), 20000);
  const indexHtml = readFileSafe(path.join(rootDir, 'index.html'), 6000);
  const htmlTitleMatch = indexHtml.match(/<title>([^<]+)<\/title>/i);
  const htmlDescMatch = indexHtml.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  const readmeTitleMatch = existingReadme.match(/^#\s+(.+)$/m);
  const files = collectRepoFiles(rootDir);

  const deps = {
    ...(pkg?.dependencies || {}),
    ...(pkg?.devDependencies || {}),
  };

  const resolvedName =
    readmeTitleMatch?.[1]?.trim() ||
    htmlTitleMatch?.[1]?.split('—')[0]?.trim() ||
    pkg?.name ||
    metadata?.name ||
    path.basename(rootDir);

  const resolvedDesc =
    htmlDescMatch?.[1]?.trim() ||
    pkg?.description ||
    metadata?.description ||
    '';

  return {
    rootDir,
    projectName: resolvedName,
    description: resolvedDesc,
    scripts: pkg?.scripts || {},
    deps,
    requirementsTxt,
    pyproject,
    goMod,
    cargoToml,
    problemStatement,
    existingReadme,
    files,
  };
}

function classifyProjectCategory(ctx) {
  const hay = [
    ctx.description,
    ctx.problemStatement,
    Object.keys(ctx.deps).join(' '),
    ctx.requirementsTxt,
    ctx.pyproject,
    ctx.files.join(' '),
  ]
    .join('\n')
    .toLowerCase();

  const scores = {
    'AI/ML': 0,
    Fintech: 0,
    'Web Application': 0,
    'Developer Tool': 0,
  };

  if (/\b(torch|tensorflow|keras|scikit|sklearn|transformers|langchain|dataset|accuracy|f1|epoch|rag|llm|inference|vector)\b/.test(hay)) {
    scores['AI/ML'] += 5;
  }
  if (/\b(gemini|elevenlabs|openai|speech|stt|tts|voice)\b/.test(hay)) {
    scores['AI/ML'] += 2;
  }
  if (/\b(fintech|payment|stripe|razorpay|upi|wallet|ledger|invoice|bank|kyc|transaction|escrow|defi)\b/.test(hay)) {
    scores.Fintech += 5;
  }
  if (/\b(react|next|vue|svelte|vite|express|fastapi|django|flask|tailwind|leaflet|html|pwa|manifest|api\/)\b/.test(hay)) {
    scores['Web Application'] += 5;
  }
  if (/\b(cli|bin|hook|githooks|eslint|plugin|sdk|compiler|linter|action|workflow|devtool)\b/.test(hay)) {
    scores['Developer Tool'] += 4;
  }
  if (ctx.deps && Object.keys(ctx.deps).length === 0 && ctx.files.some((f) => f.startsWith('scripts/'))) {
    scores['Developer Tool'] += 4;
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  return sorted[0][1] > 0 ? sorted[0][0] : 'Web Application';
}

function extractCustomPreservedBlock(existingReadme) {
  const customMatch = existingReadme.match(
    /<!--\s*WHACK-README-CUSTOM-START\s*-->([\s\S]*?)<!--\s*WHACK-README-CUSTOM-END\s*-->/i
  );
  if (customMatch && customMatch[1].trim()) {
    return customMatch[1].trim();
  }

  // Also preserve explicit ## Live App / ## Demo / ## Team / ## License sections if not inside auto block
  const preservedSections = [];
  const headingMatches = existingReadme.split(/\n(?=##\s+)/);
  for (const section of headingMatches) {
    if (/^##\s+(Demo|Live\s+App|Team|Contributors|Credits|Hackathon\s+Notes)\b/i.test(section.trim())) {
      preservedSections.push(section.trim());
    }
  }
  return preservedSections.join('\n\n');
}

function extractTechStack(ctx) {
  const stack = [];
  const depKeys = Object.keys(ctx.deps);
  const checkMap = [
    ['react', 'React'],
    ['next', 'Next.js'],
    ['vue', 'Vue'],
    ['vite', 'Vite'],
    ['tailwindcss', 'Tailwind CSS'],
    ['typescript', 'TypeScript'],
    ['express', 'Express'],
    ['@supabase/supabase-js', 'Supabase (PostgreSQL / Realtime)'],
    ['leaflet', 'Leaflet Maps'],
    ['framer-motion', 'Framer Motion'],
    ['vite-plugin-pwa', 'PWA (Workbox)'],
    ['prisma', 'Prisma ORM'],
    ['drizzle-orm', 'Drizzle ORM'],
    ['@google/genai', 'Gemini SDK'],
  ];

  for (const [pkgName, label] of checkMap) {
    if (depKeys.includes(pkgName)) stack.push(label);
  }
  if (ctx.requirementsTxt) {
    if (/fastapi/i.test(ctx.requirementsTxt)) stack.push('FastAPI');
    if (/flask/i.test(ctx.requirementsTxt)) stack.push('Flask');
    if (/torch|pytorch/i.test(ctx.requirementsTxt)) stack.push('PyTorch');
    if (/scikit-learn/i.test(ctx.requirementsTxt)) stack.push('scikit-learn');
  }
  if (ctx.files.some((f) => f.includes('api/telegram/'))) stack.push('Telegram Bot Webhook');
  if (ctx.files.some((f) => f.includes('api/sms/'))) stack.push('MacroDroid SMS/Missed-Call Gateway');
  if (ctx.files.some((f) => f.includes('api/voice/'))) stack.push('Server-Side Voice AI Proxy');
  if (ctx.files.some((f) => f.startsWith('.githooks/'))) stack.push('wHACKiest Git Pre-Commit Classifier');

  return [...new Set(stack)];
}

function generateDeterministicReadme(ctx, category) {
  const stack = extractTechStack(ctx);
  const apiRoutes = ctx.files.filter((f) => f.startsWith('api/') && /\.[jt]s$/.test(f));
  const components = ctx.files.filter((f) => f.includes('/components/') && /\.[jt]sx$/.test(f));
  const scriptsList = Object.entries(ctx.scripts).map(([k, v]) => `- \`npm run ${k}\` — \`${v}\``);
  const preserved = extractCustomPreservedBlock(ctx.existingReadme);
  const hasLicense = ctx.files.includes('LICENSE');

  const lines = [];
  lines.push(`# ${ctx.projectName}`);
  lines.push('');
  if (ctx.description) {
    lines.push(`> ${ctx.description}`);
    lines.push('');
  }
  lines.push(`**Detected Category:** \`${category}\``);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## Overview');
  lines.push('');
  lines.push(
    ctx.problemStatement
      ? ctx.problemStatement.trim().slice(0, 1200)
      : ctx.description || `${ctx.projectName} is a ${category} built with ${stack.slice(0, 5).join(', ') || 'modern tooling'}.`
  );
  lines.push('');

  if (category === 'AI/ML') {
    lines.push('## Models & AI Pipeline');
    lines.push('');
    lines.push(`- **Core Stack:** ${stack.join(', ') || 'Custom ML Pipeline'}`);
    if (apiRoutes.length) {
      lines.push(`- **Inference Endpoints:** ${apiRoutes.map((r) => `\`/${r.replace(/\.[jt]s$/, '')}\``).join(', ')}`);
    }
    lines.push('');
    lines.push('## Datasets & Inputs');
    lines.push('');
    lines.push('- Document dataset sources, feature schemas, or real-time audio/text input streams used by the pipeline.');
    lines.push('');
    lines.push('## Evaluation & Metrics');
    lines.push('');
    lines.push('- Add accuracy, latency, WER, or benchmark metrics observed during testing.');
    lines.push('');
  } else if (category === 'Fintech') {
    lines.push('## Financial Use Case');
    lines.push('');
    lines.push(`- Built to streamline trusted payment and ledger workflows using ${stack.join(', ') || 'secure APIs'}.`);
    lines.push('');
    lines.push('## Transaction Workflows');
    lines.push('');
    if (apiRoutes.length) {
      lines.push(apiRoutes.map((r) => `- \`/${r.replace(/\.[jt]s$/, '')}\``).join('\n'));
    } else {
      lines.push('- End-to-end validation, confirmation, and state persistence.');
    }
    lines.push('');
    lines.push('## Security & Compliance Considerations');
    lines.push('');
    lines.push('- Keep secrets strictly in server-side environment variables and validate all webhook signatures and inputs.');
    lines.push('');
  } else if (category === 'Developer Tool') {
    lines.push('## Installation');
    lines.push('');
    lines.push('```bash');
    lines.push('npm install');
    if (ctx.scripts['hooks:install']) lines.push('npm run hooks:install');
    lines.push('```');
    lines.push('');
    lines.push('## Commands & Integrations');
    lines.push('');
    lines.push(scriptsList.length ? scriptsList.join('\n') : '- Run scripts inside `scripts/` directly with Node.js.');
    lines.push('');
  } else {
    // Web Application (adaptive sections)
    lines.push('## Key Features & Modules');
    lines.push('');
    if (components.length) {
      lines.push(`- **Interactive UI Modules:** ${components.map((c) => `\`${path.basename(c, path.extname(c))}\``).join(', ')}`);
    }
    if (apiRoutes.length) {
      lines.push(`- **Backend & Webhook Endpoints:** ${apiRoutes.map((r) => `\`/${r.replace(/\.[jt]s$/, '')}\``).join(', ')}`);
    }
    if (ctx.files.includes('supabase/schema.sql')) {
      lines.push('- **Database Schema:** PostgreSQL / Supabase schema defined in `supabase/schema.sql`.');
    }
    if (ctx.files.some((f) => f.includes('.githooks/'))) {
      lines.push('- **Developer Workflow Automation:** Intelligent `wHACKiest` commit hooks & GitHub Action README sync.');
    }
    lines.push('');
    lines.push('## Architecture & Tech Stack');
    lines.push('');
    lines.push(stack.map((item) => `- ${item}`).join('\n') || '- Standard Web Stack');
    lines.push('');
    lines.push('## Installation & Usage');
    lines.push('');
    lines.push('```bash');
    lines.push('npm install');
    lines.push('cp .env.example .env');
    lines.push(ctx.scripts.dev ? 'npm run dev' : 'npm start');
    lines.push('```');
    if (scriptsList.length) {
      lines.push('');
      lines.push('### Available Scripts');
      lines.push(scriptsList.join('\n'));
    }
    lines.push('');
  }

  lines.push('## Repository Structure');
  lines.push('');
  lines.push('```text');
  lines.push(ctx.files.slice(0, 35).join('\n'));
  if (ctx.files.length > 35) lines.push(`... (+${ctx.files.length - 35} more files)`);
  lines.push('```');
  lines.push('');

  if (preserved) {
    lines.push('<!-- WHACK-README-CUSTOM-START -->');
    lines.push(preserved);
    lines.push('<!-- WHACK-README-CUSTOM-END -->');
    lines.push('');
  }

  if (hasLicense) {
    lines.push('## License');
    lines.push('');
    lines.push('Licensed under [`LICENSE`](./LICENSE).');
    lines.push('');
  }

  return lines.join('\n');
}

async function generateWithGemini(ctx, category) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const preserved = extractCustomPreservedBlock(ctx.existingReadme);
  const stack = extractTechStack(ctx);

  const categoryGuidance = {
    'AI/ML': 'Include dedicated sections for Models & Pipeline, Datasets/Inputs, Evaluation Metrics, and Setup.',
    Fintech: 'Include dedicated sections for Financial Use Case, Transaction Workflows, Security Considerations, and Setup.',
    'Web Application': 'Include dedicated sections for Key Features, System Architecture, API Endpoints, Installation & Usage, and Deployment.',
    'Developer Tool': 'Include dedicated sections for Installation, CLI Commands & Hooks, Integrations, and Configuration.',
  };

  const prompt = [
    `Generate a clean, accurate, personalized README.md for the repository "${ctx.projectName}".`,
    `Detected Project Category: ${category}`,
    `Guidance: ${categoryGuidance[category] || categoryGuidance['Web Application']}`,
    '',
    'Rules:',
    '1. Ground every feature, file path, script, and technology strictly in the repository context below. Do NOT invent fake metrics or non-existent files.',
    '2. Avoid generic boilerplate filler; adapt structure specifically to this project.',
    '3. Preserve any factual live URLs, team/demo notes, or custom details from the existing README.',
    '4. Wrap any preserved custom section or user notes inside <!-- WHACK-README-CUSTOM-START --> ... <!-- WHACK-README-CUSTOM-END --> if present.',
    '5. Output pure Markdown only (no wrapping ```markdown fence).',
    '',
    `Description: ${ctx.description}`,
    `Detected Tech Stack: ${stack.join(', ')}`,
    `Scripts: ${JSON.stringify(ctx.scripts)}`,
    '',
    'Problem Statement (if provided):',
    ctx.problemStatement || '(none provided — infer from repo structure and existing README)',
    '',
    'Repository Files:',
    ctx.files.slice(0, 70).join('\n'),
    '',
    'Existing README.md (preserve relevant factual content):',
    ctx.existingReadme.slice(0, 8000) || '(none)',
    preserved ? `\nCustom Preserved Content:\n${preserved}` : '',
  ].join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.25 },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const md = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!md || md.length < 150) return null;
    return md.replace(/^```markdown\s*/i, '').replace(/```\s*$/, '').trim() + '\n';
  } catch {
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const shouldWrite = args.includes('--write');
  const rootDir = process.cwd();

  const ctx = gatherContext(rootDir);
  const category = classifyProjectCategory(ctx);

  const aiReadme = await generateWithGemini(ctx, category);
  const generated = aiReadme || generateDeterministicReadme(ctx, category);
  const mode = aiReadme ? 'gemini' : 'deterministic-analyzer';

  if (shouldWrite) {
    const targetPath = path.join(rootDir, 'README.md');
    const current = readFileSafe(targetPath, 100000);
    if (current.trim() === generated.trim()) {
      console.log(`README.md is already up to date (${category} / ${mode}).`);
      return;
    }
    fs.writeFileSync(targetPath, generated, 'utf8');
    console.log(`Updated README.md for category "${category}" using ${mode}.`);
  } else {
    console.log(`=== Preview (${category} / ${mode}) — pass --write to save README.md ===\n`);
    console.log(generated);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
