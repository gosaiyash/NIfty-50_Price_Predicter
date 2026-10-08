from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QFrame, QVBoxLayout, QHBoxLayout, QLayout, QLabel, QPushButton,
    QSizePolicy, QSpacerItem
)


class Card(QFrame):
    def __init__(self, title=None, parent=None):
        super().__init__(parent)
        self.setObjectName("Card")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(16, 16, 16, 16)
        self.layout.setSpacing(10)

        if title:
            label = QLabel(title)
            label.setObjectName("CardTitle")
            self.layout.addWidget(label)

    def add(self, item):
        """Add either a QWidget or a QLayout to the card."""
        if isinstance(item, QLayout):
            self.layout.addLayout(item)
        else:
            self.layout.addWidget(item)
        return item


class PlaceholderChart(QFrame):
    def __init__(self, title="Market chart", parent=None):
        super().__init__(parent)
        self.setObjectName("Card")
        self.setMinimumHeight(320)
        layout = QVBoxLayout(self)
        layout.setContentsMargins(20, 20, 20, 20)

        title_label = QLabel(title)
        title_label.setObjectName("CardTitle")
        layout.addWidget(title_label)

        self.message = QLabel(
            "No market data loaded yet.\n"
            "The chart will display real data after the data service is connected."
        )
        self.message.setObjectName("Muted")
        self.message.setAlignment(Qt.AlignCenter)
        self.message.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        layout.addWidget(self.message)


class StatusBadge(QLabel):
    def __init__(self, text="● Backend ready", parent=None):
        super().__init__(text, parent)
        self.setObjectName("StatusDot")


class EmptyState(QFrame):
    def __init__(self, title, description, parent=None):
        super().__init__(parent)
        self.setObjectName("Card")
        layout = QVBoxLayout(self)
        layout.setContentsMargins(24, 24, 24, 24)

        t = QLabel(title)
        t.setObjectName("CardTitle")
        layout.addWidget(t)

        d = QLabel(description)
        d.setObjectName("Muted")
        d.setWordWrap(True)
        layout.addWidget(d)
        layout.addStretch()
