#!/usr/bin/env bash
# What a session needs to know before it starts: run `bash tools/start.sh` first. It prints live state and where to read on, never a doc's text.
set -o pipefail
cd "$(dirname "$0")/.." || exit 1
say() { printf '\n%s\n' "$1"; }
cut_to() { cut -c1-"$1"; }

git fetch -q origin 2>/dev/null || echo "fetch failed: what follows about main may be old"
echo "here: $(git branch --show-current), $(git status --porcelain | wc -l) files changed, $(git rev-list --count HEAD..origin/main) behind main"
say "Last on main"
git log -5 --format='%h %cr: %s' origin/main | cut_to 110

say "Worktrees used in the last day (commits not in main, files changed)"
old=0 now=$(date +%s)
while read -r dir; do
  [ -d "$dir" ] && [ "$dir" != "$PWD" ] || continue
  if [ $((now - $(git -C "$dir" log -1 --format=%ct))) -gt 86400 ]; then old=$((old + 1)); continue; fi
  echo "$(basename "$dir") on $(git -C "$dir" branch --show-current): $(git -C "$dir" rev-list --count origin/main..HEAD), $(git -C "$dir" status --porcelain | wc -l)"
done < <(git worktree list --porcelain | sed -n 's/^worktree //p')
echo "and $old older"

say "Open pull requests (checks)"
gh pr list --json number,title,headRefName,statusCheckRollup \
  -q '.[] | "#\(.number) \(.title) [\(.headRefName)]: \([.statusCheckRollup[] | .conclusion // .state // "running" | if . == "" then "running" else ascii_downcase end] | unique | join(", "))"' 2>/dev/null | cut_to 140 | grep . || { gh auth status >/dev/null 2>&1 && echo none || echo unknown; }

say "Open issues, the last touched first"
gh issue list --limit 30 --search "sort:updated-desc" --json number,title,comments -q '.[] | "#\(.number) \(.title) (\(.comments | length) comments)"' 2>/dev/null | cut_to 110 || echo unknown

slice=$(printf '%s\n' docs/slice-*.md | sort -V | tail -1)
for doc in "$slice" docs/systems.md docs/engineering.md; do
  say "$doc, by line"
  grep -n '^## ' "$doc" | sed 's/:## /: /' | paste -sd '|' | sed 's/|/ | /g'
done
