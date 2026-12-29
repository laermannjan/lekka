#!/bin/sh
set -e
# The group of the folder may change what Lekka writes, for example over a network share
umask 002

# Started as root, Lekka turns into the user who owns the recipe folder, or into PUID and PGID if they are
# set. The folder is only handed over if it belongs to root, which is how Docker creates it. Files that are
# already in it keep their owner. Started with --user, nothing of this applies.
if [ "$(id -u)" = 0 ]; then
	mkdir -p "$RECIPES"
	owner=$(stat -c %u "$RECIPES")
	group=$(stat -c %g "$RECIPES")
	if [ "$owner" = 0 ]; then
		owner=1000 group=1000
		chown "${PUID:-$owner}:${PGID:-$group}" "$RECIPES"
	fi
	user="${PUID:-$owner}:${PGID:-$group}"
	su-exec "$user" test -w "$RECIPES" ||
		echo "Lekka runs as $user, which may not write to $RECIPES. Recipes can only be read." >&2
	exec su-exec "$user" "$@"
fi

exec "$@"
