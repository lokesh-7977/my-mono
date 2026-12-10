#!/usr/bin/env bash
set -euo pipefail
image=${1:?expected immutable API image}
hostname=${2:?expected public API hostname}
[[ $image =~ ^ghcr\.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
[[ $hostname =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]+$ ]]
release=$(cd "$(dirname "$0")" && pwd)
root="$HOME/scout-backend"
mkdir -p "$root"
exec 9>"$root/deploy.lock"
flock 9
previous=$(readlink -f "$root/current" || true)
cd "$release"
printf 'API_IMAGE=%s\n' "$image" > .env
docker compose config --quiet
docker compose pull
docker compose run --rm --no-deps nginx nginx -t

probe() {
  curl --noproxy '*' --resolve "$hostname:443:127.0.0.1" \
    --retry 6 --retry-all-errors --max-time 8 --fail --silent --show-error \
    "https://$hostname/" | grep -Fq 'Welcome to Scout API'
}

if docker compose up -d --wait --wait-timeout 120 && probe; then
  ln -sfn "$release" "$root/current.new"
  mv -Tf "$root/current.new" "$root/current"
else
  if [[ -f "$previous/compose.yaml" ]]; then
    (cd "$previous" && docker compose up -d --wait --wait-timeout 120 && probe)
  else
    docker compose down
  fi
  exit 1
fi
