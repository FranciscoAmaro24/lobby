#!/usr/bin/env bash
# Switches on the Requests page (web/README.md, "Requests"). Run it once, on your own computer. It asks for two keys, which go straight
# to GitHub and Cloudflare: nothing is shown, and nothing is kept here. Running it again replaces them.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=FranciscoAmaro24/lobby
gh auth status >/dev/null || { echo 'Sign in first: gh auth login'; exit 1; }
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login

cat <<'TEXT'

1 of 2: a key for Claude.
  Open https://platform.claude.com/ and make a workspace called "lobby requests" with a monthly spend limit,
  and a key in it. One request can cost up to $8, and there are at most five a day.
TEXT
read -rsp 'Paste the Claude key (it is not shown): ' CLAUDE; echo
[[ $CLAUDE == sk-ant-* ]] || { echo 'That does not look like a Claude key. Nothing was changed.'; exit 1; }

cat <<'TEXT'

2 of 2: a key that lets the site start the job on GitHub.
  Open https://github.com/settings/personal-access-tokens/new
  Repository access: only FranciscoAmaro24/lobby. Permissions: Actions, read and write. Nothing else.
  It stops working on the day you choose there; run this again with a new one then.
TEXT
read -rsp 'Paste the GitHub token (it is not shown): ' START; echo
[[ $START == github_pat_* ]] || { echo 'That does not look like a fine-grained token. Nothing was changed.'; exit 1; }

# The site and the job know each other by this. Nobody needs to see it.
SHARED=$(openssl rand -hex 32)
printf %s "$CLAUDE" | gh secret set REQUESTS_ANTHROPIC_KEY --repo $REPO
printf %s "$SHARED" | gh secret set REQUESTS_KEY --repo $REPO
printf %s "$SHARED" | npx wrangler secret put REQUESTS_KEY
printf %s "$START" | npx wrangler secret put GITHUB_TOKEN
# The job opens a pull request for each change, which GitHub only allows when this is on.
gh api -X PUT "repos/$REPO/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
printf '\nRequests are on: https://kiko-lobby.dev/requests/\n'
