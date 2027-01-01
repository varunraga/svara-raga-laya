#!/bin/bash
# The core set: about 17 key checks to run before each release (a few minutes, not the whole test folder).
# Run from the repo folder:  bash tools/core-tests.sh
# Needs Node with Playwright (NODE_PATH is set below) and port 8765 free. It starts a small web server and stops only that one.
cd "$(dirname "$0")/.." || exit 1
PORT=8765
if (echo > /dev/tcp/127.0.0.1/$PORT) 2>/dev/null; then echo "Port $PORT is busy. Stop the program using it and run again."; exit 1; fi
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 -m http.server $PORT -d . >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
FAILED=()
echo "== build id and media version"
node tools/check-build.js >/tmp/srl_core_build.txt 2>&1 && echo "   ok" || { cat /tmp/srl_core_build.txt; FAILED+=(check-build); }
for t in whatsnew_test data_shape_test install_ready_test backup_test first_step_test search_test search_start_test search_icons_test new_lessons_test varnam_charanam_test raga_swipe_test tala_bar_leaves_test tuner_fit_test iphone_audit_test tanpura_follows_test message_bars_test tune_strings_sheet_test iphone_mic_test repeat_overlap_test iphone_points_test own_note_test bluetooth_test ab_board_layout_test audit_fixes_test ready_test pattern_test tuner_test violin_board_test tuner_mic_test ios_audio_session_test practice_test sadhana_range_test tala_app_test tala_build_test back_button_test; do
  printf "== %s " "$t"; S=$(date +%s)
  timeout 540 node tests/$t.js $PORT >/tmp/srl_core_$t.txt 2>&1; RC=$?
  N=$(grep -c '^FAIL' /tmp/srl_core_$t.txt)
  if [ $RC -eq 0 ] && [ "$N" -eq 0 ]; then echo "ok ($(( $(date +%s) - S ))s)"; else echo "FAILED ($N failing, exit $RC)"; grep '^FAIL' /tmp/srl_core_$t.txt | head -3 | cut -c1-160; FAILED+=($t); fi
done
echo
if [ ${#FAILED[@]} -eq 0 ]; then echo "CORE SET PASSED"; else echo "FAILED: ${FAILED[*]}"; echo "(full output of each test: /tmp/srl_core_<name>.txt)"; exit 1; fi
