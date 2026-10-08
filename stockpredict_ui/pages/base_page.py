from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel


class BasePage(QWidget):
    page_title = "StockPredict"

    def __init__(self, description="", parent=None):
        super().__init__(parent)
        self.root = QVBoxLayout(self)
        self.root.setContentsMargins(24, 24, 24, 24)
        self.root.setSpacing(18)

        title = QLabel(self.page_title)
        title.setObjectName("PageTitle")
        self.root.addWidget(title)

        if description:
            subtitle = QLabel(description)
            subtitle.setObjectName("PageDescription")
            subtitle.setWordWrap(True)
            self.root.addWidget(subtitle)

    def add(self, widget):
        self.root.addWidget(widget)
        return widget
