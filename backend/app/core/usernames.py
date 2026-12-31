"""The name of an account until the person chooses one, at the last step of sign-up: "Velvet Encore".

Any first word goes with any second one. None may sound like an opinion about the person, or like an innuendo next to
one of the other list. Never made from the email address, which nobody else may see.
"""

import secrets

FIRST_WORDS = (
    # Colours and lights
    *("Amber", "Copper", "Coral", "Crimson", "Crystal", "Emerald", "Golden", "Indigo", "Neon", "Sapphire", "Scarlet"),
    *("Silver", "Velvet", "Violet", "Bright", "Glowing", "Shining"),
    # Sky and weather
    *("Breezy", "Cosmic", "Lunar", "Midnight", "Misty", "Solar", "Stellar", "Stormy", "Sunny"),
    # Sounds
    *("Acoustic", "Analog", "Electric", "Funky", "Groovy", "Humming", "Jazzy", "Mellow", "Retro", "Soulful", "Stereo"),
    "Vintage",
    # Moods and moves
    *("Bold", "Brave", "Curious", "Dancing", "Daring", "Dreamy", "Drifting", "Endless", "Epic", "Floating", "Flying"),
    *("Free", "Gentle", "Grand", "Happy", "Lucky", "Magic", "Quiet", "Roaming", "Secret", "Spinning", "Swift"),
    *("Wandering", "Wild"),
)

SECOND_WORDS = (
    # In a song
    *("Anthem", "Ballad", "Chorus", "Encore", "Groove", "Harmony", "Interlude", "Melody", "Refrain", "Remix", "Riff"),
    *("Serenade", "Solo"),
    # In a score
    *("Arpeggio", "Cadence", "Crescendo", "Duet", "Nocturne", "Octave", "Overture", "Prelude", "Quartet", "Rhapsody"),
    *("Rhythm", "Sonata", "Symphony", "Tempo", "Treble"),
    # To dance
    *("Bolero", "Rumba", "Samba", "Tango", "Waltz"),
    # In a studio
    *("Cassette", "Echo", "Falsetto", "Gramophone", "Jukebox", "Metronome", "Mixtape", "Reverb", "Synth", "Tremolo"),
    *("Turntable", "Vibrato", "Vinyl"),
    # On a stage
    *("Accordion", "Banjo", "Cello", "Clarinet", "Guitar", "Harp", "Maestro", "Mandolin", "Marimba", "Piano"),
    *("Saxophone", "Tambourine", "Troubadour", "Trumpet", "Ukulele", "Violin"),
)


def is_drawn(username: str) -> bool:
    """Nobody chose it, as far as one can tell: someone may have typed the same two words."""
    first, _, second = username.partition(" ")
    return first in FIRST_WORDS and second in SECOND_WORDS


def draw_username() -> str:
    return f"{secrets.choice(FIRST_WORDS)} {secrets.choice(SECOND_WORDS)}"
