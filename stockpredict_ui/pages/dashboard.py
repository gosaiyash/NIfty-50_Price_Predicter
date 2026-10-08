from __future__ import annotations

from datetime import datetime, time
from zoneinfo import ZoneInfo

from PySide6.QtCore import QTimer, Qt
from PySide6.QtGui import QPainter, QPainterPath, QPen, QColor, QFont
from PySide6.QtWidgets import (
    QHBoxLayout,
    QLabel,
    QPushButton,
    QVBoxLayout,
    QFrame,
    QSizePolicy,
    QTableWidget,
    QTableWidgetItem,
    QHeaderView,
)

from .base_page import BasePage
from ..widgets import Card, StatusBadge


IST = ZoneInfo("Asia/Kolkata")


class MarketChart(QFrame):
    """Small dependency-free Qt chart for real market candles."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setObjectName("Card")
        self.setMinimumHeight(320)
        self.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Fixed)
        self.values: list[float] = []
        self.timestamps: list[str] = []
        self.empty_message = "No market data loaded yet."

    def set_data(self, frame) -> None:
        if frame is None or frame.empty:
            self.values = []
            self.timestamps = []
            self.update()
            return

        values = []
        timestamps = []
        for _, row in frame.iterrows():
            try:
                value = float(row["Close"])
                values.append(value)
                ts = row["datetime"]
                timestamps.append(str(ts))
            except (KeyError, TypeError, ValueError):
                continue

        self.values = values[-60:]
        self.timestamps = timestamps[-60:]
        self.update()

    def paintEvent(self, event):  # noqa: N802
        painter = QPainter(self)
        painter.setRenderHint(QPainter.Antialiasing)

        rect = self.rect()
        painter.fillRect(rect, QColor("#FFFFFF"))

        # Header
        painter.setPen(QColor("#101828"))
        painter.setFont(QFont("Segoe UI", 14, QFont.Bold))
        painter.drawText(18, 26, "NIFTY 50 • 1-minute")

        painter.setPen(QColor("#667085"))
        painter.setFont(QFont("Segoe UI", 10))
        painter.drawText(18, 48, "Latest available yfinance candles")

        left = 58
        top = 72
        right = 18
        bottom = 40
        chart_w = max(10, rect.width() - left - right)
        chart_h = max(10, rect.height() - top - bottom)

        if len(self.values) < 2:
            painter.setPen(QColor("#667085"))
            painter.drawText(
                rect.adjusted(20, 70, -20, -20),
                Qt.AlignCenter,
                self.empty_message,
            )
            return

        min_value = min(self.values)
        max_value = max(self.values)
        value_range = max(max_value - min_value, 0.01)

        # Grid
        grid_pen = QPen(QColor("#EAECF0"))
        grid_pen.setWidth(1)
        painter.setPen(grid_pen)
        for i in range(5):
            y = top + (chart_h * i / 4)
            painter.drawLine(left, int(y), left + chart_w, int(y))

        # Y-axis labels
        painter.setFont(QFont("Segoe UI", 9))
        painter.setPen(QColor("#667085"))
        for i in range(5):
            value = max_value - (value_range * i / 4)
            y = top + (chart_h * i / 4)
            painter.drawText(4, int(y) + 4, f"{value:,.2f}")

        # Price path
        path = QPainterPath()
        for idx, value in enumerate(self.values):
            x = left + chart_w * idx / (len(self.values) - 1)
            y = top + chart_h * (max_value - value) / value_range
            if idx == 0:
                path.moveTo(x, y)
            else:
                path.lineTo(x, y)

        line_pen = QPen(QColor("#344054"))
        line_pen.setWidth(2)
        painter.setPen(line_pen)
        painter.drawPath(path)

        # Last-point marker
        x = left + chart_w
        y = top + chart_h * (max_value - self.values[-1]) / value_range
        painter.setBrush(QColor("#344054"))
        painter.setPen(Qt.NoPen)
        painter.drawEllipse(x - 4, y - 4, 8, 8)

        # X labels
        painter.setPen(QColor("#667085"))
        painter.setFont(QFont("Segoe UI", 9))
        first = self.timestamps[0] if self.timestamps else ""
        last = self.timestamps[-1] if self.timestamps else ""
        painter.drawText(left, rect.height() - 12, self._short_time(first))
        painter.drawText(
            left + chart_w - 90,
            rect.height() - 12,
            self._short_time(last),
        )

    @staticmethod
    def _short_time(value: str) -> str:
        if not value:
            return ""
        text = value.replace("T", " ")
        return text[-8:] if len(text) >= 8 else text


class DashboardPage(BasePage):
    page_title = "Dashboard"

    def __init__(self, services=None, parent=None):
        super().__init__(
            "Live market state, latest prediction, evaluation performance and local history.",
            parent,
        )
        self.services = services

        # ---------------------------------------------------------
        # Header/status row
        # ---------------------------------------------------------
        header = QHBoxLayout()
        self.status = StatusBadge("● Connecting to market data…")
        header.addWidget(self.status)
        header.addStretch()

        self.refresh_button = QPushButton("Refresh")
        self.refresh_button.setObjectName("Primary")
        self.refresh_button.clicked.connect(self.refresh_from_services)
        header.addWidget(self.refresh_button)
        self.root.addLayout(header)

        # ---------------------------------------------------------
        # Market metrics
        # ---------------------------------------------------------
        metrics = QHBoxLayout()
        self.market_price = self._metric_card(metrics, "NIFTY 50", "—")
        self.market_change = self._metric_card(metrics, "Latest 1m change", "—")
        self.latest_prediction = self._metric_card(metrics, "Latest prediction", "—")
        self.evaluated_value = self._metric_card(metrics, "Evaluated predictions", "0")
        self.accuracy_value = self._metric_card(metrics, "Live direction accuracy", "—")
        metrics.setSpacing(12)
        self.root.addLayout(metrics)

        # ---------------------------------------------------------
        # Market chart
        # ---------------------------------------------------------
        self.chart = MarketChart()
        self.root.addWidget(self.chart)

        # ---------------------------------------------------------
        # Two information cards
        # ---------------------------------------------------------
        info_row = QHBoxLayout()

        prediction_card = Card("Latest prediction details")
        self.prediction_details = QLabel("No prediction recorded yet.")
        self.prediction_details.setObjectName("Muted")
        self.prediction_details.setWordWrap(True)
        prediction_card.add(self.prediction_details)
        prediction_card.layout.addStretch()

        models_card = Card("Model capabilities")
        self.models_label = QLabel("Loading model capabilities…")
        self.models_label.setObjectName("Muted")
        self.models_label.setWordWrap(True)
        models_card.add(self.models_label)
        models_card.layout.addStretch()

        info_row.addWidget(prediction_card, 1)
        info_row.addWidget(models_card, 1)
        self.root.addLayout(info_row)

        # ---------------------------------------------------------
        # Recent predictions table
        # ---------------------------------------------------------
        recent_card = Card("Recent predictions")

        self.recent_table = QTableWidget(0, 6)
        self.recent_table.setHorizontalHeaderLabels(
            ["Time", "Model", "Status", "Predicted", "Actual", "Error %"]
        )
        self.recent_table.setEditTriggers(QTableWidget.NoEditTriggers)
        self.recent_table.setSelectionBehavior(QTableWidget.SelectRows)
        self.recent_table.setAlternatingRowColors(False)
        self.recent_table.verticalHeader().setVisible(False)
        header = self.recent_table.horizontalHeader()
        header.setSectionResizeMode(QHeaderView.Stretch)
        recent_card.add(self.recent_table)
        self.root.addWidget(recent_card, 1)

        # ---------------------------------------------------------
        # Automatic refresh
        # ---------------------------------------------------------
        self.refresh_timer = QTimer(self)
        self.refresh_timer.setInterval(60_000)
        self.refresh_timer.timeout.connect(self.refresh_from_services)
        self.refresh_timer.start()

        # Let the window render before the first network request.
        QTimer.singleShot(100, self.refresh_from_services)

    def _metric_card(self, row, title, initial):
        card = Card(title)
        value = QLabel(initial)
        value.setObjectName("MetricValue")
        card.add(value)
        row.addWidget(card, 1)
        return value

    def refresh_from_services(self):
        if self.services is None:
            self.status.setText("● Backend unavailable")
            return

        self.refresh_button.setEnabled(False)
        self.status.setText("● Loading live market data…")

        # Market data: use DataService, not direct yfinance calls in the UI.
        try:
            frame = self.services.data.get_latest("NIFTY50", "1m", 60)
            self.chart.set_data(frame)

            if frame is not None and not frame.empty:
                latest = frame.iloc[-1]
                close = float(latest["Close"])
                self.market_price.setText(f"₹{close:,.2f}")

                change = None
                if len(frame) >= 2:
                    previous = float(frame.iloc[-2]["Close"])
                    if previous:
                        change = close - previous
                        pct = change / previous * 100
                        self.market_change.setText(
                            f"{change:+,.2f} ({pct:+.3f}%)"
                        )
                if change is None:
                    self.market_change.setText("—")

                timestamp = latest["datetime"]
                self.status.setText(
                    f"● Live data loaded • latest candle {timestamp}"
                )
            else:
                self.status.setText("● No market data returned")
        except Exception as exc:
            self.chart.set_data(None)
            self.market_price.setText("—")
            self.market_change.setText("—")
            self.status.setText(f"● Market data unavailable: {exc}")

        # Dashboard/SQLite data.
        try:
            summary = self.services.dashboard.get_summary()
            evaluation = summary["evaluation"]

            evaluated = evaluation.get("evaluated_predictions", 0)
            self.evaluated_value.setText(str(evaluated))

            accuracy = evaluation.get("live_direction_accuracy")
            self.accuracy_value.setText(
                "—" if accuracy is None else f"{accuracy:.2f}%"
            )

            recent = summary.get("recent_predictions", [])
            self._update_prediction_section(recent)
            self._update_models()

        except Exception as exc:
            self.prediction_details.setText(
                f"Unable to load prediction history: {exc}"
            )
            self.models_label.setText("Unable to load model capabilities.")

        self.refresh_button.setEnabled(True)

    def _update_prediction_section(self, recent):
        self.recent_table.setRowCount(0)

        if not recent:
            self.latest_prediction.setText("—")
            self.prediction_details.setText("No prediction recorded yet.")
            return

        latest = recent[0]
        predicted = latest.get("predicted_price")
        status = latest.get("status", "—")
        prediction_time = latest.get("prediction_time", "—")
        target_time = latest.get("target_time", "—")
        actual = latest.get("actual_price")
        error_pct = latest.get("price_error_pct")
        model_id = latest.get("model_id", "—")

        self.latest_prediction.setText(
            "—" if predicted is None else f"₹{float(predicted):,.2f}"
        )

        actual_text = "—" if actual is None else f"₹{float(actual):,.2f}"
        error_text = "—" if error_pct is None else f"{float(error_pct):.3f}%"

        self.prediction_details.setText(
            f"Prediction ID: {latest.get('prediction_id', '—')}\n"
            f"Model: {model_id}\n"
            f"Status: {status}\n"
            f"Predicted: {('—' if predicted is None else f'₹{float(predicted):,.2f}')}\n"
            f"Actual: {actual_text}\n"
            f"Error: {error_text}\n"
            f"Prediction time: {prediction_time}\n"
            f"Target time: {target_time}"
        )

        for record in recent[:10]:
            row = self.recent_table.rowCount()
            self.recent_table.insertRow(row)

            values = [
                self._display_time(record.get("prediction_time")),
                str(record.get("model_id", "—")),
                str(record.get("status", "—")),
                self._price_text(record.get("predicted_price")),
                self._price_text(record.get("actual_price")),
                self._percent_text(record.get("price_error_pct")),
            ]

            for column, value in enumerate(values):
                item = QTableWidgetItem(value)
                if column == 2:
                    item.setTextAlignment(Qt.AlignCenter)
                self.recent_table.setItem(row, column, item)

    def _update_models(self):
        models = self.services.dashboard.get_summary().get("available_models", [])
        if not models:
            self.models_label.setText("No model capabilities loaded.")
            return

        artifact_loaded = bool(getattr(self.services.models, "artifacts", {}))
        lines = []
        for model in models:
            active_text = "ACTIVE" if model["active"] else "INACTIVE"
            artifact_text = "artifact connected" if artifact_loaded else "artifact not connected"
            lines.append(
                f"{model['name']} • {active_text}\n"
                f"Interval: {', '.join(model['intervals'])} • "
                f"Window: {', '.join(map(str, model['input_windows']))}m • "
                f"Horizon: {', '.join(map(str, model['horizons']))}m\n"
                f"{artifact_text}"
            )
        self.models_label.setText("\n\n".join(lines))

    @staticmethod
    def _price_text(value):
        return "—" if value is None else f"₹{float(value):,.2f}"

    @staticmethod
    def _percent_text(value):
        return "—" if value is None else f"{float(value):.3f}%"

    @staticmethod
    def _display_time(value):
        if not value:
            return "—"
        text = str(value).replace("T", " ")
        return text[:19]
