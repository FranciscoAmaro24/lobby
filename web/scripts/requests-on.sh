#!/usr/bin/env bash
# Switches on the Requests page (web/README.md, "Requests"). Run it once, on your own computer. It asks for keys, which go straight
# to GitHub and Cloudflare: nothing is shown, and nothing is kept here. Running it again replaces them.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=FranciscoAmaro24/lobby
gh auth status >/dev/null || { echo 'Sign in first: gh auth login'; exit 1; }
command -v claude >/dev/null || { echo 'Claude Code is not installed here.'; exit 1; }
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login

cat <<'TEXT'

1 of 2: your Claude subscription, for what you ask for yourself.
  Your browser opens to sign in, and then a token is shown here, good for a year. Copy it.
  What is built uses up the same limits as your own work with Claude.
TEXT
SUBSCRIPTION= NAME=-
read -rp 'Use your subscription? [Y/n] ' YES
if [[ ! $YES =~ ^[Nn] ]]; then
  claude setup-token
  read -rsp 'Paste that token (it is not shown): ' SUBSCRIPTION; echo
  SUBSCRIPTION=$(tr -d '[:space:]' <<<"$SUBSCRIPTION") # a narrow window breaks it over two lines
  [[ $SUBSCRIPTION == sk-ant-oat* ]] || { echo 'That does not look like a token from claude setup-token. Nothing was changed.'; exit 1; }
  read -rp 'Your username in the lobby [kiko]: ' NAME; NAME=${NAME:-kiko}
fi

# A subscription is for its owner's own requests. Anyone else's need an API key.
PAID=
read -rp 'Will anyone besides you ask for things? That needs a paid API key. [y/N] ' YES
if [[ $YES =~ ^[Yy] || -z $SUBSCRIPTION ]]; then
  echo 'Open https://platform.claude.com/ and make a workspace called "lobby requests" with a monthly spend limit, and a key in it.'
  echo 'One request costs at most about $8.'
  read -rsp 'Paste the API key (it is not shown): ' PAID; echo
  [[ $PAID == sk-ant-* && $PAID != sk-ant-oat* ]] || { echo 'That does not look like an API key. Nothing was changed.'; exit 1; }
fi

cat <<'TEXT'

2 of 2: a key that lets the site start the job on GitHub.
  Open https://github.com/settings/personal-access-tokens/new
  Repository access: only FranciscoAmaro24/lobby. Permissions: Actions, read and write. Nothing else.
  It stops working on the day you choose there; run this again with a new one then.
TEXT
read -rsp 'Paste the GitHub token (it is not shown): ' START; echo
[[ $START == github_pat_* ]] || { echo 'That does not look like a fine-grained token. Nothing was changed.'; exit 1; }

# One that is left out is also taken away, if it was there from an earlier time.
secret() { if [[ -n $2 ]]; then printf %s "$2" | gh secret set "$1" --repo $REPO; else gh secret delete "$1" --repo $REPO 2>/dev/null || true; fi; }
# The site and the job know each other by this. Nobody needs to see it.
SHARED=$(openssl rand -hex 32)
secret REQUESTS_SUBSCRIPTION "$SUBSCRIPTION"
secret REQUESTS_ANTHROPIC_KEY "$PAID"
secret REQUESTS_KEY "$SHARED"
printf %s "$NAME" | npx wrangler secret put SUBSCRIBER
if [[ -n $PAID ]]; then printf yes; else printf no; fi | npx wrangler secret put REQUESTS_PAID
printf %s "$SHARED" | npx wrangler secret put REQUESTS_KEY
printf %s "$START" | npx wrangler secret put GITHUB_TOKEN
# The job opens a pull request for each change, which GitHub only allows when this is on.
gh api -X PUT "repos/$REPO/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
printf '\nRequests are on: https://kiko-lobby.dev/requests/\n'
