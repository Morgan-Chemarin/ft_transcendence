#!/usr/bin/env bash
#
# CI smoke test for the GDPR module: GET / PATCH / DELETE on /users/me.
# Requires the backend running on http://localhost:3000 and jq installed.
# Exits 0 if every check passes, 1 otherwise (so the CI fails).

set -u
API="http://localhost:3000"

# Unique user per run to avoid @unique collisions.
STAMP=$(date +%s)
EMAIL="user_${STAMP}@test.fr"
PASSWORD="Password123!"

failed=0
check() { # check <expected_code> <actual_code> <label>
  if [ "$1" = "$2" ]; then
    echo "  OK    $3"
  else
    echo "  FAIL  $3 (expected $1, got $2)"
    failed=1
  fi
}

echo "Setup: register + login"
curl -s -o /dev/null -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"user_${STAMP}\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"

# Login and extract the accessToken from the JSON response.
TOKEN=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" | jq -r '.accessToken')

if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
  echo "FAIL: login returned no accessToken (is the backend running?)"
  exit 1
fi
AUTH="Authorization: Bearer $TOKEN"

echo "GDPR checks"

# GET: export the user's data -> 200
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH" "$API/users/me/gdpr")
check 200 "$CODE" "GET export"

# PATCH: rectify the email -> 200
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH -H "$AUTH" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"modif_${STAMP}@test.fr\"}" "$API/users/me")
check 200 "$CODE" "PATCH email"

# DELETE: anonymize the account -> 200
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE -H "$AUTH" "$API/users/me")
check 200 "$CODE" "DELETE anonymize"

if [ "$failed" -eq 0 ]; then
  echo "All GDPR checks passed."
else
  echo "Some GDPR checks failed."
fi
exit "$failed"
