#!/bin/sh
# Runs before the API starts inside Docker.
# No secret is stored in the repo: if JWT_SECRET is not given, a random one is
# made for this container run (logins reset when the container restarts).
set -e

if [ -z "$JWT_SECRET" ]; then
  JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
  export JWT_SECRET
  echo "JWT_SECRET not set - generated a random one for this run."
fi

exec "$@"
