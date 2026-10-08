from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QMainWindow,
    QWidget,
    QVBoxLayout,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QStackedWidget,
    QFrame,
)

from .theme import APP_QSS, NAV_STYLE

from .pages.dashboard import DashboardPage
from .pages.prediction import PredictionPage
from .pages.model_lab import ModelLabPage
from .pages.market_info import MarketInfoPage
from .pages.data_manager import DataManagerPage
from .pages.history import HistoryPage
from .pages.settings import SettingsPage


class MainWindow(QMainWindow):
    def __init__(self, services=None, parent=None):
        super().__init__(parent)

        # ---------------------------------------------------------
        # Basic window configuration
        # ---------------------------------------------------------
        self.services = services

        self.setWindowTitle("StockPredict")
        self.setMinimumSize(1200, 720)
        self.resize(1600, 900)

        # Application stylesheet
        self.setStyleSheet(APP_QSS)

        # ---------------------------------------------------------
        # Application pages
        # ---------------------------------------------------------
        self.pages = [
            ("Dashboard", "Dashboard", DashboardPage),
            ("Prediction", "Prediction", PredictionPage),
            ("Model Lab", "Model Lab", ModelLabPage),
            ("Market Information", "Market Information", MarketInfoPage),
            ("Data Manager", "Data Manager", DataManagerPage),
            ("History", "History", HistoryPage),
            ("Settings", "Settings", SettingsPage),
        ]

        # IMPORTANT:
        # _build_sidebar() uses self.nav_buttons.
        # Therefore this MUST be initialized before
        # _build_sidebar() is called.
        self.nav_buttons = {}

        # ---------------------------------------------------------
        # Central widget
        # ---------------------------------------------------------
        central = QWidget()
        self.setCentralWidget(central)

        outer = QHBoxLayout(central)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # ---------------------------------------------------------
        # Sidebar
        # ---------------------------------------------------------
        outer.addWidget(self._build_sidebar())

        # ---------------------------------------------------------
        # Main content
        # ---------------------------------------------------------
        content = QWidget()

        content_layout = QVBoxLayout(content)
        content_layout.setContentsMargins(18, 18, 18, 18)
        content_layout.setSpacing(14)

        # Top bar
        content_layout.addWidget(self._build_topbar())

        # Page stack
        self.stack = QStackedWidget()
        content_layout.addWidget(self.stack, 1)

        outer.addWidget(content, 1)

        # ---------------------------------------------------------
        # Create pages
        # ---------------------------------------------------------
        for label, _, page_cls in self.pages:
            page = page_cls(self.services, self)
            self.stack.addWidget(page)

        # ---------------------------------------------------------
        # Navigation
        # ---------------------------------------------------------
        self._bind_nav_buttons()

        # Open Dashboard by default
        self._select_page("Dashboard")

    # =============================================================
    # SIDEBAR
    # =============================================================

    def _build_sidebar(self):
        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(235)

        layout = QVBoxLayout(sidebar)
        layout.setContentsMargins(16, 18, 16, 16)
        layout.setSpacing(8)

        # ---------------------------------------------------------
        # Logo / brand
        # ---------------------------------------------------------
        brand = QLabel("StockPredict")
        brand.setObjectName("Brand")
        layout.addWidget(brand)

        subtitle = QLabel("AI market prediction")
        subtitle.setObjectName("Subtitle")
        layout.addWidget(subtitle)

        layout.addSpacing(14)

        # ---------------------------------------------------------
        # Navigation buttons
        # ---------------------------------------------------------
        for label, _, _ in self.pages:
            button = QPushButton(label)

            button.setObjectName("NavButton")
            button.setCheckable(True)
            button.setCursor(Qt.PointingHandCursor)
            button.setStyleSheet(NAV_STYLE)

            # Store the button
            self.nav_buttons[label] = button

            layout.addWidget(button)

        # Push status to bottom
        layout.addStretch()

        # ---------------------------------------------------------
        # Backend status
        # ---------------------------------------------------------
        status = QLabel("● Backend ready")
        status.setObjectName("StatusDot")
        layout.addWidget(status)

        return sidebar

    # =============================================================
    # TOP BAR
    # =============================================================

    def _build_topbar(self):
        bar = QFrame()
        bar.setObjectName("TopBar")

        layout = QHBoxLayout(bar)
        layout.setContentsMargins(14, 10, 14, 10)

        # Title
        title = QLabel("StockPredict Desktop")
        title.setStyleSheet(
            "font-weight: 700; color: #101828;"
        )
        layout.addWidget(title)

        # Push connection status to the right
        layout.addStretch()

        connection = QLabel("Local backend")
        connection.setStyleSheet(
            "color: #667085;"
        )
        layout.addWidget(connection)

        return bar

    # =============================================================
    # NAVIGATION CONNECTIONS
    # =============================================================

    def _bind_nav_buttons(self):
        for label, button in self.nav_buttons.items():
            button.clicked.connect(
                lambda checked=False, name=label: self._select_page(name)
            )

    # =============================================================
    # PAGE SELECTION
    # =============================================================

    def _select_page(self, label: str):
        # Update button selection
        for name, button in self.nav_buttons.items():
            button.setChecked(name == label)

        # Find page index
        labels = list(self.nav_buttons.keys())

        if label not in labels:
            return

        index = labels.index(label)

        # Display page
        self.stack.setCurrentIndex(index)