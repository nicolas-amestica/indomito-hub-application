#!/usr/bin/env bash
# Prueba de regresión del segundo factor (TOTP + passkeys).
#
# Levanta DynamoDB Local (docker), el servidor Go real de api-identity (etiqueta `e2e`)
# y ejecuta run.mjs con Chrome y un autenticador WebAuthn virtual contra el bundle
# compilado en dist/. No toca ningún servicio de AWS.
#
# Requisitos: docker, Go, Google Chrome, `npm run build:dev` previo y el repo de la API
# como hermano (o API_REPO apuntando a él).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
APP_ROOT="$(cd "$HERE/../.." && pwd)"
API_REPO="${API_REPO:-$APP_ROOT/../ind-hub-api-gox-sls-pri-gh}"
DDB_PORT="${DDB_PORT:-18000}"
CONTAINER="mfa-e2e-ddb"

[ -d "$APP_ROOT/dist/ind-hub-app-ngx-pri-gh/browser" ] || { echo "Falta dist/: ejecuta npm run build:dev" >&2; exit 2; }
[ -d "$API_REPO/services/api-identity" ] || { echo "No se encuentra api-identity en $API_REPO" >&2; exit 2; }

rm -f /tmp/e2e-ready /tmp/e2e-stop
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --rm --name "$CONTAINER" -p "127.0.0.1:$DDB_PORT:8000" amazon/dynamodb-local:2.6.1 >/dev/null

SERVER_PID=""
cleanup() {
  touch /tmp/e2e-stop
  [ -n "$SERVER_PID" ] && wait "$SERVER_PID" 2>/dev/null || true
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  rm -f /tmp/e2e-ready /tmp/e2e-stop
}
trap cleanup EXIT

(
  cd "$API_REPO/services/api-identity"
  MFA_DYNAMODB_LOCAL_ENDPOINT="http://127.0.0.1:$DDB_PORT" \
  E2E_ORIGIN="http://localhost:4397" \
  E2E_MFA_POLICY=optional \
  go test -count=1 -tags e2e -run TestE2EServer ./functions
) >/tmp/mfa-e2e-server.log 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 120); do
  [ -f /tmp/e2e-ready ] && break
  kill -0 "$SERVER_PID" 2>/dev/null || { echo "El servidor Go terminó antes de tiempo:" >&2; tail -20 /tmp/mfa-e2e-server.log >&2; exit 1; }
  sleep 1
done
[ -f /tmp/e2e-ready ] || { echo "Tiempo agotado esperando al servidor Go" >&2; exit 1; }

cd "$APP_ROOT"
node e2e/mfa/run.mjs
