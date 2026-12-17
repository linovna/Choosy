"""Learns the tastes of everyone again, at once: python -m scripts.learn_tastes

The app does it by itself once a day while there are few people. Beyond (`LEARNED_DURING_A_VISIT`), schedule this.
"""

import logging

from app.db.session import SessionLocal
from app.services.taste_space_service import MIN_PEOPLE, TasteSpaceService

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        if not TasteSpaceService().learn(db):
            print(f"Fewer than {MIN_PEOPLE} people show a ranking: nothing to learn from.")
