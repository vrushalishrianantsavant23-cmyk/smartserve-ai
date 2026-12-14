# Card Reader Support Manual (Fictional - SmartServe Demo)

> This document is fictional training content created for a portfolio project. It does not describe any real product.

## Card Reader Fault Error C-501

Error C-501 "Card reader not responding" occurs when the terminal cannot detect or read inserted cards. Customers see "Card cannot be read. Please try again or contact your bank".

Operator steps:
1. Check the monitoring console for "Card Reader Fault".
2. Ask branch staff to test with a known-good test card and look for visible blockages in the card slot.
3. Do not insert any tool or object into the slot.
4. If the test card fails, place the terminal Out of Service and refer it to an authorised technician. Priority is Medium for a single terminal.

## Card Retained by Terminal

Error C-515 "Card captured" means the terminal kept a customer card, either after a timeout or a suspected fraud flag. The card must only be retrieved by authorised branch staff following the card capture procedure. Log the event, notify the card services team, and raise a Medium priority ticket. Never give a captured card to a customer without identity verification.

## Card Skimming Device Suspected

If a loose, misaligned or unfamiliar device is found on the card slot, treat it as a Critical security incident. Do not touch or remove the device. Place the terminal Out of Service, notify the security team immediately, and preserve the area for investigation.

## Contactless Reader Not Working

Error C-540 "Contactless reader offline" affects tap payments only. Chip and PIN may continue to work. Check whether the reader cable connection has been loosened or whether the reader firmware needs updating. Raise a Low priority ticket unless contactless is the main payment method at the site, in which case use Medium.
