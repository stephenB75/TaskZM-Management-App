#!/usr/bin/env bash
# The repo lives in an iCloud-synced folder. iCloud creates "name 2.ext" copies when
# generated files are rewritten mid-sync, which can shadow real files in native builds.
#   1. Marks generated folders as excluded from iCloud (com.apple.fileprovider.ignore#P).
#   2. Deletes untracked "name N" duplicates whose original still exists.
# Usage: bash scripts/icloud-guard.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

GENERATED_DIRS=(
  "node_modules"
  "src/node_modules"
  "src/dist"
  "src/ios/App/Pods"
  "src/ios/App/App/public"
  "src/ios/DerivedData"
  "src/ios/capacitor-cordova-ios-plugins"
  "src/android/.gradle"
  "src/android/build"
  "src/android/app/build"
  "src/android/app/src/main/assets/public"
  "src/android/capacitor-cordova-android-plugins"
)

SCAN_DIRS=(
  "src/dist"
  "src/ios"
  "src/android"
)

if [[ "$(uname)" == "Darwin" ]]; then
  for dir in "${GENERATED_DIRS[@]}"; do
    [[ -d "$dir" ]] || continue
    xattr -w 'com.apple.fileprovider.ignore#P' 1 "$dir" 2>/dev/null || true
  done
fi

tracked_lookalikes="$(git ls-files -- "${SCAN_DIRS[@]}" 2>/dev/null | grep -E ' [0-9]+(\.[^./]+)?$' || true)"

removed=0
while IFS= read -r -d '' path; do
  [[ -e "$path" ]] || continue
  name="$(basename "$path")"
  parent="$(dirname "$path")"
  if [[ "$name" =~ ^(.+)\ [0-9]+(\.[^.]+)?$ ]]; then
    original="$parent/${BASH_REMATCH[1]}${BASH_REMATCH[2]}"
  else
    continue
  fi
  [[ -e "$original" ]] || continue
  if [[ -n "$tracked_lookalikes" ]] && grep -qxF "${path#./}" <<< "$tracked_lookalikes"; then
    continue
  fi
  rm -rf "$path"
  removed=$((removed + 1))
done < <(find "${SCAN_DIRS[@]}" \
  -type d \( -name node_modules -o -name Pods -o -name .gradle -o -name .git -o -name DerivedData -o -name build \) -prune -o \
  -name '* [0-9]*' -print0 2>/dev/null)

if (( removed > 0 )); then
  echo "🧹 Removed $removed iCloud duplicate(s)"
fi
