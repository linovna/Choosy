"""Measures how popular on Deezer the music that Home may show to everyone is, for `featured_service.py`:

    python -m scripts.popular_music

The albums are those of `shared/src/first-albums.ts`. The songs are the best known ones of these albums, and the hits
below, whose album or artist is not always as well known. About five minutes, as fast as Deezer allows. To run again
once in a while, or after a change of either list, then to commit with what it writes.
"""

from __future__ import annotations

import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from app.core.names import plain
from app.services.deezer_service import DeezerService
from app.services.featured_choice import POPULAR_MUSIC

FIRST_ALBUMS = Path(__file__).parents[2] / "shared" / "src" / "first-albums.ts"
LINE = re.compile(
    r'\{ id: (\d+), title: "((?:[^"\\]|\\.)*)", artist: "((?:[^"\\]|\\.)*)", cover: "(\w+)".*styles: \[(.*?)\]'
)
# Of each album, the best known songs.
SONGS_PER_ALBUM = 3
# The others are never chosen.
SONGS_KEPT = 600
# A single has nothing to rank: a hit is looked for in an album.
FEWEST_TRACKS = 4
AT_ONCE = 5
# After the title of a song: it is another one.
OTHER = re.compile(
    r"\b(live|remix|mix|acoustic|karaoke|reprise|instrumental|sped|slowed|cover|demo|rework|en public)\b"
)
# What tells an edition, or who sings with them.
EDITION = re.compile(
    r"\s*[(\[][^()\[\]]*\b"
    r"(remaster\w*|edit|edition|version|mix|remix|feat|with|vs|recording|rerecorded)\b[^()\[\]]*[)\]]",
    re.IGNORECASE,
)

# By style, as "Artist: song; song".
HITS = {
    "electronic": """
M83: Midnight City
Daft Punk: One More Time; Around the World
Justice: D.A.N.C.E.
Modjo: Lady (Hear Me Tonight)
Cassius: I <3 U SO
Mr. Oizo: Flat Beat
Kavinsky: Nightcall
Darude: Sandstorm
Eiffel 65: Blue (Da Ba Dee)
Haddaway: What Is Love
Corona: The Rhythm of the Night
Robert Miles: Children
Faithless: Insomnia
Fatboy Slim: Praise You; Right Here, Right Now
Moby: Porcelain; Natural Blues
Gala: Freed from Desire
Benny Benassi: Satisfaction
Eric Prydz: Call on Me
Bob Sinclar: Love Generation; World, Hold On
David Guetta: Titanium; When Love Takes Over; Memories
Avicii: Wake Me Up; Levels; The Nights; Hey Brother
Swedish House Mafia: Don't You Worry Child
Calvin Harris: Summer; Feel So Close; This Is What You Came For
Zedd: Clarity
Major Lazer: Lean On
Disclosure: Latch
Klingande: Jubel
Robin Schulz: Sugar
Mr. Probz: Waves
Lost Frequencies: Are You With Me; Reality
Kungs: This Girl
Ofenbach: Be Mine
Flume: Never Be Like You
ODESZA: A Moment Apart
Fred again..: Marea (we've lost dancing)
Röyksopp: What Else Is There?
Gigi D'Agostino: L'Amour Toujours; Bla Bla Bla
Vitalic: Poney Part 1
MGMT: Kids; Electric Feel
Empire Of The Sun: Walking On A Dream; We Are The People
Parov Stelar: All Night
Martin Garrix: Animals
DJ Snake: Let Me Love You
The Chainsmokers: Closer
""",
    "pop": """
a-ha: Take on Me
Wham!: Wake Me Up Before You Go-Go
George Michael: Careless Whisper
Cyndi Lauper: Girls Just Want to Have Fun; Time After Time
Rick Astley: Never Gonna Give You Up
ABBA: Dancing Queen; Gimme! Gimme! Gimme! (A Man After Midnight); Mamma Mia
Toto: Africa; Hold the Line
Tears For Fears: Everybody Wants To Rule The World; Shout
Eurythmics: Sweet Dreams (Are Made of This)
Alphaville: Forever Young; Big in Japan
Bonnie Tyler: Total Eclipse of the Heart; Holding Out for a Hero
Kim Wilde: Kids in America
Soft Cell: Tainted Love
Depeche Mode: Enjoy the Silence; Personal Jesus; Just Can't Get Enough
Pet Shop Boys: West End Girls
Simple Minds: Don't You (Forget About Me)
Spice Girls: Wannabe
Britney Spears: ...Baby One More Time; Toxic; Oops!... I Did It Again
Backstreet Boys: I Want It That Way; Everybody (Backstreet's Back)
Natalie Imbruglia: Torn
The Cardigans: Lovefool
Robbie Williams: Feel; Angels; Supreme
Dido: Thank You
Nelly Furtado: Say It Right; I'm Like a Bird
Shakira: Whenever, Wherever; Hips Don't Lie
Vanessa Carlton: A Thousand Miles
James Blunt: You're Beautiful
Daniel Powter: Bad Day
Owl City: Fireflies
Gotye: Somebody That I Used To Know
Carly Rae Jepsen: Call Me Maybe
LMFAO: Party Rock Anthem
Lykke Li: I Follow Rivers
Lana Del Rey: Video Games; Summertime Sadness
Adele: Rolling in the Deep; Someone Like You; Set Fire to the Rain
Katy Perry: Firework; Roar; Teenage Dream
Lady Gaga: Bad Romance; Poker Face; Abracadabra
Rihanna: Umbrella; We Found Love; Diamonds
P!nk: So What; Just Give Me a Reason
Kesha: TiK ToK
Taio Cruz: Dynamite
Maroon 5: This Love; Moves Like Jagger; Sugar
OneRepublic: Counting Stars; Apologize
Sia: Chandelier; Cheap Thrills
Ed Sheeran: Shape of You; Perfect; Thinking out Loud
Ellie Goulding: Love Me Like You Do; Lights
Tones And I: Dance Monkey
Lewis Capaldi: Someone You Loved
Harry Styles: As It Was; Watermelon Sugar
Dua Lipa: Levitating; Don't Start Now; New Rules
Miley Cyrus: Flowers; Wrecking Ball
Billie Eilish: bad guy; BIRDS OF A FEATHER; Ocean Eyes
Taylor Swift: Shake It Off; Blank Space; Cruel Summer; Anti-Hero
Sabrina Carpenter: Espresso
Chappell Roan: Pink Pony Club
Olivia Rodrigo: drivers license; good 4 u
Lola Young: Messy
Benson Boone: Beautiful Things
Teddy Swims: Lose Control
Hozier: Take Me to Church; Too Sweet
Lorde: Royals
Milky Chance: Stolen Dance
Imagine Dragons: Radioactive; Believer; Demons
Glass Animals: Heat Waves
AURORA: Runaway
Mika: Grace Kelly; Relax, Take It Easy
Duffy: Mercy
Kate Bush: Running Up That Hill (A Deal With God); Wuthering Heights
Seal: Kiss from a Rose
Culture Club: Karma Chameleon
Madonna: Like a Prayer; Hung Up; Vogue
Cher: Believe
Céline Dion: My Heart Will Go On
Bee Gees: Stayin' Alive; How Deep Is Your Love
""",
    "rock": """
Queen: Bohemian Rhapsody; Don't Stop Me Now; Another One Bites the Dust
The Police: Every Breath You Take; Roxanne
Dire Straits: Sultans Of Swing; Money For Nothing
Survivor: Eye of the Tiger
Europe: The Final Countdown
Journey: Don't Stop Believin'
Bon Jovi: Livin' On A Prayer; It's My Life
Guns N' Roses: Sweet Child O' Mine
AC/DC: Highway to Hell; Thunderstruck; Back In Black
Eagles: Hotel California
Lynyrd Skynyrd: Sweet Home Alabama
Creedence Clearwater Revival: Have You Ever Seen The Rain; Fortunate Son
Fleetwood Mac: Dreams; Everywhere
Blondie: Heart Of Glass; Call Me
Scorpions: Wind Of Change; Still Loving You
Aerosmith: I Don't Want to Miss a Thing; Dream On
U2: With Or Without You; Beautiful Day
The Cure: Boys Don't Cry; Friday I'm In Love; Just Like Heaven
Joy Division: Love Will Tear Us Apart
New Order: Blue Monday
The Clash: Should I Stay or Should I Go
Iggy Pop: The Passenger
Lou Reed: Perfect Day
David Bowie: Heroes; Let's Dance; Space Oddity
Supertramp: The Logical Song; Goodbye Stranger
Phil Collins: In the Air Tonight; Another Day in Paradise
The Rolling Stones: Paint It, Black; Start Me Up
Nirvana: Smells Like Teen Spirit; Come As You Are
Radiohead: Creep; Karma Police; No Surprises
The Cranberries: Zombie; Linger
Oasis: Wonderwall; Don't Look Back in Anger
Blur: Song 2
The Verve: Bitter Sweet Symphony
Placebo: Every You Every Me; Running Up That Hill
4 Non Blondes: What's Up?
R.E.M.: Losing My Religion
Red Hot Chili Peppers: Californication; Under the Bridge; Can't Stop
Green Day: Boulevard of Broken Dreams; Basket Case
The Offspring: Pretty Fly (For a White Guy); The Kids Aren't Alright
Blink-182: All the Small Things
Sum 41: Still Waiting; In Too Deep
Evanescence: Bring Me To Life
Linkin Park: In the End; Numb
System of a Down: Chop Suey!; Toxicity
The White Stripes: Seven Nation Army
The Killers: Mr. Brightside; Somebody Told Me
Franz Ferdinand: Take Me Out
The Strokes: Last Nite; Reptilia
Arctic Monkeys: Do I Wanna Know?; I Bet You Look Good On The Dancefloor
Coldplay: Viva La Vida; Yellow; The Scientist
Keane: Somewhere Only We Know
Snow Patrol: Chasing Cars
Kings of Leon: Sex on Fire; Use Somebody
Muse: Supermassive Black Hole; Uprising; Time Is Running Out
The Fray: How to Save a Life
Hoobastank: The Reason
Nickelback: How You Remind Me
Florence + The Machine: Dog Days Are Over
Foster The People: Pumped Up Kicks
Of Monsters and Men: Little Talks
The Lumineers: Ho Hey
Mumford & Sons: Little Lion Man; I Will Wait
Tame Impala: The Less I Know The Better; Let It Happen
The Neighbourhood: Sweater Weather
Måneskin: Beggin'
Djo: End of Beginning
Edward Sharpe & The Magnetic Zeros: Home
The Dø: On My Shoulders
Simon & Garfunkel: The Sound of Silence; Mrs. Robinson
The Beatles: Here Comes The Sun; Hey Jude; Let It Be
John Lennon: Imagine
Elton John: Tiny Dancer; I'm Still Standing; Rocket Man
Billy Joel: Piano Man; Uptown Girl
""",
    "soul": """
Earth, Wind & Fire: September; Boogie Wonderland
Gloria Gaynor: I Will Survive
Chic: Le Freak; Good Times
Kool & The Gang: Get Down On It; Celebration
Stevie Wonder: Superstition; Isn't She Lovely
Marvin Gaye: Sexual Healing
Aretha Franklin: Respect
Otis Redding: (Sittin' On) The Dock of the Bay
Ben E. King: Stand by Me
Bill Withers: Ain't No Sunshine; Lovely Day
Nina Simone: Feeling Good
Al Green: Let's Stay Together
The Temptations: My Girl
Michael Jackson: Billie Jean; Beat It; Don't Stop 'Til You Get Enough
Prince: Purple Rain; Kiss
Whitney Houston: I Wanna Dance with Somebody (Who Loves Me); I Will Always Love You
Tina Turner: What's Love Got to Do with It
Donna Summer: Hot Stuff; I Feel Love
Boney M.: Rasputin; Daddy Cool
Ms. Lauryn Hill: Doo Wop (That Thing)
TLC: No Scrubs
Destiny's Child: Say My Name; Survivor
Beyoncé: Crazy In Love; Halo
Alicia Keys: If I Ain't Got You; No One
Usher: Yeah!
Amy Winehouse: Back To Black; Rehab
Gnarls Barkley: Crazy
Aloe Blacc: I Need A Dollar
John Legend: All of Me
Bruno Mars: Just the Way You Are; Locked out of Heaven; Grenade
Pharrell Williams: Happy
The Weeknd: Blinding Lights; Starboy; Can't Feel My Face
SZA: Kill Bill; Good Days
Frank Ocean: Lost; Pink + White
Childish Gambino: Redbone
Raye: Escapism.
Tom Odell: Another Love
""",
    "rap": """
Coolio: Gangsta's Paradise
Eminem: Lose Yourself; Without Me; The Real Slim Shady
Dr. Dre: Still D.R.E.; The Next Episode
2Pac: California Love; Changes
The Notorious B.I.G.: Juicy; Hypnotize
Snoop Dogg: Drop It Like It's Hot
50 Cent: In Da Club; Candy Shop
OutKast: Hey Ya!; Ms. Jackson
Cypress Hill: Insane in the Brain
House of Pain: Jump Around
Beastie Boys: Sabotage; Intergalactic
Fugees: Ready or Not; Killing Me Softly With His Song
Black Eyed Peas: Where Is The Love?; I Gotta Feeling; Pump It
Gorillaz: Feel Good Inc.; Clint Eastwood; On Melancholy Hill
Jay-Z: Empire State Of Mind
Missy Elliott: Get Ur Freak On; Work It
Macklemore: Can't Hold Us
Kendrick Lamar: HUMBLE.
Drake: Hotline Bling; Passionfruit
Post Malone: Circles; rockstar
Travis Scott: SICKO MODE; goosebumps
Doja Cat: Say So; Paint The Town Red
Lil Nas X: Old Town Road; MONTERO (Call Me By Your Name)
Mac Miller: Self Care
Juice WRLD: Lucid Dreams
""",
    "french": """
Téléphone: Un autre monde; Ça (C'est vraiment toi)
Indochine: L'aventurier; J'ai demandé à la lune; Trois nuits par semaine
Jean-Jacques Goldman: Envole-moi; Quand la musique est bonne
Daniel Balavoine: L'Aziza; Le chanteur
France Gall: Il jouait du piano debout; Ella, elle l'a; Résiste
Michel Berger: La groupie du pianiste
Mylène Farmer: Désenchantée; Libertine
Les Rita Mitsouko: Marcia Baïla; Andy
Desireless: Voyage Voyage
Partenaire Particulier: Partenaire particulier
Images: Les démons de minuit
Niagara: Pendant que les champs brûlent; L'amour à la plage
Étienne Daho: Week-end à Rome; Le premier jour (du reste de ta vie)
Alain Souchon: Foule sentimentale; J'ai dix ans
Francis Cabrel: Je l'aime à mourir; Petite Marie; La corrida
Renaud: Mistral gagnant
Johnny Hallyday: Allumer le feu; Que je t'aime
Claude François: Alexandrie Alexandra; Magnolias for Ever
Joe Dassin: L'été indien; Les Champs-Elysées
Michel Sardou: Les lacs du Connemara
Charles Aznavour: Emmenez-moi; La bohème
Édith Piaf: Non, je ne regrette rien; La vie en rose
Jacques Brel: Ne me quitte pas
Serge Gainsbourg: Bonnie and Clyde; La javanaise
Jacques Dutronc: Et moi, et moi, et moi; Il est cinq heures, Paris s'éveille
Françoise Hardy: Tous les garçons et les filles
Nino Ferrer: Le Sud
Véronique Sanson: Rien que de l'eau
Zazie: J'envoie valser; Je suis un homme
Louise Attaque: J't'emmène au vent; Ton invitation
Matmatah: Lambé an dro
Manu Chao: Me Gustas Tu; Bongo Bong
Superbus: Butterfly
Kyo: Dernière danse
Calogero: En apesanteur
Diam's: La boulette (Génération nan nan); DJ
IAM: Je danse le mia; Petit frère
Suprême NTM: Laisse pas traîner ton fils; Ma Benz
MC Solaar: Bouge de là; Caroline; Solaar pleure
Stromae: Alors on danse; Papaoutai; Formidable; L'enfer
Orelsan: Basique; La Quête; L'odeur de l'essence
Bigflo & Oli: Dommage
Soprano: À nos héros du quotidien; En feu
GIMS: Est-ce que tu m'aimes ?; Bella
Sexion D'Assaut: Désolé; Balader
Black M: Sur ma route
Aya Nakamura: Djadja; Pookie
Angèle: Balance ton quoi; Tout oublier; Bruxelles je t'aime
Christine and the Queens: Tilted; Saint Claude
Clara Luciani: La grenade; Le reste
Juliette Armanet: Le dernier jour du disco
Vianney: Pas là; Je m'en vais
Louane: Avenir; Si t'étais là
Indila: Dernière danse; Tourner dans le vide
Zaz: Je veux
Vanessa Paradis: Joe le taxi; Be My Baby
Phoenix: Lisztomania; If I Ever Feel Better
Air: Sexy Boy; La femme d'argent
L'Impératrice: Agitations tropicales
Therapie TAXI: Hit Sale
Videoclub: Amour plastique
Ben Mazué: Quand je marche
PNL: Au DD; À l'ammoniaque
Jul: Tchikita
Ninho: Goutte d'eau
SCH: Mannschaft
Nekfeu: On verra; Ma dope
Damso: Θ. Macarena
Lomepal: Trop beau; 1000°C
Vald: Désaccordé
Pierre de Maere: Un jour je marierai un ange
Zaho de Sagazan: La symphonie des éclairs
Santa: Popcorn salé
""",
    "latin": """
Luis Fonsi: Despacito
Santana: Smooth; Maria Maria
Daddy Yankee: Gasolina
Bad Bunny: Tití Me Preguntó; DtMF; Me Porto Bonito
KAROL G: PROVENZA; Si Antes Te Hubiera Conocido
ROSALÍA: DESPECHÁ; MALAMENTE
Ricky Martin: Livin' la Vida Loca
Kaoma: Lambada
Gipsy Kings: Bamboléo; Volare
Juanes: La Camisa Negra
Romeo Santos: Propuesta Indecente
Aventura: Obsesión
Los del Río: Macarena
Buena Vista Social Club: Chan Chan
""",
    "caribbean": """
Bob Marley & The Wailers: Could You Be Loved; Is This Love; Three Little Birds
Inner Circle: Sweat (A La La La La Long); Bad Boys
Shaggy: It Wasn't Me; Boombastic
Sean Paul: Get Busy; Temperature
UB40: Red Red Wine
Eddy Grant: Electric Avenue
Kassav': Zouk la sé sèl médikaman nou ni
Big Mountain: Baby, I Love Your Way
Jimmy Cliff: Reggae Night
""",
    "african": """
Magic System: 1er Gaou
Khaled: Didi; Aïcha
Rachid Taha: Ya Rayah
Amadou & Mariam: Beaux dimanches
Tyla: Water
Rema: Calm Down
Burna Boy: Last Last
Wizkid: Essence
CKay: love nwantiti (ah ah ah)
Youssou N'Dour: 7 Seconds
Cesária Évora: Sodade
""",
    "kpop": """
BTS: Dynamite; Boy With Luv
BLACKPINK: DDU-DU DDU-DU; How You Like That
ROSÉ: APT.
NewJeans: Super Shy
FIFTY FIFTY: Cupid
""",
}


def first_albums() -> list[tuple[int, str, str, str, str]]:
    """The id, the title, the artist, the cover and the first style."""
    found = []
    for album_id, title, artist, cover, styles in LINE.findall(FIRST_ALBUMS.read_text(encoding="utf-8")):
        style = json.loads(f"[{styles}]")
        found.append((int(album_id), json.loads(f'"{title}"'), json.loads(f'"{artist}"'), cover, (style or [""])[0]))
    return found


def cover_of(item: dict[str, Any]) -> str:
    return re.search(r"/cover/(\w+)/", item.get("cover_medium") or "")[1]


def words(text: str) -> str:
    return " ".join(re.sub(r"[^\w]+", " ", plain(text)).split())


def is_version(found: str, title: str) -> bool:
    """The song itself, whatever its edition: neither on stage nor remade."""
    start, rest = words(title), words(found)
    return rest.startswith(start) and not OTHER.search(rest[len(start) :])


class Measured:
    def __init__(self) -> None:
        self.deezer = DeezerService()
        self.fans: dict[int, int] = {}
        self.albums: dict[int, dict[str, Any]] = {}

    def ask(self, question: Any, *args: Any, **kwargs: Any) -> Any:
        for wait in (0, 15, 60):
            time.sleep(wait)
            try:
                return question(*args, **kwargs)
            except HTTPException as error:
                if error.status_code == 404:
                    return None
        raise RuntimeError("Deezer does not answer")

    def album(self, album_id: int) -> dict[str, Any] | None:
        if album_id not in self.albums:
            self.albums[album_id] = self.ask(self.deezer.get_album, album_id)
        return self.albums[album_id]

    def artist_fans(self, artist_id: int) -> int:
        if artist_id not in self.fans:
            self.fans[artist_id] = int((self.ask(self.deezer.get_artist, artist_id) or {}).get("nb_fan") or 0)
        return self.fans[artist_id]

    def hit(self, artist: str, title: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
        """The best known version that is in an album of this artist, as popular as the best known of all."""
        found = self.ask(self.deezer.search_tracks, f"{artist} {title}", limit=25) or []
        found = [t for t in found if words(t["artist"]["name"]) == words(artist) and is_version(t["title"], title)]
        found.sort(key=lambda t: -t["rank"])
        for track in found[:8]:
            album = self.album(track["album"]["id"])
            if album and album["nb_tracks"] >= FEWEST_TRACKS and album["artist"]["id"] == track["artist"]["id"]:
                return {**track, "rank": found[0]["rank"]}, album
        return None


def main() -> None:
    measured = Measured()
    albums: list[dict[str, Any]] = []
    # By artist and title: two albums may have the same one.
    songs: dict[tuple[str, str], dict[str, Any]] = {}

    def add_song(
        track: dict[str, Any], album_id: int, album: str, artist: str, cover: str, style: str, hit: bool
    ) -> None:
        title = EDITION.sub("", track["title"])
        songs.setdefault(
            (words(artist), words(title)),
            {
                "id": track["id"],
                "title": title,
                "artist": artist,
                "album_id": album_id,
                "album": album,
                "cover": cover,
                "style": style,
                "rank": track["rank"],
                "is_hit": hit,
            },
        )

    hits = [
        (style, artist, title)
        for style, lines in HITS.items()
        for artist, titles in (line.split(": ", 1) for line in lines.strip().splitlines())
        for title in titles.split("; ")
    ]
    known = first_albums()
    with ThreadPoolExecutor(AT_ONCE) as at_once:
        found_hits = list(at_once.map(lambda hit: measured.hit(hit[1], hit[2]), hits))
        found_albums = list(at_once.map(lambda album: measured.album(album[0]), known))
        list(at_once.map(measured.artist_fans, {a["artist"]["id"] for a in found_albums if a}))
    for (style, artist, title), found in zip(hits, found_hits, strict=True):
        if not found:
            print("not found:", artist, "-", title)
            continue
        track, album = found
        add_song(track, album["id"], album["title"], artist, cover_of(album), style, hit=True)
    for (album_id, title, artist, cover, style), album in zip(known, found_albums, strict=True):
        if not album:
            print("gone:", artist, "-", title)
            continue
        albums.append(
            {
                "id": album_id,
                "title": title,
                "artist": artist,
                "cover": cover,
                "style": style,
                "fans": album["fans"],
                "artist_fans": measured.artist_fans(album["artist"]["id"]),
                "nb_tracks": album["nb_tracks"],
            }
        )
        for track in sorted(album["tracks"]["data"], key=lambda t: -t["rank"])[:SONGS_PER_ALBUM]:
            add_song(track, album_id, title, artist, cover, style, hit=False)
    lines = [
        f'"{name}": [\n' + ",\n".join(json.dumps(row, ensure_ascii=False) for row in rows) + "\n]"
        for name, rows in (
            ("albums", albums),
            ("songs", sorted(songs.values(), key=lambda song: -song["rank"])[:SONGS_KEPT]),
        )
    ]
    POPULAR_MUSIC.write_text("{" + ",\n".join(lines) + "}\n", encoding="utf-8")
    print(len(albums), "albums,", len(songs), "songs")


if __name__ == "__main__":
    main()
