"""Synthetic incident texts used to train the NLP incident classifier.

Texts are generated from templates so the dataset is reproducible. All content is
fictional and simulated - no real bank or terminal data is used.
"""
import random

CATEGORIES = [
    "cash_dispensing",
    "receipt_printing",
    "network_connectivity",
    "card_reader",
    "software_display",
]

# Default priority and suggested manual per category (used by the ticket flow)
CATEGORY_LABELS = {
    "cash_dispensing": "Cash dispensing",
    "receipt_printing": "Receipt printing",
    "network_connectivity": "Network connectivity",
    "card_reader": "Card reader",
    "software_display": "Software / display",
}

PHRASES = {
    "cash_dispensing": [
        "the atm is showing a cash dispensing error",
        "cash withdrawal failed and no notes came out",
        "customer says the machine did not give the money but debited the account",
        "notes are stuck in the dispenser",
        "error E-201 unable to dispense cash",
        "cassette is empty and the terminal cannot give 500 notes",
        "dispenser jam with grinding noise",
        "customer received fewer notes than the receipt shows",
        "cash cassette low warning on the terminal",
        "partial dispense of banknotes during withdrawal",
        "money not delivered to customer after pin entry",
        "transport path blocked error in dispenser",
    ],
    "receipt_printing": [
        "the receipt is not printing",
        "atm reported a receipt printing failure",
        "paper roll is empty and the printer shows paper out",
        "receipts are coming out blank",
        "printed slips are faded and unreadable",
        "paper jam in the receipt printer",
        "error P-310 printer not responding",
        "thermal printer cutter is not cutting the paper",
        "receipt paper low warning",
        "printer cover will not close and no slip is printed",
        "customer cannot get a printed transaction slip",
        "receipt slot is blocked with torn paper",
    ],
    "network_connectivity": [
        "the terminal is offline",
        "atm shows host connection lost",
        "error N-401 terminal cannot reach the server",
        "transactions are timing out",
        "network cable seems disconnected and atm is out of service",
        "terminal keeps going offline and online again",
        "all atms at the branch lost connection",
        "vpn tunnel failed on the terminal",
        "slow response from host and many timeouts",
        "certificate error secure channel failed",
        "router light is red and the machine shows temporarily unavailable",
        "mobile data link on the terminal is weak and drops",
    ],
    "card_reader": [
        "the card reader is not working",
        "card cannot be read when inserted",
        "error C-501 card reader not responding",
        "atm swallowed the customer card",
        "card captured by the terminal",
        "contactless tap payment does not work",
        "something suspicious is attached to the card slot",
        "possible skimming device on the atm",
        "chip card keeps getting rejected",
        "card slot is blocked by an object",
        "card stuck inside the reader",
        "tap to pay reader is offline",
    ],
    "software_display": [
        "the screen is frozen",
        "touchscreen is not responding to touches",
        "error S-601 application not responding",
        "software update failed on the terminal",
        "display is completely blank but the power light is on",
        "atm screen shows the wrong language",
        "touch input registers in the wrong place",
        "terminal stuck on boot after update",
        "application crashed and keeps restarting",
        "cracked screen on the atm",
        "backlight is off and nothing is visible",
        "update package failed to install error S-640",
    ],
}

PREFIXES = [
    "", "", "hi, ", "urgent: ", "please help, ", "support team: ",
    "branch staff reports that ", "operator note: ", "hello, ", "ticket request: ",
]
SUFFIXES = [
    "", "", " what should i do?", " please advise.", " can you help?",
    " how do we fix this?", " customers are waiting.", " this started this morning.",
    " create a ticket.", " need guidance.",
]


def build_dataset(n_per_class: int = 80, seed: int = 42):
    rng = random.Random(seed)
    texts, labels = [], []
    for cat in CATEGORIES:
        for _ in range(n_per_class):
            base = rng.choice(PHRASES[cat])
            text = (rng.choice(PREFIXES) + base + rng.choice(SUFFIXES)).strip()
            texts.append(text)
            labels.append(cat)
    return texts, labels


if __name__ == "__main__":
    t, l = build_dataset()
    print(len(t), "samples")
    print(t[0], "->", l[0])
