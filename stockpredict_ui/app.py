import sys
from PySide6.QtWidgets import QApplication
from .main_window import MainWindow


def run_with_services(services):
    app = QApplication(sys.argv)
    window = MainWindow(services=services)
    window.show()
    return app.exec()


def main():
    return run_with_services(None)


if __name__ == "__main__":
    raise SystemExit(main())
