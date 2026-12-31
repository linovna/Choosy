"""How many times the same thing may be done: more than anyone does by hand, less than a machine needs to do harm."""

from collections.abc import Mapping
from dataclasses import dataclass, field

MINUTE, HOUR, DAY = 60, 60 * 60, 24 * 60 * 60

# How many times, by length of the window in seconds.
Windows = Mapping[int, int]


@dataclass(frozen=True)
class Limit:
    action: str
    person: Windows = field(default_factory=dict)
    # Of a guest, when it is not that of an account: a machine makes as many guests as it likes.
    guest: Windows | None = None
    # Of all those behind one address together. Generous: a whole class, or a campus, can share one.
    address: Windows = field(default_factory=dict)


# --- coming in ---

# Each of them costs a password hash.
SIGN_IN = Limit("sign-in", address={MINUTE: 20, DAY: 500})
# Guests included. A class that opens a link at the same moment fits in.
NEW_ACCOUNT = Limit("new-account", address={MINUTE: 40, DAY: 400})
# Tells who has an account: limited against lists of addresses. Above new accounts, since people correct their typos.
EMAIL_CHECK = Limit("email-check", address={MINUTE: 60, DAY: 600})
# What tells whether a password is right.
PASSWORD = Limit("password", person={MINUTE: 20, DAY: 100})

# --- what asks Deezer, which limits the whole server ---

# Enough for all that one choice can hold (`MAX_PICKS` in `deezer-profile.tsx`), with a few retries.
IMPORT = Limit("import", person={MINUTE: 30, DAY: 200}, guest={MINUTE: 30, DAY: 60}, address={DAY: 1500})
# An album that is not here yet, to see its songs: they are saved until the cleanup. A playlist counts too.
OPENED_ALBUM = Limit("open-album", person={MINUTE: 30, DAY: 300}, guest={MINUTE: 20, DAY: 100}, address={DAY: 2000})
# In the playlists imported: each song is one more row, and the database is small.
IMPORTED_SONGS = Limit("imported-songs", person={DAY: 30_000}, guest={DAY: 10_000}, address={DAY: 200_000})
# Requests to Deezer for the imports of everyone together. Once spent, the searches and the previews go on.
IMPORT_REQUESTS_AN_HOUR = 6000
DEEZER_LINK = Limit("link", person={MINUTE: 20, DAY: 200})
# Three requests to Deezer, or more, each time.
DEEZER_PROFILE = Limit("deezer-profile", person={MINUTE: 10, DAY: 60})
DEEZER_SEARCH = Limit("search", person={MINUTE: 20}, address={MINUTE: 200})
# Asked when the home page opens.
ARTIST = Limit("artist", person={MINUTE: 10})
PREVIEW = Limit("preview", person={MINUTE: 120})

# --- towards the others ---

# Enough for a whole class in an evening, not for writing to everyone. See also `friend_service.MOST_WAITING`.
FRIEND_REQUEST = Limit("friend", person={HOUR: 30, DAY: 60})
# Each one may ring on the phone of a friend.
ASK = Limit("ask", person={HOUR: 60, DAY: 100})
REPORT = Limit("report", person={MINUTE: 10, DAY: 50})
FEEDBACK = Limit("feedback", person={HOUR: 10, DAY: 20}, address={DAY: 100})
NEW_GROUP = Limit("group", person={HOUR: 20, DAY: 40})
# Both copy a music, with all its songs.
JOIN_GROUP = Limit("join-group", person={HOUR: 30, DAY: 60})
OPEN_INVITE = Limit("open-invite", person={HOUR: 30, DAY: 60})
# They read the names of everyone. To call once the typing stops, not at each letter.
FIND_PEOPLE = Limit("find-people", person={MINUTE: 100})
FIND_GROUPS = Limit("find-groups", person={MINUTE: 100})

# --- the rest ---

COVER = Limit("cover", person={MINUTE: 20, DAY: 100})
# An image drawn for messaging apps, which keep it.
INVITE_CARD = Limit("invite-card", address={MINUTE: 120})
# Asked when the home page opens: it compares many rankings the first time of the day.
HOME = Limit("home", person={MINUTE: 30})
# Asked again after duels.
HOME_DAILY = Limit("home-daily", person={MINUTE: 60})
WEEKS = Limit("weeks", address={MINUTE: 200})
PUT_AWAY = Limit("put-away", person={MINUTE: 60})
# More is a machine, which would spoil the figure.
OPENED_DEEZER = Limit("deezer", person={HOUR: 60})
# Duels are nearly half of the database. Those answered are already counted by day (`activity`), the others here.
MOST_DUELS_A_DAY = 5000
SKIPPED_DUEL = Limit("skip", person={DAY: 1000})
