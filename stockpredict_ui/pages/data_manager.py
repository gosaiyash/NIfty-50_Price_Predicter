from PySide6.QtWidgets import QLabel
from .base_page import BasePage


class DataManagerPage(BasePage):
    page_title = 'Data Manager'

    def __init__(self, services=None, parent=None):
        super().__init__('Fetch, validate and prepare data for training and live prediction.', parent)
        self.services = services

        info = QLabel(
            "Real backend data will appear here after the corresponding service "
            "operation is requested. No fabricated market values are used."
        )
        info.setObjectName("Muted")
        info.setWordWrap(True)
        self.add(info)
