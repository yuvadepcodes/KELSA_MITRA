#!/usr/bin/env sh
set -eu

REPO_ROOT="$(git rev-parse --show-toplevel)"
chmod +x "$REPO_ROOT/.githooks/prepare-commit-msg" "$REPO_ROOT/.githooks/commit-msg" "$REPO_ROOT/scripts/whack-commit.mjs" "$REPO_ROOT/scripts/generate-readme.mjs"
git config core.hooksPath .githooks

echo "wHACKiest Git hooks enabled (core.hooksPath = .githooks)."
echo "Test staged changes anytime with: npm run commit:analyze"
