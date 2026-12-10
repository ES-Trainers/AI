# Live tournament data mapping (reads remain DISABLED)

I could not inspect the `bgmi-firebase` documents (no access, and the tournament pages render client-side), so this mapping is built from the field names you listed plus what the website pages say about its own rules. Please verify the "needs confirmation" rows.

| Field | Handling | Status |
|---|---|---|
| `status` | Only `registration_open`, `live`, `completed` recognised (your stated values); anything else = "unknown", registration state "unknown". | matches your description |
| `date` | A Firestore `timestampValue`, or an ISO string with `Z`/offset, is trusted as the start instant. A string without a zone (`2026-12-14T19:30:00`, `14 Dec 7:30pm`) is shown as published but **not** used for deadline maths (registration = "unknown"). Shown as `14 Dec 2026, 7:30 PM IST` (Asia/Kolkata, 12-hour). | **needs confirmation: real type of `date`; is the start time inside it or in `startTime`?** |
| Registration open? | Website rule (terms/bgmi/about): open only while `status = registration_open` AND slots left AND now < start - 48 h (IST). The context line states the result (`open until ...` / `closed (...)`), the model never does the arithmetic. | from the website text |
| Card removed after start | Tournaments whose start time has passed are dropped, as the BGMI page does. | from bgmi.html |
| `entryFeeInr`, `prizePoolInr` | Authoritative rupee amounts when numeric: `₹50`, `₹0 (free)`. | **needs confirmation they are rupees (not paise)** |
| `entryFee`, `prizePool` (legacy) | Numeric legacy values are **not assumed to be rupees**: ignored (shown "not published") unless `LEGACY_FEE_IS_INR="true"`. If both exist and differ (with the flag on) the line says "records disagree, needs confirmation". A string legacy value is shown as published (sanitised). | **needs confirmation: what the legacy fields hold** |
| missing fee / prize | "not published" (the website says unpublished details are simply not shown; terms say winner-wise prizes appear only when published). | from terms.html |
| `maxTeams`, `registeredTeams` | Must be numbers. "7 of 25 teams registered, 18 left"; if registered > max: "records disagree". Full = registered >= max. | matches your description |
| `name` / `title`, `match`, `map`, `startTime` | Allow-listed, sanitised, length-capped. `match` preferred over `map`. | **needs confirmation of the real key for the name** |
| everything else | Never read: unknown fields, maps, arrays and references are dropped. `bgmi-test-*` ids (any case) are removed. | - |

Duplicate tournament names are flagged "CONFLICT ... needs confirmation". Failed or non-200 reads fail closed to "can't show live details". Results are cached 60 s per isolate. Nothing here has been run against the real database.
