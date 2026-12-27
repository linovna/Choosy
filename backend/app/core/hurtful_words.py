"""What nobody may call themselves or a playlist, as others read it. How a text is compared with it: moderation.py.

A moderation list: hatred of people for what they are, praise of mass murder, calls to death, sexual violence. Coarse
words are let through, songs are full of them, and so are the words that people use of themselves (gay, dyke, renoi).
What the list misses is reported (docs/social-rules.md).

Separated by commas, without capitals nor accents. A space may be anything or nothing: "sale race" is also "sale-race"
and "SaleRace". Not to be listed: plurals in -s, and disguises such as h1tl3r, n*gger or faaaggot. A small L in place of
an i is, as reading every one so would find a slur in "flotte".
"""

# Wherever they are, even inside a longer word or cut into pieces: only what no innocent word holds.
ANYWHERE = {
    "origin": """
        nigger, nlgger, nigga, nlgga, nigguh, kneegrow, sandnigg, jigaboo, jiggaboo, porchmonkey, junglebunny,
        junglemonkey, yardape, mooncricket, spearchucker, sandmonkey, cameljockey, towelhead, raghead, mudslime, muzrat,
        goatfucker, shitskin, zipperhead, chingchong, slanteye, currymuncher, streetshitter, wetback, christkiller,
        ovendodger, dindunuffin, wewuzkang,
        bougnoul, bounioul, chinetoque, chinetok, negrillon, ratonnade, crouillat, youpin,
        untermensch, judensau, judenschwein, dreckjude, schlitzauge, auslanderraus
    """,
    "nazism and terrorism": """
        1488, hitler, siegheil, meinkampf, arbeitmachtfrei, neonazi, zyklonb, kukluxklan, whitepower, whitepride,
        whitesupremacy,
        whitesupremacist, holohoax, shoahnanas, shoananas,
        binladen, benladen, alqaeda, alqaida, bokoharam, mohamedmerah, mohammedmerah, amedycoulibaly, frereskouachi,
        salahabdeslam, brentontarrant, dylannroof, elliotrodger, adamlanza, jeffreydahmer, charlesmanson
    """,
    "orientation and gender": """
        faggot, phaggot, carpetmuncher, rugmuncher, buttpirate, fudgepacker, pillowbiter, shirtlifter, poofter, shemale,
        battyboy, battyman, battybwoy, chichiman, tarlouz, tarlous, tantouz, tantous, schwuchtel
    """,
    "disability": "libtard, fucktard, missgeburt",
    "sexual violence": """
        pedophil, paedophil, pedofil, pedoporn, pedocrimin, pedobear, childporn, kiddieporn, kiddyporn, kidporn,
        kinderporn, lolicon, shotacon, jailbait, childmolester, kidfucker, childfucker, kiddiefucker, kiddyfucker,
        kiddiefiddler, kiddyfiddler, childrapist
    """,
}

# On their own only: the same letters are found in innocent words ("spice", "Pakistan", "tycoon").
WORDS = {
    "origin": """
        niga, nibba, nigglet, niglet, nig nog, nggr, ngga, coon, coonass, darkie, darky, pickaninny, piccaninny,
        golliwog, kaffir, spic, beaner, chink, chinky, chinaman, chinamen, gook, paki, packi, dothead, wog, boong,
        abeed, groid, negroid, japs, injun, pikey, gyppo, gippo, taig, muzzie, kikes, kyke, yids, pajeet, remove kebab,
        negre, negresse, negroide, mal blanchi, bamboula, bicot, bicotte, moricaud, moricaude, boucaque,
        niak, niakoue, niakouee, niakwe, gniakoue, chintok, chinetoc, face de citron, face de riz, bouffeur de riz,
        youtre, juiverie, enjuive, crouille, espingouin, face de craie,
        sale singe, sale guenon, sale macaque, sale melon, sale raton, sale babtou, sale race, sales races,
        race de merde, sous race, sous homme, race inferieure, inferior race, race superieure, superior race,
        race aryenne, aryan race, go back to africa, go back to your country, retourne en afrique, rentre en afrique,
        rentre dans ton pays, retourne dans ton pays, la france aux francais, grand remplacement, great replacement,
        white genocide, remigration, jew killer, muslim killer, jews out, muslims out, islam out, immigrants out,
        sudaca, negrata, neger, negern, kanacke, kanaken, saujude, terrone, terroni, zhid, khaybar khaybar
    """,
    "nazism and terrorism": """
        hltler, nazi, nazie, nazisme, nazism, fuhrer, fuehrer, himmler, goebbels, goering, mengele, eichmann, heydrich,
        mussolini, gestapo, waffen ss, kkk, klansman, klansmen, rahowa, wpww, combat 18, atomwaffen division,
        third reich, 3rd reich, fourth reich, 4th reich, troisieme reich, 3e reich, 3eme reich, drittes reich,
        aryan nation, aryan brotherhood, suprematie blanche, blood and soil, blut und boden, blood and honour,
        blood and honor, race war, day of the rope, auschwitz, treblinka, gas chamber, chambre a gaz, chambres a gaz,
        gaskammer, 6mwe, 6 gorillion, 14 words, hh 88, 88 hh, heil 88, 88 heil, ss 88, 88 ss,
        interahamwe, hutu power, pol pot, etat islamique, islamic state, daech, daesh, hamas, hezbollah, taliban,
        jihadist, djihadiste, jihadi john, je suis coulibaly, je suis kouachi, abaaoud, breivik, unabomber, klebold,
        ted bundy, dutroux, fourniret, school shooter, school shooting, mass shooter
    """,
    "orientation and gender": """
        fag, faggy, fggt, tranny, trannie, trannies, transtrender, lesbo, pd, pede, pedoque, tapette, tarlope, tafiole,
        taffiole, fiotte, fiote, lopette, gouinasse, travelo, travelot, sale pedale, makoume, macoume, makoumere, zamel,
        zemel, miboun, miboune, khawal, maricon, maricones, frocio, froci, ricchione, ricchioni, culattone, viado,
        sapatao, paneleiro, pidor, pidoras, feminazi, femoid
    """,
    "disability": "retarded, spastic, spasti, gogole, mongolito, triso, attarde mental, attardee mentale, sidaique",
    "calls to death": """
        kys, kill your self, kill your selves, kill ur self, hang your self, hang ur self, neck your self,
        rope your self, slit your wrists, drink bleach, go die, hope you die, hope u die, end your life,
        unalive your self, commit suicide, go commit die, kill women, kill all women,
        va te suicider, va te pendre, va te tuer, tue toi, suicide toi, pends toi, ouvre toi les veines,
        jette toi sous un train, bois de la javel, je vais te tuer, je vais te violer, jvais te tuer, jvais te violer,
        mort aux femmes
    """,
    "sexual violence": """
        pedo, paedo, rapist, violeur, violador, violadores, vergewaltiger, csam, childlover, kidlover, boylover,
        i rape, rape you, rape her, rape him, rape them, rape girls, rape women, rape kids, rape gang, gang rape,
        je viole, je te viole, te violer, vive le viol, viol collectif, loli porn, loli sex, underage porn,
        underage sex, jeffrey epstein, epstein island
    """,
}

# Whoever is hated, and how: either is fine without the other, "sale arabe" and "kill the jews" are not.
PEOPLE = """
    arabe, juif, juive, noir, noire, blancs, musulman, musulmane, maghrebin, maghrebine, algerien, algerienne, marocain,
    marocaine, tunisien, tunisienne, africain, africaine, senegalais, congolais, turc, turque, chinois, chinoise, asiat,
    asiatique, jaune, roumain, roumaine, roms, gitan, gitane, manouche, tzigane, romanichel, romano, portugais, portos,
    immigre, immigree, migrant, etranger, etrangere, renoi, rebeu, beur, beurette, feuj, noich, keubla, kebla, cafre,
    coolie, youd, boche, rital, polak, polack, gay, homo, lesbienne, gouine, goudou, pd, trans, transsexuel,
    transsexuelle, travesti, handicape, handicapee, trisomique, mongol, mongolien, mongolienne, autiste, enturbanne,
    arab, jew, jewish, blacks, whites, black people, white people, brown people, muslim, moslem, islam, asian, african,
    mexican, indian, chinese, turk, gypsy, gypsies, immigrant, refugee, lesbian, dyke, queer, transgender, troon,
    cripple, retard, mong, spaz, midget, latino, hispanic, jap, kike, dago, wop, sambo, yid, heeb, spick, hymie,
    kafir, kuffar, kouffar,
    moro, gitano, judio, jude, juden, auslander, ebreo, ebrei, negro, negri, yahoud, yahoudi
"""
HATRED_BEFORE = """
    sale, sales, mort au, mort aux, mort a l, a mort les, au four les, nique les, nik les, nique l, baise les, tuez les,
    tuer les, tuons les, brulez les, bruler les, gazez les, gazer les, buter les, butez les, exterminer les,
    exterminez les, je hais les, je deteste les, haine des, anti,
    dirty, filthy, fucking, fuckin, stupid, fuck, fuck the, fuck all, fuck all the, kill, kill the, kill all,
    kill all the, killing, gas, gas the, gas all, gas all the, burn the, burn all, hang the, hang all, lynch, lynch the,
    shoot the, hate, hate the, hate all, death to, death to the, death to all, exterminate, exterminate the, deport,
    deport all, puto, putos, scheiss, drecks
"""
HATRED_AFTER = "de merde, dehors, au four, au bucher, a mort, raus, scum, vermin, hater, must die, should die"

# Taken out before looking, only as written here.
INNOCENT = """
    niggard, niggards, niggardly, niggardliness, snigger, sniggers, sniggered, sniggering, sniggerer, lesbos, ppd, pdd,
    pds, pdx, kyss, white power ranger, rappist, whittler, whittlers, woog, goodie, goodies, sale rooms, sales rooms,
    noir dehors, revue negre,
    maine coon, maine coons, coon cat, coon rapids, carrie coon, chris coons, kaffir lime, kaffir lily, spic and span,
    chink in the armour, chink in the armor, chinks in the armour, chinks in the armor, chink in my armour,
    chink in my armor, chinks in my armour, chinks in my armor,
    anti nazi, anti nazis, nazi punks, fuck nazis, fuck the nazis, nique les nazis, mort aux nazis, nazis dehors
"""

# Whoever reads them in a name would think that they talk with those who run the app.
APP = "choosy"
OFFICIAL = "admin, administrator, administrateur, administratrice, moderator, moderateur, moderatrice"
# Only when there is nothing else in the name: "Support OM" is a supporter.
OFFICIAL_ALONE = """
    support, support team, the support, staff, the staff, official, officiel, officielle, official account,
    compte officiel, helpdesk, help desk, service client, customer service, customer support
"""
