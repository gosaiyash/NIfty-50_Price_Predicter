APP_QSS = """
QMainWindow {
    background: #F5F7FA;
}

QWidget {
    font-family: "Segoe UI";
    font-size: 13px;
    color: #172033;
}

QFrame#Sidebar {
    background: #101828;
    border: none;
}

QLabel#Brand {
    color: #FFFFFF;
    font-size: 20px;
    font-weight: 700;
}

QLabel#Subtitle {
    color: #98A2B3;
    font-size: 11px;
}

QPushButton#NavButton {
    color: #D0D5DD;
    background: transparent;
    border: none;
    border-radius: 9px;
    padding: 12px 14px;
    text-align: left;
    font-weight: 600;
}

QPushButton#NavButton:hover {
    background: #1D2939;
    color: #FFFFFF;
}

QPushButton#NavButton:checked {
    background: #344054;
    color: #FFFFFF;
}

QFrame#TopBar {
    background: #FFFFFF;
    border: 1px solid #EAECF0;
    border-radius: 12px;
}

QLabel#PageTitle {
    font-size: 24px;
    font-weight: 700;
    color: #101828;
}

QLabel#PageDescription {
    color: #667085;
}

QFrame#Card {
    background: #FFFFFF;
    border: 1px solid #EAECF0;
    border-radius: 14px;
}

QLabel#CardTitle {
    font-size: 14px;
    font-weight: 700;
    color: #101828;
}

QLabel#MetricValue {
    font-size: 23px;
    font-weight: 700;
    color: #101828;
}

QLabel#Muted {
    color: #667085;
}

QLabel#StatusDot {
    color: #12B76A;
    font-size: 12px;
    font-weight: 700;
}

QPushButton#Primary {
    background: #344054;
    color: #FFFFFF;
    border: none;
    border-radius: 8px;
    padding: 10px 16px;
    font-weight: 600;
}

QPushButton#Primary:hover {
    background: #1D2939;
}

QComboBox, QLineEdit {
    background: #FFFFFF;
    border: 1px solid #D0D5DD;
    border-radius: 8px;
    padding: 8px 10px;
}

QComboBox:focus, QLineEdit:focus {
    border: 1px solid #667085;
}

QTableWidget {
    background: #FFFFFF;
    border: 1px solid #EAECF0;
    border-radius: 10px;
    gridline-color: #F2F4F7;
}

QHeaderView::section {
    background: #F9FAFB;
    color: #475467;
    border: none;
    padding: 8px;
    font-weight: 600;
}
"""

NAV_STYLE = """
QPushButton#NavButton {
    min-height: 38px;
    max-height: 38px;
}
"""
