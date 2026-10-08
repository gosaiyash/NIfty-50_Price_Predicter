from PySide6.QtWidgets import QLabel
from .base_page import BasePage


class MarketInfoPage(BasePage):
    page_title = 'Market Information'

    def __init__(self, services=None, parent=None):
        super().__init__('Market data overview and instrument information.', parent)
        self.services = services

        info = QLabel(
            "Real backend data will appear here after the corresponding service "
            "operation is requested. No fabricated market values are used."
        )
        info.setObjectName("Muted")
        info.setWordWrap(True)
        self.add(info)
