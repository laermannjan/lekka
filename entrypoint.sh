#!/bin/sh
set -e

# Root only long enough to hand the recipe folder to the user the app runs as.
# Started with --user, there is nothing to hand over.
if [ "$(id -u)" = 0 ]; then
	mkdir -p "$RECIPES"
	if [ "$(stat -c %u:%g "$RECIPES")" != "$PUID:$PGID" ]; then
		chown -R "$PUID:$PGID" "$RECIPES"
	fi
	exec su-exec "$PUID:$PGID" "$@"
fi

exec "$@"
