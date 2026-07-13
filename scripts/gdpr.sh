#!/usr/bin/env bash
#
# CI smoke test for the GDPR module: the full user flow + the confirmation emails.
# Exercises register -> verify -> login -> export -> rectify -> delete, and asserts that
# each data operation drops a confirmation mail to the RIGHT recipient (not TEST_EMAIL).
#
# Requires:
#   - the backend on http://localhost:3000
#   - MailDev on http://localhost:1080 (MAIL_TRANSPORT=maildev, the dev default) -- email
#     verification is enforced at login, so the verification token is read back from MailDev
#   - jq installed
# Exits 0 if every check passes, 1 otherwise (so the CI fails).

set -u
API="${API:-http://localhost:3000}"
MAILDEV="${MAILDEV:-http://localhost:1080}"

# Unique user per run to avoid @unique collisions and to filter MailDev by recipient.
STAMP=$(date +%s)_$RANDOM
USERNAME="user_${STAMP}"
EMAIL="user_${STAMP}@test.fr"
NEW_EMAIL="modif_${STAMP}@test.fr"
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
ok() { echo "  OK    $1"; }
ko() { echo "  FAIL  $1"; failed=1; }

# --- MailDev helpers (API base is /api/email) ---------------------------------
# Combined text+html body of the LAST mail whose recipient is $1 and subject contains $2.
mail_body() { # <recipient> <subject-substring>
  curl -s "$MAILDEV/api/email" | jq -r --arg E "$1" --arg S "$2" '
    [ .[] | select((any(.to[]; .address == $E)) and (.subject | contains($S))) ] | last
    | if . == null then "" else ((.text // "") + (.html // "")) end'
}
# Poll until such a mail shows up (mails are sent best-effort, just after the response).
wait_mail() { # <recipient> <subject-substring>  -> prints body, empty + rc1 on timeout
  local b
  for _ in $(seq 1 20); do
    b=$(mail_body "$1" "$2")
    [ -n "$b" ] && { printf '%s' "$b"; return 0; }
    sleep 0.5
  done
  return 1
}

# --- preflight ----------------------------------------------------------------
if ! curl -s -o /dev/null "$MAILDEV/api/email"; then
  echo "FAIL: MailDev not reachable at $MAILDEV (run the dev stack with MAIL_TRANSPORT=maildev)"
  exit 1
fi

echo "Setup: register"
REG=$(curl -s -w '\n%{http_code}' -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
REG_CODE=$(printf '%s' "$REG" | tail -1)
case "$REG_CODE" in
  2*) ok "register -> $REG_CODE" ;;
  *)  echo "FAIL: register returned $REG_CODE: $(printf '%s' "$REG" | head -1)"; exit 1 ;;
esac

# The verification token is only in the email (hashed in DB); read it back from MailDev.
VBODY=$(wait_mail "$EMAIL" "Verify Your Email") \
  && ok "register -> verification email received" \
  || ko "register -> verification email received"
VTOKEN=$(printf '%s' "$VBODY" | grep -oiE 'token=[A-Za-z0-9._-]+' | head -1 | cut -d= -f2)
[ -n "$VTOKEN" ] && ok "verification token extracted" || ko "verification token extracted"

CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API/auth/verify-email" \
  -H "Content-Type: application/json" -d "{\"token\":\"$VTOKEN\"}")
check 200 "$CODE" "POST verify-email"

TOKEN=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" | jq -r '.accessToken')
if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
  echo "FAIL: login returned no accessToken (is the backend running / email verified?)"
  exit 1
fi
AUTH="Authorization: Bearer $TOKEN"
ok "login -> accessToken"

echo "GDPR checks"

# GET: export the user's data -> 200, and it must never leak the password hash.
EXPORT=$(curl -s -H "$AUTH" "$API/users/me/gdpr")
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH" "$API/users/me/gdpr")
check 200 "$CODE" "GET export"
printf '%s' "$EXPORT" | grep -qi "passwordHash" \
  && ko "export omits passwordHash" \
  || ok "export omits passwordHash"
# ... and it drops a confirmation mail to the real address (not TEST_EMAIL).
wait_mail "$EMAIL" "Your data export is ready" >/dev/null \
  && ok "export -> confirmation email to $EMAIL" \
  || ko "export -> confirmation email to $EMAIL"

# PATCH: rectify the email -> 200. The deletion mail must then follow the NEW address.
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH -H "$AUTH" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$NEW_EMAIL\"}" "$API/users/me")
check 200 "$CODE" "PATCH email (rectification)"

# DELETE: anonymize -> 200, confirmation mail to the rectified address.
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE -H "$AUTH" "$API/users/me")
check 200 "$CODE" "DELETE anonymize"
wait_mail "$NEW_EMAIL" "Your account has been deleted" >/dev/null \
  && ok "delete -> confirmation email to $NEW_EMAIL (follows rectification)" \
  || ko "delete -> confirmation email to $NEW_EMAIL (follows rectification)"

if [ "$failed" -eq 0 ]; then
  echo "All GDPR checks passed."
else
  echo "Some GDPR checks failed."
fi
exit "$failed"
