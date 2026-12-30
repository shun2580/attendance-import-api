#!/usr/bin/env bash
# Runs this product's checks: tests, type check, format check, build.
#
#   scripts/ci/test.sh
#
# product: installs what package-lock.json names, checks the types, runs the Vitest tests (JUnit XML into
# test-results/) and builds. Node.js is the version of .node-version.
#
# The test results go to JUnit XML: write one or more *.xml files into test-results/ at the root of the repository (the
# root is two levels above this file; do not use a path that depends on the working directory). scripts/ci/check-test-count.sh
# counts the <testcase> elements that have no <skipped> child, and fails the "ci" check when none was executed, when one
# was skipped, or when fewer were executed than at the base commit. Several tools print "no tests" or skip and exit 0, so
# the exit status is not enough.
# The same script runs at the base commit of a pull request (to count its tests), so it must work in any checkout of
# the repository and must not depend on a file that is not tracked.
# Ways to write the XML (the exit status is the tool's own: keep set -e on). Create the directory first
# (mkdir -p test-results): bats and node do not:
#   bats       bats --report-formatter junit --output test-results tests/
#   pytest     python3 -m pytest --junitxml=test-results/pytest.xml
#   Node.js    node --test --test-reporter=junit --test-reporter-destination=test-results/node.xml
#   Go         gotestsum --junitfile test-results/go.xml ./...   (go test has no JUnit output of its own)
#   PHPUnit    vendor/bin/phpunit --log-junit test-results/phpunit.xml
# Keep test-results/ out of the repository (.gitignore).
#
# Exit status: 0 every check passed; non-zero otherwise.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
cd "$ROOT"

npm ci --ignore-scripts
npm run typecheck
# A database of its own for the tests, thrown away at the end, also when a test fails.
trap 'bash scripts/db.sh down test' EXIT
bash scripts/db.sh up test
export DB_SOCKET_DIR="$ROOT/.db/test"
mkdir -p test-results
npx --no-install vitest run --reporter=default --reporter=junit --outputFile.junit=test-results/vitest.xml
npm run build
