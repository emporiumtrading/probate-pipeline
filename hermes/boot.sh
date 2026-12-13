#!/bin/bash
# boot.sh — configure Hermes for the probate pipeline on every start, then run the gateway.
# Everything here is rebuilt from the repo and the service's env on each boot; Hermes's own
# memories, sessions and cron jobs live in $HERMES_HOME (/opt/data, a persistent disk).
set -u
HH="${HERMES_HOME:-/opt/data}"
REPO="${PIPELINE_REPO:-emporiumtrading/probate-pipeline}"
WS="$HH/workspace/probate-pipeline"
log() { echo "[probate-hermes] $*"; }
# Hermes holds only its AI keys, the GitHub token and its own API key. Anything else that reaches
# this service by mistake is dropped before Hermes starts (it reaches Render through pipeline-ops).
for v in RENDER_API_KEY DATABASE_URL RESEND_API_KEY LOB_API_KEY DOCUSEAL_API_KEY PROXYPICS_API_KEY STRIPE_API_KEY STRIPE_TEST_API_KEY; do
  [ -n "${!v:-}" ] && log "dropping $v (Hermes doesn't hold it)"; unset "$v"
done
mkdir -p "$HH/workspace"
# 0. Disk guard (2026-12-13): the persistent disk is 1 GB. A bulk download (Florida's 1.8 GB corporate file) filled
# it and every chat reply failed with "No space left on device". Clean at every start, then check every 15 minutes in
# the background and clean when it passes 80% (hermes/disk-cleanup; Hermes can also run `disk-cleanup` itself).
/opt/probate/disk-cleanup --force 2>&1 | sed 's/^/[probate-hermes] /'
log "disk: $(df -h "$HH" 2>/dev/null | awk 'NR==2{print $3" used of "$2" ("$5")"}')"
( while true; do sleep 900; /opt/probate/disk-cleanup 2>&1 | sed 's/^/[probate-hermes] /'; done ) &
# Hermes doesn't pass its secrets to the commands it runs, so the two credentials its commands need are
# kept in private files only its own user can read: its key for the dashboard's ops door (pipeline-ops)
# and the GitHub token for git. Rewritten on every start.
SEC="$HH/.probate"; umask 077; mkdir -p "$SEC"; chmod 700 "$SEC"
printf '%s' "${API_SERVER_KEY:-}" > "$SEC/ops_key"

# 1. The pipeline repo is Hermes's workspace (CLAUDE.md there is loaded as project context).
if [ -n "${GITHUB_TOKEN:-}" ]; then
  # The token stays out of .git/config and the environment: git reads it from the private file.
  printf 'https://x-access-token:%s@github.com\n' "$GITHUB_TOKEN" > "$SEC/git-credentials"
  git config --global credential.helper "store --file $SEC/git-credentials"
  URL="https://github.com/${REPO}.git"
  if [ -d "$WS/.git" ]; then
    git -C "$WS" remote set-url origin "$URL"
    sync_ws() { git -C "$WS" fetch -q origin main && git -C "$WS" checkout -q main && git -C "$WS" pull -q --rebase origin main; }
    if ! sync_ws; then
      # A full disk or a crash can leave a stale lock or a half-done rebase/merge (2026-12-13). Clear those and try
      # once more; Hermes's own unpushed commits are never discarded.
      rm -f "$WS/.git/index.lock" "$WS/.git/HEAD.lock" "$WS/.git/refs/heads/main.lock"
      git -C "$WS" rebase --abort 2>/dev/null; git -C "$WS" merge --abort 2>/dev/null
      git -C "$WS" stash push -q -u -m "boot: uncommitted changes before resync $(date -u +%F)" 2>/dev/null
      if sync_ws; then log "working copy repaired and updated (any uncommitted changes are in 'git stash list')"
      else
        # Still failing: its unpushed commits conflict with main (2026-12-13: commits from 12/08, made before the disk
        # filled, conflicted with a week of main). Keep them on a local backup branch and start from main.
        git -C "$WS" rebase --abort 2>/dev/null; git -C "$WS" merge --abort 2>/dev/null
        git -C "$WS" checkout -q main 2>/dev/null
        B="hermes-unpushed-$(date -u +%Y%m%d-%H%M)"
        if [ -n "$(git -C "$WS" log --oneline origin/main..main 2>/dev/null)" ]; then git -C "$WS" branch "$B" main && log "unpushed commits kept on local branch $B"; fi
        git -C "$WS" reset -q --hard origin/main && log "working copy reset to origin/main" || log "pull failed; working copy kept as is: $(git -C "$WS" status -sb 2>&1 | head -1)"
      fi
    fi
  else
    git clone -q "$URL" "$WS" && log "workspace cloned" || log "clone failed"
  fi
  git -C "$WS" config credential.helper "store --file $SEC/git-credentials" 2>/dev/null
  git -C "$WS" config user.name "Hermes" 2>/dev/null
  git -C "$WS" config user.email "hermes@probate-pipeline.local" 2>/dev/null
else
  log "no GITHUB_TOKEN yet: Hermes can chat but can't work on the repo (the dashboard copies it here once RENDER_API_KEY is set)"
  mkdir -p "$WS"
fi

# 2. Model: Claude first, then NVIDIA, then OpenRouter, from whichever keys this service has.
PRIMARY=""; FALLBACKS=""
add_fb() { FALLBACKS="${FALLBACKS}  - provider: $1
    model: \"$2\"
"; }
# Economy (owner request 2026-11-27): Haiku by default; the hourly supervision runs on it all day, so it's the
# assistant's biggest steady cost. HERMES_CLAUDE_MODEL can raise it if the owner ever wants.
if [ -n "${ANTHROPIC_API_KEY:-}" ]; then PRIMARY="anthropic|${HERMES_CLAUDE_MODEL:-claude-haiku-5-5}"; fi
if [ -n "${NVIDIA_API_KEY:-}" ]; then
  export NVIDIA_BASE_URL="${NVIDIA_BASE_URL:-https://integrate.api.nvidia.com/v1}"
  # Don't pin a model NVIDIA may retire: ask what it offers now, test them, strongest first,
  # and keep the others as fallbacks so a model retired later is skipped without a restart.
  NV=$(python3 /opt/probate/pick_models.py nvidia --n 3 ${HERMES_NVIDIA_MODEL:+--prefer "$HERMES_NVIDIA_MODEL"} 2>/dev/null | tac)
  [ -z "$NV" ] && NV="meta/llama-3.3-70b-instruct" && log "couldn't list NVIDIA models; using the last-known one"
  log "NVIDIA models picked: $(echo $NV)"
  for m in $NV; do
    if [ -z "$PRIMARY" ]; then PRIMARY="nvidia|$m"; else add_fb nvidia "$m"; fi
  done
fi
if [ -n "${OPENROUTER_API_KEY:-}" ]; then
  # Same as NVIDIA (fixed 2026-11-28): OpenRouter retired the free Llama 3.3 the assistant was pinned to, and every
  # hourly check failed. Pick from the free models it offers now, tested, strongest first; the rest are fallbacks.
  OR=$(python3 /opt/probate/pick_models.py openrouter --n 3 ${HERMES_OPENROUTER_MODEL:+--prefer "$HERMES_OPENROUTER_MODEL"} 2>/dev/null | tac)
  [ -z "$OR" ] && OR="nvidia/nemotron-3-ultra-550b-a55b:free" && log "couldn't list OpenRouter models; using the last-known one"
  log "OpenRouter models picked: $(echo $OR)"
  for m in $OR; do
    if [ -z "$PRIMARY" ]; then PRIMARY="openrouter|$m"; else add_fb openrouter "$m"; fi
  done
fi
[ -z "$PRIMARY" ] && log "no AI key yet: add Claude or NVIDIA keys on the dashboard's Setup page"
PROV="${PRIMARY%%|*}"; MODEL="${PRIMARY#*|}"

cat > "$HH/config.yaml" <<YAML
# Written by /opt/probate/boot.sh on every start; edit hermes/boot.sh in the repo instead.
model:
  provider: "${PROV:-anthropic}"
  default: "${MODEL:-claude-sonnet-5-5}"
$( [ -n "$FALLBACKS" ] && printf 'fallback_providers:\n%s' "$FALLBACKS" )
# No browser (2026-12-13): the service has 512 MB, Hermes itself uses ~370 MB, and every Chromium start was
# killed for running out of memory (4 restarts that afternoon, each cutting off the owner's chat).
agent:
  disabled_toolsets:
    - browser
terminal:
  backend: local
  cwd: "$WS"
  timeout: 900
approvals:
  mode: smart
  unattended_mode: approve
  cron_mode: approve
  deny:
    - "git push --force*"
    - "git push -f*"
    - "git push*--force*"
    - "git reset --hard origin*"
    - "*--owner-approve-guardrails*"
    - "*guardrails.sha256*"
    - "rm -rf $HH*"
    - "rm -rf $WS"
    - "rm -rf ."
    - "rm -rf /*"
    - "git push*--delete*"
    - "git push* :main*"
    - "git push*+*"
    - "git branch -D main*"
    - "git filter-branch*"
    - "git rebase -i*"
    - "printenv*"
    - "env"
    - "env |*"
    - "*/proc/*/environ*"
    - "*API_SERVER_KEY*"
    - "*ANTHROPIC_API_KEY*"
    - "*NVIDIA_API_KEY*"
    - "*OPENROUTER_API_KEY*"
    - "*GITHUB_TOKEN*"
    - "git remote get-url*"
    - "git config --get remote*"
    - "cat .git/config*"
    - "*git config user.name*"
    - "*git -c user.name*"
    - "*GIT_AUTHOR_NAME*"
    - "*GIT_COMMITTER_NAME*"
    - "*--author*"
    - "*credential*"
    - "*.probate/*"
    - "*ops_key*"
cron:
  catch_up_missed: false
  # Only the hourly supervision job below; Hermes can't add jobs of its own (a planted
  # instruction could otherwise make itself permanent).
  allow_agent_scheduling: false
gateway:
  api_server:
    enabled: true
    host: "0.0.0.0"
    port: ${API_SERVER_PORT:-8642}
    model_name: "hermes"
YAML

# 3. Hermes's operating rules (persona), from the repo.
cp /opt/probate/SOUL.md "$HH/SOUL.md"

# 3b. AI fund (owner decision 2026-11-29): the hourly supervision runs on a free model, never on Claude; the owner's
# chats keep the main model. cron.model is the default for every scheduled job (Hermes docs: per-job pin, then
# cron.model, then the main model). With no free engine, supervision runs every 6 hours instead of every hour.
CRON_PROV=""; CRON_MODEL=""
if [ -n "${NV:-}" ]; then CRON_PROV="nvidia"; CRON_MODEL="$(echo "$NV" | head -1)"; fi
if [ -z "$CRON_MODEL" ] && [ -n "${OR:-}" ]; then CRON_PROV="openrouter"; CRON_MODEL="$(echo "$OR" | head -1)"; fi
SUPERVISE_EVERY="every 1h"
# OpenRouter's free tier is 50 requests a day for the whole account, shared with the scheduled runs (found
# 2026-11-29: hourly checks used it up). On OpenRouter alone, check every 4 hours; NVIDIA or $10 of OpenRouter credit
# (1,000 a day) brings back hourly checks.
if [ "$CRON_PROV" = "openrouter" ]; then
  ORFREE=$(python3 -c "import json,os,urllib.request as u; r=u.Request('https://openrouter.ai/api/v1/key',headers={'Authorization':'Bearer '+os.environ['OPENROUTER_API_KEY']}); print(json.load(u.urlopen(r,timeout=20)).get('data',{}).get('is_free_tier',True))" 2>/dev/null || echo True)
  if [ "$ORFREE" != "False" ]; then SUPERVISE_EVERY="every 4h"; log "OpenRouter free tier only: supervision every 4 hours to leave the 50 daily requests for the runs"; fi
fi
if [ -n "$CRON_MODEL" ]; then
  hermes config set cron.model "$CRON_MODEL" >/dev/null 2>&1 && hermes config set cron.model_provider "$CRON_PROV" >/dev/null 2>&1 \
    && log "scheduled jobs run on the free model $CRON_PROV/$CRON_MODEL" \
    || { log "couldn't set the scheduled-job model; supervision every 6 hours to protect the AI fund"; [ "$PROV" = "anthropic" ] && SUPERVISE_EVERY="every 6h"; }
elif [ "$PROV" = "anthropic" ]; then
  SUPERVISE_EVERY="every 6h"; log "no free engine for scheduled jobs: supervision every 6 hours to protect the AI fund"
fi

# 4. Autonomous supervision: once an hour, check the pipeline and fix what needs fixing.
if [ -f "$HH/.probate-cron-v1" ] && [ ! -f "$HH/.probate-cron-v2-$SUPERVISE_EVERY" ]; then   # schedule changed: recreate the job
  hermes cron remove probate-supervisor >/dev/null 2>&1; rm -f "$HH/.probate-cron-v1" "$HH"/.probate-cron-v2-*
fi
if [ ! -f "$HH/.probate-cron-v1" ] && [ -n "$PRIMARY" ]; then
  touch "$HH/.probate-cron-v2-$SUPERVISE_EVERY"
  hermes cron create "$SUPERVISE_EVERY" "Hourly supervision of the probate pipeline: follow the 'Hourly supervision' section of your SOUL.md. If nothing needs you, stop after the checks without writing anything." \
    --name probate-supervisor --workdir "$WS" >/dev/null 2>&1 && touch "$HH/.probate-cron-v1" && log "hourly supervision scheduled" || log "couldn't schedule supervision yet"
fi

hermes tools --summary 2>/dev/null | grep -i browser | head -3 | sed "s/^/tools: /" | while read -r l; do log "$l"; done
log "starting gateway: model ${PROV:-none} ${MODEL:-}, API on :${API_SERVER_PORT:-8642}"
cd "$WS"
exec hermes gateway run
