#!/usr/bin/env bash
# Usage: bench_compare.sh [baseline.txt] [new.txt]
# Env:   GAIN_PCT (default 5)  — delta below -N% is marked as gain
#        REGR_PCT (default 5)  — delta above +N% is marked as regression
set -euo pipefail

GAIN_PCT="${GAIN_PCT:-5}"
REGR_PCT="${REGR_PCT:-5}"

baseline="${1:-chess-engine/baseline/bench.txt}"
new="${2:-$(ls -t chess-engine/bench-results/[0-9]*.txt 2>/dev/null | head -1)}"

if [[ ! -f "$baseline" ]]; then
    echo "baseline not found: $baseline"
    echo "Run 'make baseline' before implementing a change."
    exit 1
fi
if [[ -z "$new" || ! -f "$new" ]]; then
    echo "no bench result found — run 'make bench-save' first."
    exit 1
fi

echo ""
echo "  baseline  : $(basename "$baseline")"
echo "  new       : $(basename "$new")"
printf "  thresholds: gain < -%s%%  regression > +%s%%\n" "$GAIN_PCT" "$REGR_PCT"

awk -v tgain="$GAIN_PCT" -v tregr="$REGR_PCT" '
BEGIN {
    GRN = "\033[32m"; RED = "\033[31m"; RST = "\033[0m"
    file_idx = 0; pos = ""
}

FNR == 1 { file_idx++ }

$1 == "[bench]" && $2 != "perft" { pos = $2 }

/^[[:space:]]+[0-9]/ && pos != "" {
    key = pos SUBSEP ($1 + 0)
    if (file_idx == 1) {
        b_ms[key]=$2; b_nodes[key]=$3; b_q[key]=$4; b_nps[key]=$5; b_cut[key]=$7+0
    } else {
        n_ms[key]=$2; n_nodes[key]=$3; n_q[key]=$4; n_nps[key]=$5; n_cut[key]=$7+0
        all_pos[pos] = 1
        if (($1 + 0) > max_depth[pos] + 0) max_depth[pos] = $1 + 0
    }
}

function pct(nw, old) { return old > 0 ? (nw - old) / old * 100 : 0 }

# Returns a 9-char-wide visual field: "%+7.1f%% ↓/↑/ "
function field(val,    s, sym) {
    s = sprintf("%+7.1f%%", val)
    if (val <= -tgain) { sym = GRN " ↓" RST; return GRN s RST sym }
    if (val >=  tregr) { sym = RED " ↑" RST; return RED s RST sym }
    return s "  "
}

END {
    sep  = "──────────────────────────────────────────────────────────────────────"
    sep2 = "──────────────────────────────────────"

    total_pos = 0; improved_ms = 0; regressed_ms = 0

    for (pos in all_pos) {
        printf "\n%s\n  %s\n", sep, pos
        printf "  %5s   %-11s  %-11s  %-11s  %-9s  %s\n",
            "depth", "Δ nodes", "Δ q-nodes", "Δ ms", "Δ NPS", "cut% base→new"

        for (d = 1; d <= 20; d++) {
            key = pos SUBSEP d
            if (!(key in n_nodes)) continue
            dN = pct(n_nodes[key], b_nodes[key])
            dQ = pct(n_q[key],    b_q[key])
            dM = pct(n_ms[key],   b_ms[key])
            dS = pct(n_nps[key],  b_nps[key])
            printf "  %5d   %s  %s  %s  %+7.1f%%   %5.1f%% → %5.1f%%\n",
                d, field(dN), field(dQ), field(dM), dS, b_cut[key], n_cut[key]
        }
    }

    # ── Summary ──────────────────────────────────────────────────────────────
    printf "\n%s\n  SUMMARY (max depth per position)\n%s\n", sep, sep2
    printf "  %-14s  %-11s  %-11s  %-11s\n", "position", "Δ nodes", "Δ q-nodes", "Δ ms"

    for (pos in all_pos) {
        d   = max_depth[pos]
        key = pos SUBSEP d
        if (!(key in n_nodes)) continue
        dN = pct(n_nodes[key], b_nodes[key])
        dQ = pct(n_q[key],    b_q[key])
        dM = pct(n_ms[key],   b_ms[key])
        label = pos " d" d
        printf "  %-14s  %s  %s  %s\n", label, field(dN), field(dQ), field(dM)
        total_pos++
        if (dM <= -tgain) improved_ms++
        if (dM >=  tregr) regressed_ms++
    }

    printf "%s\n", sep2
    if (regressed_ms > 0)
        printf "  " RED "⚠ REGRESSION: %d/%d position(s) slower by >%s%%" RST "\n",
            regressed_ms, total_pos, tregr
    else if (improved_ms == total_pos && total_pos > 0)
        printf "  " GRN "✓ GAIN: all %d position(s) faster by >%s%% on ms" RST "\n",
            total_pos, tgain
    else if (improved_ms > 0)
        printf "  " GRN "~ PARTIAL GAIN: %d/%d position(s) faster by >%s%% on ms" RST "\n",
            improved_ms, total_pos, tgain
    else
        printf "  ~ NEUTRAL: no significant change (threshold ±%s%%)\n", tgain
    printf "\n"
}
' "$baseline" "$new"
