from PySide6.QtWidgets import QLabel
from .base_page import BasePage


class SettingsPage(BasePage):
    page_title = "Settings"

    def __init__(self, services=None, parent=None):
        super().__init__(
            "Application defaults, model behavior and optional trading feedback.",
            parent,
        )
        self.services = services
        info = QLabel(
            "Settings are backed by the local application service layer. "
            "Trading feedback is OFF by default."
        )
        info.setObjectName("Muted")
        info.setWordWrap(True)
        self.add(info)
