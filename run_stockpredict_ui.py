from stockpredict_app import build_application
from stockpredict_ui.app import run_with_services


if __name__ == "__main__":
    raise SystemExit(run_with_services(build_application()))
