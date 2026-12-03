#!/bin/zsh
set -eu
export PORT=${PORT:-4179}
exec "${0:A:h}/Play.command" --lan
