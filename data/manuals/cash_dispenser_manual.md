# Cash Dispenser Support Manual (Fictional - SmartServe Demo)

> This document is fictional training content created for a portfolio project. It does not describe any real product.

## Cash Dispensing Error E-201

Error E-201 appears when the cash dispenser module fails to present the requested banknotes to the customer. The terminal screen shows "Unable to dispense cash at this time". The transaction is automatically reversed if the notes are not taken within 30 seconds.

Recommended steps for the support operator:
1. Confirm the terminal status in the monitoring console. If the status is "Dispenser Fault", do not restart the terminal remotely during an active customer session.
2. Check the transaction log for a matching reversal entry. If no reversal exists, raise a High priority ticket for reconciliation.
3. Ask the on-site branch staff to check the dispenser exit slot for obstructions. Staff must not open the safe or cash cassette area.
4. Refer the terminal to an authorised field technician for inspection of the dispenser module.

## Note Jam in Dispenser Path

A note jam occurs when banknotes get stuck in the transport path. Typical signs are a grinding noise, a partial dispense, or error E-214 "Transport path blocked".

Only an authorised technician may open the dispenser path. The operator should place the terminal Out of Service, record the number of notes dispensed versus requested, and raise a High priority ticket. Damaged or folded notes are a common cause; ask the branch to confirm cassette loading procedures were followed.

## Cassette Low or Empty Warning

Warning W-110 "Cassette low" is raised when a cassette holds fewer than 100 notes. Error E-230 "Cassette empty" is raised when a denomination is exhausted. The terminal may still dispense other denominations.

Operator steps: check the cash forecast for the terminal, schedule a replenishment visit through the cash-in-transit team, and set the ticket priority to Medium for W-110 or High for E-230. Cassette replenishment must be performed by authorised cash-handling staff only.

## Dispense Count Mismatch

If a customer reports receiving fewer notes than the receipt shows, treat this as a Critical priority incident. Do not attempt to resolve it at the terminal. Preserve the transaction log and journal data, place the terminal Out of Service, and escalate to the reconciliation team and a field technician for a cash count audit.
