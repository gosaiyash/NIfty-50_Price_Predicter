from __future__ import annotations

from datetime import datetime, date, time, timedelta
from zoneinfo import ZoneInfo
from typing import Tuple, Set

IST = ZoneInfo("Asia/Kolkata")

# NSE Market Regular Hours (IST)
MARKET_OPEN_TIME = time(9, 15)
MARKET_CLOSE_TIME = time(15, 30)

# NSE National / Market Holidays (Standard NSE calendar for 2025 and 2026)
NSE_HOLIDAYS_2025_2026: Set[date] = {
    # 2025
    date(2025, 1, 26),  # Republic Day
    date(2025, 2, 26),  # Maha Shivratri
    date(2025, 3, 14),  # Holi
    date(2025, 3, 31),  # Id-Ul-Fitr
    date(2025, 4, 10),  # Mahavir Jayanti
    date(2025, 4, 14),  # Dr. B. R. Ambedkar Jayanti
    date(2025, 4, 18),  # Good Friday
    date(2025, 5, 1),   # Maharashtra Day
    date(2025, 6, 7),   # Bakri Id
    date(2025, 7, 6),   # Muharram
    date(2025, 8, 15),  # Independence Day
    date(2025, 8, 27),  # Ganesh Chaturthi
    date(2025, 10, 2),  # Mahatma Gandhi Jayanti
    date(2025, 10, 21), # Diwali Laxmi Pujan
    date(2025, 10, 22), # Diwali Balipratipada
    date(2025, 11, 5),  # Guru Nanak Jayanti
    date(2025, 12, 25), # Christmas
    # 2026
    date(2026, 1, 26),  # Republic Day
    date(2026, 3, 3),   # Holi
    date(2026, 3, 20),  # Id-Ul-Fitr
    date(2026, 4, 3),   # Good Friday
    date(2026, 4, 14),  # Dr. Ambedkar Jayanti
    date(2026, 5, 1),   # Maharashtra Day
    date(2026, 8, 15),  # Independence Day
    date(2026, 10, 2),  # Mahatma Gandhi Jayanti
    date(2026, 11, 8),  # Diwali Laxmi Pujan
    date(2026, 11, 24), # Guru Nanak Jayanti
    date(2026, 12, 25), # Christmas
}


def is_trading_day(d: date) -> bool:
    """Return True if date is a regular weekday and not an official NSE market holiday."""
    if d.weekday() >= 5:  # 5=Saturday, 6=Sunday
        return False
    if d in NSE_HOLIDAYS_2025_2026:
        return False
    return True


def is_market_open(dt: datetime | None = None) -> bool:
    """Check if the Indian stock market (NSE) is currently open."""
    dt = dt or datetime.now(IST)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST)
    else:
        dt = dt.astimezone(IST)

    if not is_trading_day(dt.date()):
        return False

    t = dt.time()
    return MARKET_OPEN_TIME <= t <= MARKET_CLOSE_TIME


def get_next_market_open(dt: datetime | None = None) -> datetime:
    """Find the exact datetime of the next market open session (09:15:00 IST)."""
    dt = dt or datetime.now(IST)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST)
    else:
        dt = dt.astimezone(IST)

    current_date = dt.date()
    current_time = dt.time()

    # If today is a trading day and it's before market open (e.g. 08:30 IST)
    if is_trading_day(current_date) and current_time < MARKET_OPEN_TIME:
        return datetime.combine(current_date, MARKET_OPEN_TIME, tzinfo=IST)

    # Otherwise, step day by day into the future to find the next trading day
    candidate_date = current_date + timedelta(days=1)
    while not is_trading_day(candidate_date):
        candidate_date += timedelta(days=1)

    return datetime.combine(candidate_date, MARKET_OPEN_TIME, tzinfo=IST)


def compute_target_schedule(
    now: datetime | None = None,
    horizon_minutes: int = 5,
) -> Tuple[datetime, str, bool, str]:
    """Calculate the accurate market target datetime, display status, market open state, and helpful description.
    
    Returns:
        target_time: datetime
        display_status: str (e.g. "PENDING" or "CLOSED • Target: Mon 09:20 IST")
        is_open: bool
        schedule_note: str
    """
    now = now or datetime.now(IST)
    if now.tzinfo is None:
        now = now.replace(tzinfo=IST)
    else:
        now = now.astimezone(IST)

    horizon_minutes = max(1, horizon_minutes)
    market_open = is_market_open(now)

    if market_open:
        # Market is currently open
        naive_target = now + timedelta(minutes=horizon_minutes)
        if naive_target.time() <= MARKET_CLOSE_TIME:
            # Target arrives within today's session
            target_time = naive_target
            display_status = "PENDING"
            schedule_note = f"Market is open. Target window arrives at {target_time.strftime('%H:%M:%S')} IST."
        else:
            # Prediction extends past today's 15:30 market close! Carry over remaining minutes to next session.
            session_end = datetime.combine(now.date(), MARKET_CLOSE_TIME, tzinfo=IST)
            elapsed_sec = (session_end - now).total_seconds()
            remaining_min = horizon_minutes - int(elapsed_sec / 60)
            next_open = get_next_market_open(now)
            target_time = next_open + timedelta(minutes=max(1, remaining_min))
            day_name = target_time.strftime("%A")
            display_status = f"EXTENDS • {day_name} {target_time.strftime('%H:%M')} IST"
            schedule_note = (
                f"Prediction horizon extends past today's 15:30 close. Target scheduled for "
                f"{day_name} at {target_time.strftime('%H:%M:%S')} IST."
            )
    else:
        # Market is CLOSED (Weekend, Holiday, Pre-market, or Post-market)
        next_open = get_next_market_open(now)
        target_time = next_open + timedelta(minutes=horizon_minutes)
        day_name = target_time.strftime("%A")
        time_str = target_time.strftime("%H:%M")

        is_today = (target_time.date() == now.date())
        if is_today:
            display_status = f"PRE-MARKET • Today {time_str} IST"
            schedule_note = (
                f"Market opens today at 09:15 IST. Target scheduled for {time_str}:00 IST ({horizon_minutes}m horizon)."
            )
        else:
            display_status = f"CLOSED • Target: {day_name} {time_str} IST"
            reason = "Weekend" if now.weekday() >= 5 else ("Holiday" if now.date() in NSE_HOLIDAYS_2025_2026 else "After-hours")
            schedule_note = (
                f"Market is closed ({reason}). Next market session is {day_name} 09:15 IST. "
                f"Target scheduled for {day_name} {time_str}:00 IST ({horizon_minutes}m horizon)."
            )

    return target_time, display_status, market_open, schedule_note
