from __future__ import annotations

from datetime import time as dt_time

from PySide6.QtCore import QDate
from PySide6.QtWidgets import (
    QApplication, QDateEdit, QFormLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton,
    QSpinBox, QDoubleSpinBox, QComboBox, QFileDialog, QTimeEdit, QTableWidget,
    QTableWidgetItem, QHeaderView, QVBoxLayout, QScrollArea, QWidget, QGroupBox, QCheckBox,
)

from .base_page import BasePage
from ..widgets import Card
from stockpredict_services.model_training_service import ModelTrainingService


class ModelLabPage(BasePage):
    page_title = "Model Lab"

    def __init__(self, services=None, parent=None):
        super().__init__(
            "Train all six StockPredict tabular models from your CSV, persist artifacts, and register their metrics.",
            parent,
        )
        self.services = services

        body = QScrollArea()
        body.setWidgetResizable(True)
        body.setFrameShape(QScrollArea.NoFrame)
        content = QWidget()
        self.layout = QVBoxLayout(content)
        self.layout.setContentsMargins(0, 0, 0, 0)
        self.layout.setSpacing(18)
        body.setWidget(content)
        self.add(body)

        data_card = Card("Training configuration")
        form = QFormLayout()
        form.setSpacing(10)

        dataset_row = QHBoxLayout()
        self.csv_path = QLineEdit()
        self.csv_path.setPlaceholderText("Select a training CSV…")
        dataset_row.addWidget(self.csv_path, 1)
        browse = QPushButton("Browse CSV")
        browse.clicked.connect(self.browse_csv)
        dataset_row.addWidget(browse)
        form.addRow("Dataset", dataset_row)

        # Multiple models can be selected and trained with one shared
        # dataset/date/time configuration. Training still runs sequentially
        # so each model gets its own independent artifact and metrics.
        model_box = QGroupBox("Models to train on the same data")
        model_box_layout = QVBoxLayout(model_box)
        model_box_layout.setSpacing(6)

        select_row = QHBoxLayout()
        self.select_all_models = QCheckBox("Select all six")
        self.select_all_models.setChecked(True)
        self.select_all_models.stateChanged.connect(self._select_all_changed)
        select_row.addWidget(self.select_all_models)

        clear_button = QPushButton("Clear")
        clear_button.clicked.connect(self._clear_models)
        select_row.addWidget(clear_button)
        select_row.addStretch()
        model_box_layout.addLayout(select_row)

        self.model_checks: dict[str, QCheckBox] = {}
        for item in ModelTrainingService.available_models():
            prefix = "Regression" if item["task_type"] == "regression" else "Classification"
            checkbox = QCheckBox(f"{prefix} • {item['model_name']}")
            checkbox.setChecked(True)
            checkbox.setProperty("model_id", item["model_id"])
            checkbox.stateChanged.connect(self._model_selection_changed)
            self.model_checks[item["model_id"]] = checkbox
            model_box_layout.addWidget(checkbox)

        self.model_selection_label = QLabel("6 models selected")
        self.model_selection_label.setObjectName("Muted")
        model_box_layout.addWidget(self.model_selection_label)

        form.addRow("Models", model_box)

        self.task_label = QLabel("Regression + Classification → target_future_close / target_direction")
        self.task_label.setObjectName("Muted")
        form.addRow("Targets", self.task_label)

        self.interval = QComboBox()
        self.interval.addItem("1 minute", "1m")
        self.interval.addItem("5 minutes", "5m")
        self.interval.addItem("15 minutes", "15m")
        form.addRow("Interval", self.interval)

        self.horizon = QSpinBox()
        self.horizon.setRange(1, 120)
        self.horizon.setValue(5)
        self.horizon.setSuffix(" min")
        form.addRow("Prediction horizon", self.horizon)

        date_row = QHBoxLayout()
        self.date_from = QDateEdit(QDate(2025, 1, 1))
        self.date_from.setCalendarPopup(True)
        date_row.addWidget(self.date_from)
        date_row.addWidget(QLabel("to"))
        self.date_to = QDateEdit(QDate(2025, 12, 31))
        self.date_to.setCalendarPopup(True)
        date_row.addWidget(self.date_to)
        form.addRow("Date range", date_row)

        time_row = QHBoxLayout()
        self.time_from = QTimeEdit(dt_time(9, 15))
        self.time_from.setDisplayFormat("HH:mm")
        time_row.addWidget(self.time_from)
        time_row.addWidget(QLabel("to"))
        self.time_to = QTimeEdit(dt_time(15, 30))
        self.time_to.setDisplayFormat("HH:mm")
        time_row.addWidget(self.time_to)
        form.addRow("Time range", time_row)

        self.validation = QDoubleSpinBox()
        self.validation.setRange(1, 49)
        self.validation.setValue(20)
        self.validation.setDecimals(0)
        self.validation.setSuffix(" %")
        form.addRow("Validation", self.validation)

        self.sample_limit = QSpinBox()
        self.sample_limit.setRange(0, 10_000_000)
        self.sample_limit.setValue(100_000)
        self.sample_limit.setSpecialValueText("All rows")
        form.addRow("Sample limit", self.sample_limit)

        hyper_row = QHBoxLayout()
        self.depth = QSpinBox()
        self.depth.setRange(1, 20)
        self.depth.setValue(6)
        hyper_row.addWidget(QLabel("Max depth"))
        hyper_row.addWidget(self.depth)
        self.estimators = QSpinBox()
        self.estimators.setRange(50, 2000)
        self.estimators.setValue(300)
        hyper_row.addWidget(QLabel("Estimators"))
        hyper_row.addWidget(self.estimators)
        form.addRow("Tree parameters", hyper_row)

        data_card.add(form)

        buttons = QHBoxLayout()
        inspect = QPushButton("Inspect Dataset")
        inspect.setObjectName("Primary")
        inspect.clicked.connect(self.inspect_dataset)
        buttons.addWidget(inspect)
        self.train_button = QPushButton("Train Selected Models")
        self.train_button.setObjectName("Primary")
        self.train_button.clicked.connect(self.train_models)
        buttons.addWidget(self.train_button)
        buttons.addStretch()
        data_card.add(buttons)
        self.layout.addWidget(data_card)

        self.status = QLabel("● Ready")
        self.status.setObjectName("StatusDot")
        self.layout.addWidget(self.status)

        self.info_card = Card("Training result")
        self.result = QLabel("No training run yet.")
        self.result.setWordWrap(True)
        self.result.setObjectName("Muted")
        self.info_card.add(self.result)
        self.layout.addWidget(self.info_card)

        self.models_card = Card("Registered trained models")
        self.models_table = QTableWidget(0, 10)
        self.models_table.setHorizontalHeaderLabels([
            "Model", "Task", "Status", "Features", "Train rows", "Validation",
            "MAE", "RMSE / Acc", "F1 / R²", "Artifact"
        ])
        self.models_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.models_table.setEditTriggers(QTableWidget.NoEditTriggers)
        self.models_card.add(self.models_table)
        self.layout.addWidget(self.models_card)

        self._update_model_selection_label()
        self.refresh_models()

    def _selected_model_ids(self) -> list[str]:
        return [model_id for model_id, checkbox in self.model_checks.items() if checkbox.isChecked()]

    def _update_model_selection_label(self):
        selected = self._selected_model_ids()
        self.model_selection_label.setText(f"{len(selected)} model(s) selected")
        if not selected:
            self.task_label.setText("No models selected")
            return
        selected_items = [item for item in ModelTrainingService.available_models() if item["model_id"] in selected]
        has_reg = any(item["task_type"] == "regression" for item in selected_items)
        has_cls = any(item["task_type"] == "classification" for item in selected_items)
        if has_reg and has_cls:
            self.task_label.setText("Regression + Classification → target_future_close / target_direction")
        elif has_cls:
            self.task_label.setText("Classification → target_direction (0/1)")
        else:
            self.task_label.setText("Regression → target_future_close")

    def _select_all_changed(self, state):
        checked = bool(state)
        for checkbox in self.model_checks.values():
            checkbox.blockSignals(True)
            checkbox.setChecked(checked)
            checkbox.blockSignals(False)
        self._update_model_selection_label()

    def _clear_models(self):
        self.select_all_models.blockSignals(True)
        self.select_all_models.setChecked(False)
        self.select_all_models.blockSignals(False)
        for checkbox in self.model_checks.values():
            checkbox.blockSignals(True)
            checkbox.setChecked(False)
            checkbox.blockSignals(False)
        self._update_model_selection_label()

    def _model_selection_changed(self, _state):
        selected = self._selected_model_ids()
        all_selected = len(selected) == len(self.model_checks)
        self.select_all_models.blockSignals(True)
        self.select_all_models.setChecked(all_selected)
        self.select_all_models.blockSignals(False)
        self._update_model_selection_label()

    def browse_csv(self):
        path, _ = QFileDialog.getOpenFileName(self, "Select training CSV", "", "CSV Files (*.csv)")
        if path:
            self.csv_path.setText(path)

    def inspect_dataset(self):
        try:
            if self.services is None or not hasattr(self.services, "model_training"):
                raise RuntimeError("Model training service is not configured.")
            info = self.services.model_training.inspect_csv(self.csv_path.text().strip())
            self.status.setText("● Dataset inspected")
            self.result.setText(
                f"Dataset: {info['path']}\n"
                f"Date range: {info['first_datetime']} → {info['last_datetime']}\n"
                f"Features: {info['feature_count']}\n"
                f"Regression target: {'Ready' if info['target_ready_for_regression'] else 'Missing'}\n"
                f"Classification target: {'Ready' if info['target_ready_for_classification'] else 'Missing'}"
            )
        except Exception as exc:
            self.status.setText(f"● Inspection failed: {exc}")
            self.result.setText(str(exc))

    def train_models(self):
        try:
            if self.services is None or not hasattr(self.services, "model_training"):
                raise RuntimeError("Model training service is not configured.")

            selected_ids = self._selected_model_ids()
            if not selected_ids:
                raise ValueError("Select at least one model to train.")

            csv_path = self.csv_path.text().strip()
            if not csv_path:
                raise ValueError("Select a training CSV first.")

            self.status.setText(f"● Training 0/{len(selected_ids)} selected model(s)…")

            available = {item["model_id"]: item for item in ModelTrainingService.available_models()}
            successful = []
            failed = []
            self.train_button.setEnabled(False)

            try:
                for index, model_id in enumerate(selected_ids, start=1):
                    item = available[model_id]
                    self.status.setText(
                        f"● Training {index}/{len(selected_ids)} • {item['model_name']}…"
                    )
                    QApplication.processEvents()
                    try:
                        result = self.services.model_training.train(
                            csv_path=csv_path,
                            model_id=model_id,
                            model_name=item["model_name"],
                            date_from=self.date_from.date().toPython(),
                            date_to=self.date_to.date().toPython(),
                            time_from=self.time_from.time().toPython(),
                            time_to=self.time_to.time().toPython(),
                            validation_percent=float(self.validation.value()),
                            sample_limit=int(self.sample_limit.value()),
                            interval=self.interval.currentData(),
                            horizon_minutes=int(self.horizon.value()),
                            max_depth=int(self.depth.value()),
                            n_estimators=int(self.estimators.value()),
                        )
                        successful.append(result)
                    except Exception as exc:
                        failed.append((item["model_name"], str(exc)))
                    self.refresh_models()
                    QApplication.processEvents()
            finally:
                self.train_button.setEnabled(True)

            lines = [
                f"Training batch completed: {len(successful)}/{len(selected_ids)} model(s) succeeded",
                f"Dataset: {csv_path}",
                f"Date range: {self.date_from.date().toString('yyyy-MM-dd')} → {self.date_to.date().toString('yyyy-MM-dd')}",
                f"Time range: {self.time_from.time().toString('HH:mm')} → {self.time_to.time().toString('HH:mm')}",
                f"Interval: {self.interval.currentData()} | Horizon: {self.horizon.value()} min",
                "",
            ]

            for result in successful:
                if result.task_type == "regression":
                    lines.extend([
                        f"✓ {result.model_name}",
                        f"  Train: {result.samples_train:,} | Validation: {result.samples_validation:,}",
                        f"  MAE: {result.mae:.6f}",
                        f"  RMSE: {result.rmse:.6f}",
                        f"  R²: {'—' if result.r2 is None else f'{result.r2:.6f}'}",
                        f"  Direction accuracy: {'—' if result.direction_accuracy is None else f'{result.direction_accuracy:.2f}%'}",
                        f"  Artifact: {result.artifact_path}",
                        "",
                    ])
                else:
                    lines.extend([
                        f"✓ {result.model_name}",
                        f"  Train: {result.samples_train:,} | Validation: {result.samples_validation:,}",
                        f"  Accuracy: {result.accuracy:.2f}%",
                        f"  Precision: {result.precision:.2f}%",
                        f"  Recall: {result.recall:.2f}%",
                        f"  F1: {result.f1:.2f}%",
                        f"  Majority baseline: {result.majority_accuracy:.2f}%",
                        f"  Artifact: {result.artifact_path}",
                        "",
                    ])

            if failed:
                lines.extend(["Failed models:", *[f"✗ {name}: {error}" for name, error in failed], ""])

            self.result.setText("\n".join(lines))
            self.status.setText(
                f"● Batch training completed • {len(successful)}/{len(selected_ids)} succeeded"
            )
            self.refresh_models()

        except Exception as exc:
            self.status.setText(f"● Training failed: {exc}")
            self.result.setText(str(exc))

    def refresh_models(self):
        try:
            trained = self.services.models.list_trained_models() if self.services else []
            self.models_table.setRowCount(len(trained))
            for r, row in enumerate(trained):
                metadata = self._parse_metadata(row.get("metadata_json"))
                task = metadata.get("task_type", "regression")
                values = [
                    row.get("model_id", "—"), task, row.get("status", "—"),
                    str(row.get("feature_count", "—")),
                    str(metadata.get("samples_train", "—")),
                    str(metadata.get("samples_validation", "—")),
                    self._metric(metadata.get("mae")),
                    self._metric(metadata.get("accuracy") if task == "classification" else metadata.get("rmse")),
                    self._metric(metadata.get("f1") if task == "classification" else metadata.get("r2")),
                    row.get("artifact_path", "—"),
                ]
                for c, value in enumerate(values):
                    self.models_table.setItem(r, c, QTableWidgetItem(str(value)))
        except Exception as exc:
            self.status.setText(f"● Model list unavailable: {exc}")

    @staticmethod
    def _parse_metadata(value):
        try:
            import json
            return json.loads(value or "{}")
        except Exception:
            return {}

    @staticmethod
    def _metric(value):
        if value is None:
            return "—"
        try:
            return f"{float(value):.6f}"
        except Exception:
            return str(value)
