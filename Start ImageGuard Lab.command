#!/bin/zsh
set -eu
cd "${0:A:h}"
export PYTHONDONTWRITEBYTECODE=1
export TORCH_HOME="$PWD/.lab/torch"
if [[ ! -x .venv/bin/python ]]; then
  echo 'Gebruik Python 3.12 voor het lokale lab. De installatie kan circa 1 GB aan schijfruimte gebruiken.'
  echo 'Installeer de vastgelegde pakketten uit PyPI in .venv? [j/N]'
  read -r answer
  [[ "$answer" == [jJyY] ]] || exit 0
  python3.12 -m venv .venv
  .venv/bin/python -m pip install -r research/feature_lab/requirements.txt -r research/feature_lab/trace-requirements.txt
fi
echo 'Brixxs ImageGuard · Lokaal lab. Sluit af met Ctrl+C.'
exec .venv/bin/python -B research/feature_lab/server.py "$@"
