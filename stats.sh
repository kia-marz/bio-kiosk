#!/usr/bin/env bash
# What visitors did. Usage: ./stats.sh [days, default 7] [--local]
D=${1:-7}; W="--remote"; [ "${2:-}" = --local ] && W="--local"
DB=$(sed -n 's/^database_name *= *"\(.*\)"/\1/p' "$(dirname "$0")/wrangler.toml")
q(){ echo; echo "== $1"; out=$(npx wrangler@4 d1 execute "$DB" $W --command "$2" 2>&1) || { echo "$out" | tail -5; return; }; echo "$out" | sed -n '/┌/,/┘/p'; }
S="at >= datetime('now','-$D days')"
q "Visits by page (last $D days)" "SELECT path, COUNT(DISTINCT visitor) people, SUM(type='view') views, SUM(type='scroll_start') scrolled FROM events WHERE $S GROUP BY path ORDER BY people DESC"
q "Download pages: what people did" "SELECT path, COUNT(DISTINCT CASE WHEN type='view' THEN visitor END) came, COUNT(DISTINCT CASE WHEN type='focus' THEN visitor END) clicked_a_box, COUNT(DISTINCT CASE WHEN type='download' THEN visitor END) downloaded, SUM(type='signup' AND detail LIKE '%\"saved\":true%') emails, COUNT(DISTINCT CASE WHEN type='tip_open' THEN visitor END) opened_tip, SUM(type='tip_checkout_start') tip_started, SUM(type='tip_checkout_error') tip_failed, SUM(type='tip_done') tipped FROM events WHERE $S AND path IN (SELECT DISTINCT path FROM events WHERE type='download') GROUP BY path"
q "Tips: before or after the download" "SELECT type, json_extract(detail,'$.afterDownload') after_download, json_extract(detail,'$.amount') amount, COUNT(*) n FROM events WHERE $S AND type IN ('tip_open','tip_checkout_start','tip_checkout_error','tip_done') GROUP BY 1,2,3 ORDER BY 1"
q "Problems" "SELECT at, type, json_extract(detail,'$.stage') stage, json_extract(detail,'$.msg') msg FROM events WHERE $S AND type IN ('tip_checkout_error','js_error') ORDER BY at DESC LIMIT 20"
q "Where they came from" "SELECT COALESCE(json_extract(detail,'$.ref'),'(typed or app)') came_from, COUNT(DISTINCT visitor) people FROM events WHERE $S AND type='view' GROUP BY 1 ORDER BY 2 DESC LIMIT 15"
q "Devices and countries" "SELECT device, country, COUNT(DISTINCT visitor) people FROM events WHERE $S GROUP BY 1,2 ORDER BY 3 DESC LIMIT 15"
