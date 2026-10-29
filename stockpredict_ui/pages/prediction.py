from __future__ import annotations

from datetime import datetime, time as dt_time
from pathlib import Path

from PySide6.QtCore import QDate, QTimer, Qt
from PySide6.QtWidgets import (
    QComboBox,
    QDateEdit,
    QFormLayout,
    QFileDialog,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QTableWidget,
    QTableWidgetItem,
    QHeaderView,
    QTimeEdit,
    QVBoxLayout,
    QWidget,
)

from .base_page import BasePage
from ..widgets import Card, StatusBadge
from stockpredict_live.contracts import LivePredictionRequest
from stockpredict_services.historical_test_service import HistoricalTestService, HistoricalTestResult


class SimpleLineChart(QWidget):
    """Small dependency-free Qt chart for actual vs predicted values."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.actual: list[float] = []
        self.predicted: list[float] = []
        self.setMinimumHeight(300)
        self.setObjectName("SimpleChart")

    def set_data(self, actual, predicted):
        self.actual = [float(x) for x in actual]
        self.predicted = [float(x) for x in predicted]
        self.update()

    def clear(self):
        self.actual = []
        self.predicted = []
        self.update()

    def paintEvent(self, event):
        from PySide6.QtGui import QPainter, QPen, QFontMetrics

        painter = QPainter(self)
        painter.setRenderHint(QPainter.Antialiasing)
        rect = self.rect().adjusted(48, 20, -18, -34)
        painter.drawText(50, 14, "Actual vs Predicted")

        if not self.actual or not self.predicted:
            painter.drawText(rect, Qt.AlignCenter, "No historical test result yet.")
            return

        values = self.actual + self.predicted
        low = min(values)
        high = max(values)
        span = high - low or 1.0

        painter.setPen(QPen(Qt.lightGray, 1))
        painter.drawRect(rect)

        count = min(len(self.actual), 300)
        actual = self.actual[-count:]
        predicted = self.predicted[-count:]

        def point(i, value):
            x = rect.left() + (i / max(count - 1, 1)) * rect.width()
            y = rect.bottom() - ((value - low) / span) * rect.height()
            return x, y

        painter.setPen(QPen(Qt.darkGreen, 2))
        for i in range(1, count):
            x1, y1 = point(i - 1, actual[i - 1])
            x2, y2 = point(i, actual[i])
            painter.drawLine(int(x1), int(y1), int(x2), int(y2))

        painter.setPen(QPen(Qt.darkBlue, 2))
        for i in range(1, count):
            x1, y1 = point(i - 1, predicted[i - 1])
            x2, y2 = point(i, predicted[i])
            painter.drawLine(int(x1), int(y1), int(x2), int(y2))

        fm = QFontMetrics(painter.font())
        painter.setPen(Qt.darkGreen)
        painter.drawText(rect.left(), rect.bottom() + 22, "Actual")
        painter.setPen(Qt.darkBlue)
        painter.drawText(rect.left() + fm.horizontalAdvance("Actual") + 24, rect.bottom() + 22, "Predicted")
        painter.setPen(Qt.black)
        painter.drawText(rect.left(), rect.top() - 5, f"{high:,.2f}")
        painter.drawText(rect.left(), rect.bottom() + 2, f"{low:,.2f}")


class PredictionPage(BasePage):
    page_title = "Prediction"

    def __init__(self, services=None, parent=None):
        super().__init__(
            "Run live NIFTY 50 predictions or test a trained model against a selected CSV date/time range.",
            parent,
        )
        self.services = services
        self.current_frame = None
        self.historical_service = HistoricalTestService()
        self.last_historical_result: HistoricalTestResult | None = None

        # ---------------------------------------------------------
        # Scroll container
        # ---------------------------------------------------------
        outer_layout = self.root
        body = QScrollArea()
        body.setWidgetResizable(True)
        body.setFrameShape(QScrollArea.NoFrame)

        content = QWidget()
        self.content_layout = QVBoxLayout(content)
        self.content_layout.setContentsMargins(0, 0, 0, 0)
        self.content_layout.setSpacing(18)
        body.setWidget(content)
        outer_layout.addWidget(body, 1)

        # ---------------------------------------------------------
        # Mode selector
        # ---------------------------------------------------------
        mode_card = Card("Prediction mode")
        mode_form = QFormLayout()
        self.mode = QComboBox()
        self.mode.addItem("Live Prediction", "live")
        self.mode.addItem("Historical / CSV Test", "historical")
        self.mode.currentIndexChanged.connect(self._mode_changed)
        mode_form.addRow("Mode", self.mode)
        mode_card.add(mode_form)
        self.content_layout.addWidget(mode_card)

        # ---------------------------------------------------------
        # Live controls
        # ---------------------------------------------------------
        self.live_card = Card("Live prediction controls")
        live_form = QFormLayout()
        live_form.setSpacing(10)

        self.symbol = QComboBox()
        self.symbol.addItem("NIFTY 50", "NIFTY50")
        live_form.addRow("Symbol", self.symbol)

        self.interval = QComboBox()
        self.interval.addItem("1 minute", "1m")
        live_form.addRow("Interval", self.interval)

        self.input_window = QSpinBox()
        self.input_window.setRange(1, 240)
        self.input_window.setValue(30)
        self.input_window.setSuffix(" min")
        live_form.addRow("Input window", self.input_window)

        self.horizon = QSpinBox()
        self.horizon.setRange(1, 120)
        self.horizon.setValue(5)
        self.horizon.setSuffix(" min")
        live_form.addRow("Prediction horizon", self.horizon)

        self.model = QComboBox()
        live_form.addRow("Model", self.model)
        self.live_card.add(live_form)

        live_buttons = QHBoxLayout()
        self.load_button = QPushButton("Load Market Window")
        self.load_button.setObjectName("Primary")
        self.load_button.clicked.connect(self.load_market_window)
        live_buttons.addWidget(self.load_button)

        self.predict_button = QPushButton("Run Prediction")
        self.predict_button.setObjectName("Primary")
        self.predict_button.clicked.connect(self.run_prediction)
        live_buttons.addWidget(self.predict_button)

        self.evaluate_button = QPushButton("Evaluate Pending")
        self.evaluate_button.clicked.connect(self.evaluate_pending)
        live_buttons.addWidget(self.evaluate_button)
        live_buttons.addStretch()
        self.live_card.add(live_buttons)
        self.content_layout.addWidget(self.live_card)

        # ---------------------------------------------------------
        # Historical CSV controls
        # ---------------------------------------------------------
        self.historical_card = Card("Historical / CSV test controls")
        history_form = QFormLayout()
        history_form.setSpacing(10)

        dataset_row = QHBoxLayout()
        self.csv_path = QLineEdit()
        self.csv_path.setPlaceholderText("Select a CSV dataset…")
        dataset_row.addWidget(self.csv_path, 1)
        self.browse_csv = QPushButton("Browse CSV")
        self.browse_csv.clicked.connect(self.browse_csv_file)
        dataset_row.addWidget(self.browse_csv)
        history_form.addRow("Dataset", dataset_row)

        model_path_row = QHBoxLayout()
        self.model_path = QLineEdit()
        self.model_path.setPlaceholderText("Select a trained .joblib/.pkl/.json/.ubj model artifact…")
        model_path_row.addWidget(self.model_path, 1)
        self.browse_model = QPushButton("Browse Model")
        self.browse_model.clicked.connect(self.browse_model_file)
        model_path_row.addWidget(self.browse_model)
        history_form.addRow("Model artifact", model_path_row)

        self.hist_model = QComboBox()
        self.hist_model.addItem("Select model", None)
        self.hist_model.currentIndexChanged.connect(self._historical_model_changed)
        history_form.addRow("Model", self.hist_model)

        self.hist_interval = QComboBox()
        self.hist_interval.addItem("1 minute", "1m")
        self.hist_interval.addItem("5 minutes", "5m")
        self.hist_interval.addItem("15 minutes", "15m")
        history_form.addRow("Interval", self.hist_interval)

        date_row = QHBoxLayout()
        self.date_from = QDateEdit()
        self.date_from.setCalendarPopup(True)
        self.date_from.setDate(QDate(2025, 1, 1))
        date_row.addWidget(self.date_from)
        date_row.addWidget(QLabel("to"))
        self.date_to = QDateEdit()
        self.date_to.setCalendarPopup(True)
        self.date_to.setDate(QDate(2025, 12, 31))
        date_row.addWidget(self.date_to)
        history_form.addRow("Date range", date_row)

        time_row = QHBoxLayout()
        self.time_from = QTimeEdit(dt_time(9, 15))
        self.time_from.setDisplayFormat("HH:mm")
        time_row.addWidget(self.time_from)
        time_row.addWidget(QLabel("to"))
        self.time_to = QTimeEdit(dt_time(15, 30))
        self.time_to.setDisplayFormat("HH:mm")
        time_row.addWidget(self.time_to)
        history_form.addRow("Time range", time_row)

        self.hist_window = QSpinBox()
        self.hist_window.setRange(1, 240)
        self.hist_window.setValue(30)
        self.hist_window.setSuffix(" min")
        history_form.addRow("Input window", self.hist_window)

        self.hist_horizon = QSpinBox()
        self.hist_horizon.setRange(1, 120)
        self.hist_horizon.setValue(5)
        self.hist_horizon.setSuffix(" min")
        history_form.addRow("Prediction horizon", self.hist_horizon)

        self.historical_card.add(history_form)

        history_buttons = QHBoxLayout()
        self.inspect_csv_button = QPushButton("Load Dataset")
        self.inspect_csv_button.setObjectName("Primary")
        self.inspect_csv_button.clicked.connect(self.inspect_csv)
        history_buttons.addWidget(self.inspect_csv_button)

        self.run_test_button = QPushButton("Run Historical Test")
        self.run_test_button.setObjectName("Primary")
        self.run_test_button.clicked.connect(self.run_historical_test)
        history_buttons.addWidget(self.run_test_button)
        history_buttons.addStretch()
        self.historical_card.add(history_buttons)
        self.content_layout.addWidget(self.historical_card)

        # ---------------------------------------------------------
        # Status
        # ---------------------------------------------------------
        status_row = QHBoxLayout()
        self.status = StatusBadge("● Waiting for data")
        status_row.addWidget(self.status)
        status_row.addStretch()
        self.content_layout.addLayout(status_row)

        # ---------------------------------------------------------
        # Live result cards
        # ---------------------------------------------------------
        self.live_results_card = QWidget()
        live_results_layout = QHBoxLayout(self.live_results_card)
        live_results_layout.setContentsMargins(0, 0, 0, 0)
        self.predicted_value = self._metric(live_results_layout, "Predicted price", "—")
        self.prediction_status = self._metric(live_results_layout, "Prediction status", "—")
        self.target_time = self._metric(live_results_layout, "Target time", "—")
        self.error_value = self._metric(live_results_layout, "Actual / error", "—")
        self.content_layout.addWidget(self.live_results_card)

        # ---------------------------------------------------------
        # Historical metrics
        # ---------------------------------------------------------
        self.hist_metrics_card = Card("Historical test metrics")
        metrics_grid = QHBoxLayout()
        self.hist_samples = self._metric(metrics_grid, "Samples", "—", add_to_row=False)
        self.hist_mae = self._metric(metrics_grid, "MAE", "—", add_to_row=False)
        self.hist_rmse = self._metric(metrics_grid, "RMSE", "—", add_to_row=False)
        self.hist_r2 = self._metric(metrics_grid, "R²", "—", add_to_row=False)
        self.hist_reg_acc = self._metric(metrics_grid, "Regression accuracy", "—", add_to_row=False)
        self.hist_error_rate = self._metric(metrics_grid, "Avg error rate", "—", add_to_row=False)
        self.hist_metrics_card.add(metrics_grid)

        baseline_label = QLabel("Persistence baseline: —")
        baseline_label.setObjectName("Muted")
        self.baseline_label = baseline_label
        self.hist_metrics_card.add(baseline_label)
        self.content_layout.addWidget(self.hist_metrics_card)

        # ---------------------------------------------------------
        # Historical chart
        # ---------------------------------------------------------
        chart_card = Card("Historical actual vs predicted")
        self.hist_chart = SimpleLineChart()
        chart_card.add(self.hist_chart)
        self.content_layout.addWidget(chart_card)

        # ---------------------------------------------------------
        # Details
        # ---------------------------------------------------------
        self.details_card = Card("Prediction details")
        self.details = QLabel("No prediction has been created in this session.")
        self.details.setObjectName("Muted")
        self.details.setWordWrap(True)
        self.details_card.add(self.details)
        self.content_layout.addWidget(self.details_card)

        # ---------------------------------------------------------
        # Live market input table
        # ---------------------------------------------------------
        self.market_card = Card("Latest live input window")
        self.market_table = QTableWidget(0, 5)
        self.market_table.setHorizontalHeaderLabels(["Datetime", "Open", "High", "Low", "Close"])
        self.market_table.setEditTriggers(QTableWidget.NoEditTriggers)
        self.market_table.verticalHeader().setVisible(False)
        self.market_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.market_card.add(self.market_table)
        self.content_layout.addWidget(self.market_card, 1)

        # ---------------------------------------------------------
        # Historical result table
        # ---------------------------------------------------------
        self.hist_table_card = Card("Historical test samples")
        self.hist_table = QTableWidget(0, 8)
        self.hist_table.setHorizontalHeaderLabels([
            "Datetime", "Current", "Predicted", "Actual", "Error", "Error %", "Pred Dir", "Actual Dir"
        ])
        self.hist_table.setEditTriggers(QTableWidget.NoEditTriggers)
        self.hist_table.verticalHeader().setVisible(False)
        self.hist_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.hist_table.setMaximumHeight(360)
        self.hist_table_card.add(self.hist_table)
        self.content_layout.addWidget(self.hist_table_card)

        self.timer = QTimer(self)
        self.timer.setInterval(30_000)
        self.timer.timeout.connect(self.evaluate_pending)
        self.timer.start()

        self.hist_metrics_card.hide()
        self.hist_table_card.hide()
        self.hist_chart_card = None
        # Chart card visibility is controlled directly through its parent widget.
        chart_card.hide()
        self._historical_chart_card = chart_card

        self._mode_changed()
        QTimer.singleShot(100, self.refresh_models)

    def _metric(self, row, title: str, value: str, add_to_row: bool = True):
        card = Card(title)
        label = QLabel(value)
        label.setObjectName("MetricValue")
        card.add(label)
        if add_to_row:
            row.addWidget(card, 1)
        return label

    def _mode_changed(self):
        historical = self.mode.currentData() == "historical"
        self.live_card.setVisible(not historical)
        self.live_results_card.setVisible(not historical)
        self.market_card.setVisible(not historical)
        self.details_card.setVisible(not historical)
        self.historical_card.setVisible(historical)
        self.hist_metrics_card.setVisible(historical)
        self._historical_chart_card.setVisible(historical)
        self.hist_table_card.setVisible(historical)

        if historical:
            self.status.setText("● Historical / CSV test mode")
        else:
            self.status.setText("● Live prediction mode")

    def refresh_models(self):
        self.model.clear()
        self.hist_model.clear()
        self.hist_model.addItem("Select model", None)
        self._historical_artifacts = {}
        if self.services is None:
            self.model.addItem("No backend", None)
            return

        # Live mode only exposes models explicitly active in the live registry.
        try:
            models = self.services.models.list_available_models()
        except Exception as exc:
            self.model.addItem(f"Unavailable: {exc}", None)
            models = []

        added_live = 0
        for item in models:
            model_id = item.get("model_id") if isinstance(item, dict) else getattr(item, "model_id", None)
            name = item.get("name") or item.get("model_name") if isinstance(item, dict) else getattr(item, "model_name", model_id)
            active = item.get("active", True) if isinstance(item, dict) else getattr(item, "active", True)
            if model_id and active:
                self.model.addItem(str(name), str(model_id))
                added_live += 1
        if added_live == 0:
            self.model.addItem("No active live model", None)

        # Historical mode exposes every trained artifact registered in SQLite,
        # including the three regression and three classification models.
        try:
            trained = self.services.models.list_trained_models()
            for row in trained:
                model_id = row.get("model_id")
                if not model_id:
                    continue
                metadata = self._parse_model_metadata(row.get("metadata_json"))
                task = metadata.get("task_type", "regression")
                name = row.get("model_name") or model_id
                self.hist_model.addItem(f"{name} [{task}]", model_id)
                self._historical_artifacts[model_id] = row.get("artifact_path") or metadata.get("artifact_path")
        except Exception:
            pass

    def _historical_model_changed(self):
        model_id = self.hist_model.currentData()
        if not model_id:
            return
        path = getattr(self, "_historical_artifacts", {}).get(model_id)
        if path:
            self.model_path.setText(str(path))

    @staticmethod
    def _parse_model_metadata(value):
        try:
            import json
            return json.loads(value or "{}")
        except Exception:
            return {}

    def browse_csv_file(self):
        path, _ = QFileDialog.getOpenFileName(self, "Select CSV dataset", "", "CSV Files (*.csv)")
        if path:
            self.csv_path.setText(path)
            self.inspect_csv()

    def browse_model_file(self):
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Select trained model artifact",
            "",
            "Model Files (*.joblib *.pkl *.pickle *.json *.ubj);;All Files (*)",
        )
        if path:
            self.model_path.setText(path)

    def inspect_csv(self):
        path = self.csv_path.text().strip()
        if not path:
            self.status.setText("● Select a CSV dataset first")
            return
        try:
            info = self.historical_service.inspect_csv(path)
            first = info["first_datetime"]
            last = info["last_datetime"]
            self.date_from.setDate(QDate(first.year, first.month, first.day))
            self.date_to.setDate(QDate(last.year, last.month, last.day))
            self.details.setText(
                f"Dataset loaded: {Path(path).name}\n"
                f"Available range: {self._format_dt(first)} → {self._format_dt(last)}\n"
                f"Columns: {len(info['columns'])}\n"
                f"Pre-check rows: {info['sample_rows']}\n"
                f"Existing target_future_close: {'Yes' if info['has_target_future_close'] else 'No — target will be matched from future timestamps.'}"
            )
            self.status.setText("● CSV dataset loaded and validated")
        except Exception as exc:
            self.status.setText(f"● CSV unavailable: {exc}")

    def run_historical_test(self):
        csv_path = self.csv_path.text().strip()
        model_path = self.model_path.text().strip()
        model_id = self.hist_model.currentData()
        if not csv_path:
            self.status.setText("● Select a CSV dataset first")
            return
        if not model_path:
            self.status.setText("● Select a trained model artifact first")
            return
        if not model_id:
            self.status.setText("● Select a model")
            return

        self.run_test_button.setEnabled(False)
        self.inspect_csv_button.setEnabled(False)
        self.status.setText("● Running historical test…")
        try:
            result = self.historical_service.run_test(
                csv_path=csv_path,
                model_path=model_path,
                model_id=str(model_id),
                date_from=self.date_from.date().toPython(),
                date_to=self.date_to.date().toPython(),
                time_from=self.time_from.time().toPython(),
                time_to=self.time_to.time().toPython(),
                horizon_minutes=self.hist_horizon.value(),
                interval=self.hist_interval.currentData() or "1m",
            )
            self.last_historical_result = result
            self._show_historical_result(result)
            self.status.setText(
                f"● Historical test complete • {result.samples:,} evaluated samples"
            )
        except Exception as exc:
            self.last_historical_result = None
            self.status.setText(f"● Historical test failed: {exc}")
        finally:
            self.run_test_button.setEnabled(True)
            self.inspect_csv_button.setEnabled(True)

    def _show_historical_result(self, result: HistoricalTestResult):
        self.hist_samples.setText(f"{result.samples:,}")

        if result.task_type == "classification":
            self.hist_mae.setText("—")
            self.hist_rmse.setText("—")
            self.hist_r2.setText("—")
            self.hist_direction.setText(
                "—" if result.accuracy is None else f"{result.accuracy:.2f}%"
            )
            self.baseline_label.setText(
                f"Classification • Precision {result.precision:.2f}% • Recall {result.recall:.2f}% • "
                f"F1 {result.f1:.2f}% • Majority baseline {result.majority_accuracy:.2f}%"
            )
            self.hist_chart.clear()
            display_rows = result.rows[-300:]
            self.hist_table.setRowCount(len(display_rows))
            for r, item in enumerate(display_rows):
                values = [
                    self._format_dt(item["datetime"]), "—", "—", "—", "—", "—",
                    self._direction_text(item["predicted_direction"]),
                    self._direction_text(item["actual_direction"]),
                ]
                for c, value in enumerate(values):
                    self.hist_table.setItem(r, c, QTableWidgetItem(str(value)))
            return

        self.hist_mae.setText(f"{result.mae:.4f}")
        self.hist_rmse.setText(f"{result.rmse:.4f}")
        self.hist_r2.setText("—" if result.r2 != result.r2 else f"{result.r2:.6f}")
        reg_acc = getattr(result, "regression_accuracy", None)
        err_rate = getattr(result, "avg_error_rate", None)
        self.hist_reg_acc.setText("—" if reg_acc is None else f"{reg_acc:.2f}%")
        self.hist_error_rate.setText("—" if err_rate is None else f"{err_rate:.2f}%")
        self.baseline_label.setText(
            f"Persistence baseline • MAE {result.baseline_mae:.4f} • RMSE {result.baseline_rmse:.4f}"
        )

        actual = [r["actual_price"] for r in result.rows]
        predicted = [r["predicted_price"] for r in result.rows]
        self.hist_chart.set_data(actual, predicted)

        display_rows = result.rows[-300:]
        self.hist_table.setRowCount(len(display_rows))
        for r, item in enumerate(display_rows):
            values = [
                self._format_dt(item["datetime"]),
                self._money(item["current_price"]),
                self._money(item["predicted_price"]),
                self._money(item["actual_price"]),
                self._money(item["error"]),
                "—" if item["error_pct"] is None else f"{item['error_pct']:.3f}%",
                self._direction_text(item["predicted_direction"]),
                self._direction_text(item["actual_direction"]),
            ]
            for c, value in enumerate(values):
                self.hist_table.setItem(r, c, QTableWidgetItem(str(value)))

    def load_market_window(self):
        if self.services is None:
            self.status.setText("● Backend unavailable")
            return
        self.load_button.setEnabled(False)
        self.status.setText("● Loading real 1-minute market data…")
        try:
            symbol = self.symbol.currentData() or "NIFTY50"
            interval = self.interval.currentData() or "1m"
            minutes = self.input_window.value()
            frame = self.services.data.get_latest(symbol, interval, minutes)
            if frame is None or frame.empty:
                self.current_frame = None
                self._clear_market_table()
                self.status.setText("● No market data returned")
                return
            self.current_frame = frame
            self._fill_market_table(frame)
            latest = frame.iloc[-1]
            self.status.setText(f"● Market window loaded • {len(frame)} rows • latest {latest['datetime']}")
        except Exception as exc:
            self.current_frame = None
            self._clear_market_table()
            self.status.setText(f"● Market data unavailable: {exc}")
        finally:
            self.load_button.setEnabled(True)

    def _fill_market_table(self, frame):
        rows = frame.tail(30)
        self.market_table.setRowCount(len(rows))
        for r, (_, item) in enumerate(rows.iterrows()):
            values = [
                str(item.get("datetime", "—")),
                self._money(item.get("Open")),
                self._money(item.get("High")),
                self._money(item.get("Low")),
                self._money(item.get("Close")),
            ]
            for c, value in enumerate(values):
                self.market_table.setItem(r, c, QTableWidgetItem(value))

    def _clear_market_table(self):
        self.market_table.setRowCount(0)

    def _request(self):
        model_id = self.model.currentData()
        if not model_id:
            raise RuntimeError("No active model is configured.")
        return LivePredictionRequest(
            symbol=self.symbol.currentData() or "NIFTY50",
            interval=self.interval.currentData() or "1m",
            input_window_minutes=self.input_window.value(),
            prediction_horizon_minutes=self.horizon.value(),
            model_id=model_id,
        )

    def run_prediction(self):
        if self.services is None:
            self.status.setText("● Backend unavailable")
            return
        self.predict_button.setEnabled(False)
        self.status.setText("● Creating real prediction…")
        try:
            record = self.services.predictions.predict_live(self._request())
            repo = getattr(self.services, "prediction_repository", None)
            if repo is not None:
                repo.insert(record)
            self._show_record(record)
            self.status.setText("● Prediction created • waiting for target data")
        except Exception as exc:
            self.predicted_value.setText("—")
            self.prediction_status.setText("UNAVAILABLE")
            self.target_time.setText("—")
            self.error_value.setText("—")
            self.details.setText(str(exc))
            self.status.setText(f"● Prediction unavailable: {exc}")
        finally:
            self.predict_button.setEnabled(True)

    def evaluate_pending(self):
        if self.services is None or self.mode.currentData() != "live":
            return
        try:
            evaluated = self.services.predictions.evaluate_pending()
            repo = getattr(self.services, "prediction_repository", None)
            for record in evaluated:
                if repo is not None:
                    repo.update_evaluation(record)
                self._show_record(record)
            if evaluated:
                self.status.setText(f"● Evaluated {len(evaluated)} pending prediction(s)")
        except Exception as exc:
            self.status.setText(f"● Evaluation waiting: {exc}")

    def _show_record(self, record):
        predicted = getattr(record, "predicted_price", None)
        self.predicted_value.setText("—" if predicted is None else self._money(predicted))
        self.prediction_status.setText(str(getattr(record, "status", "—")))
        self.target_time.setText(self._format_time(getattr(record, "target_time", None)))
        actual = getattr(record, "actual_price", None)
        error_pct = getattr(record, "price_error_pct", None)
        if actual is None:
            self.error_value.setText("—")
        else:
            error_text = "—" if error_pct is None else f"{float(error_pct):.3f}%"
            self.error_value.setText(f"{self._money(actual)} / {error_text}")
        direction = getattr(record, "direction_correct", None)
        direction_text = "—" if direction is None else ("Correct" if direction else "Wrong")
        self.details.setText(
            f"Prediction ID: {getattr(record, 'prediction_id', '—')}\n"
            f"Model: {record.request.model_id}\n"
            f"Input: {record.request.input_window_minutes} min @ {record.request.interval}\n"
            f"Horizon: {record.request.prediction_horizon_minutes} min\n"
            f"Prediction time: {self._format_time(getattr(record, 'prediction_time', None))}\n"
            f"Input start: {self._format_time(getattr(record, 'input_start', None))}\n"
            f"Input end: {self._format_time(getattr(record, 'input_end', None))}\n"
            f"Actual direction: {direction_text}"
        )

    @staticmethod
    def _money(value):
        try:
            return f"₹{float(value):,.2f}"
        except (TypeError, ValueError):
            return "—"

    @staticmethod
    def _direction_text(value):
        if value is None:
            return "—"
        return "UP" if int(value) > 0 else "DOWN" if int(value) < 0 else "FLAT"

    @staticmethod
    def _format_time(value):
        if value is None:
            return "—"
        try:
            return value.astimezone().strftime("%Y-%m-%d %H:%M:%S %Z")
        except Exception:
            return str(value)

    @staticmethod
    def _format_dt(value):
        try:
            if hasattr(value, "tz_convert"):
                return value.strftime("%Y-%m-%d %H:%M:%S %Z")
            return value.strftime("%Y-%m-%d %H:%M:%S")
        except Exception:
            return str(value)
