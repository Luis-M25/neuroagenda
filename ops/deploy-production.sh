#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
export GIT_TERMINAL_PROMPT=0 NEXT_TELEMETRY_DISABLED=1

repo=Luis-M25/neuroagenda
branch=fix/mvp-cierre
base="$HOME/.local/share/neuroagenda"
live="$HOME/neuroagenda"
shared="$base/shared"
remote="https://github.com/$repo.git"

mkdir -p "$base/releases" "$base/rollback"
exec 9>"$base/deploy.lock"
flock -n 9 || exit 0

# Si GitHub no responde (p. ej. 502 o 504), se reintenta en el próximo ciclo del temporizador.
if ! ci=$(curl -fsS --retry 3 --retry-delay 5 --max-time 12 \
  "https://api.github.com/repos/$repo/actions/workflows/ci.yml/runs?branch=fix%2Fmvp-cierre&event=push&per_page=1"); then
  echo 'GitHub no respondió; se reintentará en el próximo ciclo.' >&2
  exit 0
fi
approved=$(printf '%s' "$ci" | python3 -c '
import json, sys
try:
    runs = json.load(sys.stdin)["workflow_runs"]
except (ValueError, KeyError):
    runs = []
if runs:
    run = runs[0]
    if (run["status"], run["conclusion"], run["event"], run["head_branch"], run["head_repository"]["full_name"]) == (
        "completed", "success", "push", "fix/mvp-cierre", "Luis-M25/neuroagenda"
    ):
        print(run["head_sha"], run["id"], run["run_attempt"])
')
[[ -n "$approved" ]] || exit 0
read -r sha run_id attempt <<<"$approved"
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$run_id" =~ ^[0-9]+$ && "$attempt" =~ ^[0-9]+$ ]]
[[ "$(cat "$base/deployed.sha" 2>/dev/null || true)" != "$sha" ]] || exit 0
[[ "$(cat "$base/deploy-attempt" 2>/dev/null || true)" != "$approved" ]] || exit 0

head_sha() {
  git ls-remote --exit-code "$remote" "refs/heads/$branch" | cut -f1
}
[[ "$(head_sha)" == "$sha" ]] || exit 0
test -r "$shared/backend.env"
test -r "$shared/frontend.env.production"
test -r "$shared/config.yml"
test -d "$shared/uploads"
printf '%s\n' "$approved" > "$base/deploy-attempt"
release=$(mktemp -d "$base/releases/git-${sha:0:12}.XXXXXXXX")
printf 'Preparando %s (CI %s, intento %s) en %s\n' "$sha" "$run_id" "$attempt" "$release"

git clone --quiet --no-checkout --depth 1 --branch "$branch" "$remote" "$release"
if [[ "$(git -C "$release" rev-parse HEAD)" != "$sha" ]]; then
  echo 'La rama avanzó durante la preparación; se esperará el CI del nuevo commit.'
  exit 0
fi
git -C "$release" checkout --quiet --detach "$sha"
ln -s "$shared/backend.env" "$release/backend/.env"
ln -s "$shared/uploads" "$release/backend/uploads"
ln -sfn "$shared/frontend.env.production" "$release/frontend/.env.production"
ln -sfn "$shared/config.yml" "$release/config.yml"

(cd "$release/backend" && npm ci --no-audit && npm run prisma:generate && npm run build &&
  ./node_modules/.bin/prisma migrate status)
(cd "$release/frontend" && npm ci --no-audit && npm run build)
[[ "$(head_sha)" == "$sha" ]] || exit 0

restart() {
  sudo -n /usr/local/sbin/neuroagenda-restart "$1"
}
probe() {
  curl -kfSs --retry 12 --retry-delay 1 --retry-connrefused --max-time 5 "$1" -o /dev/null
}

switch_link="$base/.switch-$$"
old=''
initial=false
cutover=false
rollback() {
  local status=$?
  if [[ "$cutover" == true && "$status" != 0 ]]; then
    echo 'Falló la verificación; restaurando la versión anterior.' >&2
    set +e
    if [[ "$initial" == true ]]; then
      if [[ -L "$live" ]]; then unlink "$live"; fi
      mv -T -- "$old" "$live"
    else
      ln -sfn "$old" "$switch_link"
      mv -Tf -- "$switch_link" "$live"
    fi
    restart backend
    restart frontend
  fi
  return "$status"
}
trap rollback EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
ln -s "$release" "$switch_link"
if [[ -L "$live" ]]; then
  old=$(readlink -f "$live")
else
  test -d "$live"
  initial=true
  old=$(mktemp -d "$base/rollback/antes-de-cd.XXXXXXXX")/neuroagenda
  mv -T -- "$live" "$old"
fi
cutover=true
mv -Tf -- "$switch_link" "$live"
restart backend
probe https://127.0.0.1/api/v1/health/ready
restart frontend
probe https://127.0.0.1/login
for app in backend frontend; do
  servicio="neuroagenda-$app"
  systemctl is-active --quiet "$servicio"
  pid=$(systemctl show "$servicio" --property=MainPID --value)
  [[ "$(readlink -f "/proc/$pid/cwd")" == "$release/$app" ]]
done
systemctl is-active --quiet nginx

printf '%s\n' "$old" > "$release/.previous-release"
printf '%s\n' "$sha" > "$base/deployed.sha.tmp"
mv -T "$base/deployed.sha.tmp" "$base/deployed.sha"
cutover=false
printf 'Desplegado y verificado: %s\n' "$sha"

# Cada versión ocupa cerca de 1,4 GB. Los archivos viven en UPLOADS_DIR, fuera de las versiones,
# así que se conservan la activa, la anterior y las más recientes hasta completar $versiones_conservadas.
versiones_conservadas=4
podar_versiones() {
  local anterior dir
  anterior=$(readlink -f -- "$old" 2>/dev/null || true)
  find "$base/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -rn |
    tail -n +$((versiones_conservadas + 1)) | cut -d' ' -f2- |
    while IFS= read -r dir; do
      [[ "$dir" == "$release" || "$dir" == "$anterior" ]] && continue
      rm -rf -- "$dir" && printf 'Versión antigua eliminada: %s\n' "${dir##*/}"
    done
}
podar_versiones || echo 'No se pudieron borrar las versiones antiguas.' >&2
