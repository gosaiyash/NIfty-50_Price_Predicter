# Phase 9 Fix — Windows SQLite file-lock issue

The original Phase 9 test used `with self.db.connect() as conn`, but SQLite's
connection context manager commits/rolls back without closing the connection.
On Windows this could leave `stockpredict.db` locked while TemporaryDirectory
was cleaning up.

The fixed `Database.connect()` is now a real context manager that always closes
the SQLite connection in `finally`, preventing WinError 32 during test cleanup.
