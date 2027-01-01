# Testing: plan and record

## Run on 2027-01-01
| Check | Result |
| --- | --- |
| ESLint, TypeScript, production build | Pass (also in CI) |
| Unit tests: money, CSV, permissions, validation, date ranges, translation keys | Pass |
| Database tests (PGlite): isolation, roles, orders, stock, production, invitations, public functions, seed | Pass |
| Browser tests (Chrome, 1440 px and 390 px): sign-in, register and catalogue pages in 3 languages without sideways scroll; private routes redirect; export returns 401; catalogue hides private data; form validation; unknown links | 10 pass |
| Hosted schema compared with tested schema | Identical |
| One quotation request sent from the public catalogue to the hosted database | Stored correctly |

Fixed during browser testing: sideways scrolling in Arabic; misplaced punctuation for English text on Arabic pages.

## Signed-in screens, walked through in Chrome on 2027-01-01
| Flow | Result |
| --- | --- |
| Registration, email confirmation, cooperative creation (done by the account owner) | Worked |
| Switching cooperative; 35 signed-in pages load | Pass |
| Create product, upload photograph to Storage | Pass |
| Stock entry; removing more than is in stock | Saved; refused with a message |
| Order: validation, draft, confirmed, in production, ready, shipped, delivered | Pass; stock went from 100 to 90 |
| Complete a batch; publish its traceability page | Pass |
| Add buyer; convert a quotation request to an order | Pass |
| Create and revoke an invitation link; save cooperative settings | Pass |
| 27 pages at 390 px in English and Arabic, no sideways scroll | Pass after fixes |

Fixed: header wider than a phone screen on every signed-in page; "1 batches"; converting a quotation opened the
order list instead of the new order.

The phone-width check renders server HTML in a narrow frame without scripts, so charts, menus and dialogs were
not checked at that width.

## Not tested
- Password reset, invitation acceptance by a second account, and roles other than owner.
- Traceability document, logo and banner uploads; warehouses, transfers and category editing in the browser.
- Concurrent batch completion and concurrent stock issues.
- Screen readers, keyboard-only use, performance.

## Next
Turn the flows above into automated browser tests using a dedicated test account.
PGlite imitates only the parts of Supabase the migrations use, so hosted behaviour still needs these checks.
