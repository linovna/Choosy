"""Takes from Deezer the album of the week and the song of the day, and the next ones: for a new version, whose first
visitor would otherwise find them missing.

    python -m scripts.prepare_featured
"""

from app.db.session import SessionLocal
from app.services.deezer_service import DeezerService
from app.services.featured_service import FeaturedService

if __name__ == "__main__":
    with SessionLocal() as db:
        print("Featured music ready:", FeaturedService().prepare(db, deezer=DeezerService()))
