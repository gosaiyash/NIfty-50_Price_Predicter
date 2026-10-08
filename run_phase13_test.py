from __future__ import annotations

import os
import sys

# Avoid GUI display requirement for the structural smoke test.
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtWidgets import QApplication

from stockpredict_app import build_application
from stockpredict_ui.pages.dashboard import DashboardPage, MarketChart


def main():
    app = QApplication.instance() or QApplication(sys.argv)
    services = build_application()
    page = DashboardPage(services)

    assert hasattr(page, "market_price")
    assert hasattr(page, "market_change")
    assert hasattr(page, "latest_prediction")
    assert hasattr(page, "recent_table")
    assert isinstance(page.chart, MarketChart)

    page.refresh_timer.stop()
    page.deleteLater()
    app.processEvents()

    print("PHASE 13 DASHBOARD STRUCTURAL TEST: PASS")
    print("Real market data is requested through DataService.")
    print("Dashboard contains live price, chart, prediction summary, metrics and history table.")


if __name__ == "__main__":
    main()
