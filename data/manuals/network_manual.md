# Terminal Network and Connectivity Manual (Fictional - SmartServe Demo)

> This document is fictional training content created for a portfolio project. It does not describe any real product.

## Terminal Offline Error N-401

Error N-401 "Host connection lost" means the terminal cannot reach the transaction host. The terminal switches to "Out of Service" and shows a "Temporarily unavailable" message to customers.

Operator steps:
1. Check whether other terminals at the same branch are also offline. If several are offline, suspect a branch network or router problem and raise a High priority ticket for the network team.
2. If only one terminal is offline, ask branch staff to check that the network cable is firmly connected and the modem or router shows a green status light.
3. Do not reset network equipment unless instructed by the network team.
4. If the terminal stays offline for more than 15 minutes, escalate to the network support engineer.

## Slow Transactions and Timeouts

Error N-415 "Host response timeout" is raised when the host takes too long to answer. Causes include network congestion, a degraded mobile data link, or host maintenance. Check the status page for planned maintenance. Repeated timeouts on a single terminal suggest a faulty network adapter and should be raised as a Medium priority ticket.

## Intermittent Connectivity

Terminals that go offline and online repeatedly are classified as "flapping". Record the time of each disconnect from the logs. Common causes are loose cables, a failing switch port, or weak cellular signal on mobile terminals. Raise a Medium priority ticket with the connection log attached so the network team can analyse the pattern.

## VPN and Certificate Errors

Error N-430 "Secure channel failed" indicates a certificate or VPN tunnel failure. This is a security-related fault. Do not attempt to bypass it. Raise a High priority ticket for the security operations team, who will renew or reissue the certificate.
