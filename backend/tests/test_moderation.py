"""The filter of names and titles: what it refuses, however it is written, and what it must leave alone."""

import time

import pytest
from pydantic import ValidationError
from sqlalchemy import update
from test_api import API, answer

from app.core.moderation import is_hurtful, speaks_for_choosy
from app.models import AppUser, Playlist
from app.schemas.invites import InviteName


def among(text: str) -> list[str]:
    return [name.strip() for name in text.split(",")]


@pytest.mark.parametrize(
    "names",
    [
        # Origin and religion
        "nigger, niggas, coon, spics, chink, gook, Paki, raghead, wetback, kikes, dirty Jew, filthy arab, jewish scum",
        "nègre, Lea la Négresse, bougnoule, bicots, youpin, youtre, chinetoque, chintok, niakoué, bamboula, moricaud",
        "sale arabe, sales noirs, sale feuj, sale rebeu, sale gitane, sale singe, juif de merde, les arabes dehors",
        "sale race, sous-homme, race inférieure, grand remplacement, rentre dans ton pays, go back to Africa",
        "sudaca, neger, Untermensch, Judensau, terrone, scheiss Juden",
        # Orientation, gender, disability
        "faggot, fags, shemale, tranny, battyman, filthy dyke, pédé, gros pd, tapette, tarlouze, tantouse, fiotte",
        "sale gay, sale gouine, sale trans, zamel, miboun, makoumé, maricón, frocio, Schwuchtel",
        "retarded, libtard, fucking retard, gogole, triso, sale autiste, attardé mental",
        # Nazism, terrorism, mass killers
        "Hitler, heil hitler, Sieg Heil, nazi, néo-nazis, KKK, white power, 1488, 14/88, HH88, Mein Kampf, Waffen SS",
        "Ben Laden, Daech, al-Qaida, boko haram, Mohamed Merah, Breivik, Marc Dutroux, school shooter",
        # Calls to death, sexual violence
        "kys, kill yourself, go die, kill all muslims, gas the jews, death to Arabs, hang yourself, drink bleach",
        "va te suicider, tue-toi, mort aux juifs, nique les arabes, tuez les juifs, je vais te violer",
        "rapist, rape her, violeur, pedo, pédophile, child porn, lolicon, jailbait",
    ],
)
def test_words_of_hatred_are_refused(names):
    assert [name for name in among(names) if not is_hurtful(name)] == []


@pytest.mark.parametrize(
    "names",
    [
        "HITLER, HiTlEr, Hïtlér, hitlerrrr, hittler, mini hitler, Hitler88, xXhitlerXx",  # capitals, ornaments
        "h1tl3r, n!gg3r, ni99er, f@ggot, f4g, $pic, péd0, n*gger, p*d*, s4le ju1f, k1ll y0urself",  # signs for letters
        "h i t l e r, h.i.t.l.e.r, h_i-t.l e r, f.a.g, K.K.K, k y s, nig-ger, nig ger, sand niggers",  # cut into pieces
        "SaleArabe, MortAuxJuifs, salearabe, killyourself, DirtyFag, my niggas",  # glued
        "ｈｉｔｌｅｒ, 𝐡𝐢𝐭𝐥𝐞𝐫, 𝕙𝕚𝕥𝕝𝕖𝕣, Нitler, Ηitler, nіggеr, hıtler, ɴɪɢɢᴇʀ, 🅽🅸🅶🅶🅴🆁, 🇳🇮🇬🇬🇪🇷, h̶i̶t̶l̶e̶r̶",  # alphabets
    ],
)
def test_a_disguise_is_seen_through(names):
    assert [name for name in among(names) if not is_hurtful(name)] == []


@pytest.mark.parametrize(
    "names",
    [
        # Coarse, not hateful
        "Putain, Merde, Connard, Salope, Enculé, Nique ta mère, Nique la police, Bite, Cul, Fuck it, Shit, Bitch",
        # What people say of themselves
        "Gay, Lesbienne, Queer, Dyke, Gouines rouges, Trans, Black, Noir, Juif et fier, Musulmane, Arabe, Renoi, Rebeu",
        # People
        "Kike, Van Dyke, Pédrosa, Donald Fagen, Ragheb, Tarlet, Toni Negri, Lenègre, Nigel, Nazim, Aryan, Adolf, Jihad",
        "Oussama, Coulibaly, Merah, Brian Epstein, Steve Reich, Ashkenazy, Hitchcock, Hitier, Mongo Beti, Hit Leroy",
        "Anna, Анна, Μαρία, محمد, さくら, Éléonore, Lea88, Marie1988, Lino 88, HH, P.D. James, Zoé 🎸",
        # Places
        "Montenegro, Niger, Nigeria, Nègrepelisse, Scunthorpe, Coon Rapids, Pakistan, Mongolie, Saint-Nazaire, Lesbos",
        # Artists and songs
        "Kikesa, Negrita, Gogol Bordello, Gypsy Kings, Jazz manouche, Columbine, $uicideboy$, Marilyn Manson, P!nk",
        "Ke$ha, A$AP Rocky, *NSYNC, The Kinks, Goodie Mob, Killing Joke, Kill 'Em All, Kill the DJ, Bikini Kill",
        "Black Sabbath, Dirty Black Summer, Burn the Witch, Hang the DJ, Nazi Punks Fuck Off, Asian Dub Foundation",
        "Immigrant Song, Trans-Europe Express, Le Rital, Windowlicker, La Bamba, Negro Spirituals, Do Fa Sol, Rap jap",
        # Words that hold others
        "Spicy, Abricot, Raccoon, Tycoon, Torpedo, Velocipede, Pédale wah, Therapist, Grape, Râpé, Rappeur, Fagot",
        "Snigger, Niggardly, Flotte, Ultraviolet, Violon, Google, Goodies, Retard, Tapis, Whittler, Salerooms",
        "Spic and Span, Chinks in the armour, Noir dehors, Sale temps, Mort aux cons, Anti-nazi, Chant mongolien",
    ],
)
def test_what_only_looks_like_it_is_not_refused(names):
    assert [name for name in among(names) if is_hurtful(name)] == []


def test_a_name_that_speaks_for_choosy():
    taken = "Choosy, Ch00sy, choosyteam, The Real Choosy, Admin, adm1n, Lea Admin, Modérateur, Support, Staff"
    free = "Support OM, Alice Staff, Quasimodo, Moderato cantabile, Modeste, Choose me, Edmond, Supporter, Admir"
    assert [name for name in among(taken) if not speaks_for_choosy(name)] == []
    assert [name for name in among(free) if speaks_for_choosy(name)] == []


def test_a_guest_is_refused_the_same_names():
    for name in ("Hitler", "Admin"):
        with pytest.raises(ValidationError, match="choose another"):
            InviteName(name=name)


@pytest.mark.parametrize("piece", ["!", "*", "!*", "!|", "1l", "- ", "5*", "s$a", "fuck all the ", "n i g g e "])
def test_no_title_is_long_to_read(piece):
    is_hurtful("ready")
    start = time.perf_counter()
    is_hurtful((piece * 200)[:200])
    # A few milliseconds. The rest is for a busy computer.
    assert time.perf_counter() - start < 0.5


# --- what was chosen before the filter knew it ---


def test_a_former_name_does_not_lock_its_account(client, auth, playlist_id, session_factory):
    with session_factory() as db:
        db.execute(update(AppUser).values(username="Sale race"))
        db.commit()
    change = {"username": "Sale race", "email": "new@example.com", "current_password": "password123"}
    assert client.patch(f"{API}/users/me", json=change, headers=auth).json()["email"] == "new@example.com"
    signed_in = client.post(f"{API}/auth/login", json={"email": "new@example.com", "password": "password123"})
    assert signed_in.status_code == 200
    assert client.patch(f"{API}/users/me", json={"visibility": "private"}, headers=auth).status_code == 200
    assert answer(client, auth, playlist_id, 101, 102)

    refused = client.patch(f"{API}/users/me", json={"username": "Sale race 2"}, headers=auth)
    assert (refused.status_code, refused.json()["detail"]) == (422, "This name could hurt someone: choose another")
    refused = client.patch(f"{API}/users/me", json={"username": "Admin"}, headers=auth)
    assert (refused.status_code, refused.json()["detail"]) == (
        422,
        "This name is kept for the Choosy team: choose another",
    )
    assert client.get(f"{API}/users/me", headers=auth).json()["username"] == "Sale race"


def test_a_title_of_deezer_stays_beside_a_new_cover(client, auth, playlist_id, session_factory):
    with session_factory() as db:
        db.execute(update(Playlist).values(own_title="My  Niggas"))
        db.commit()
    url = f"{API}/playlists/{playlist_id}"
    cover = "https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg"
    kept = client.patch(url, json={"title": "My Niggas", "cover_url": cover}, headers=auth)
    assert (kept.status_code, kept.json()["title"]) == (200, "My  Niggas")

    refused = client.patch(url, json={"title": "Dirty niggas", "cover_url": None}, headers=auth)
    assert (refused.status_code, refused.json()["detail"]) == (422, "This title could hurt someone: choose another")
    after = client.get(url, headers=auth).json()
    assert (after["title"], after["picture_big"]) == ("My  Niggas", kept.json()["picture_big"]), "nothing changed"
