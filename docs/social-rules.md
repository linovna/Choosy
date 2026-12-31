# Social rules

Who may do and see what. "Playlist" also means album.

Choosy is a public social network, made to show one's taste and to compare it. Everything is open by default; only a closed account and a hidden ranking are
special. A rule that hides anything else needs a reason of its own.

## Friends

- People are found by a name close to what is typed, accents, capitals and one mistake aside. They show their name and picture;
  nobody ever sees someone else's email address.
- Several people may have the same name: their pictures and their profiles tell them apart. The address of a profile stays the same when its owner
  changes name ([ADR-014](adr/014-free-names.md)).
- Looking someone up asks nothing of them: their profile opens to whoever may see it, friend or not.
- A friendship starts with a request that the other person accepts. Asking someone who already asked accepts. The requests to answer come the latest first.
- A request can be **declined** for good. The one who asked is not told: they still see "Request sent", and asking again changes nothing. The one who
  declined no longer sees it, and may change their mind: asking in turn makes both friends.
- It can be **taken back**: it leaves both sides. Asking again shows it again, without a second notice, unless it was declined.
- Fifty requests at most wait for an answer (`MOST_WAITING`). Those declined count, or the one who asked would find out. Thirty an hour and sixty a day at
  most: enough for a whole class, not for writing to everyone.
- Ending a friendship leaves nothing of it: either may ask again.
- Two kinds of people are suggested, a few of each:
  - friends of friends, those with the most friends in common first;
  - strangers with nearly the same taste, by their [compatibility](#compatibility) with us. Only what they show to everyone
    counts. They are [looked for among everyone](ranking/vectors.md); once there are enough people, someone without any music in common
    can be suggested too, without a figure.
- Anyone can opt out of being suggested ("Suggest me to other people"). They, and those whose profile is `private`, are then
  found by their exact name only, except by their friends. Someone whose profile is `private` is never suggested, whatever this setting says. With `friends`, one can
  still be suggested to the friends of one's friends, with a name and a picture only.
- Nor is anyone suggested whose request one declined, or whom one [put away](#suggestions-put-away).

## Blocking and reporting

From the three dots of the [profile](pages.md#profile) of anyone, friend or not.

- **Blocking** makes two people strangers who cannot find each other: no profile, search, suggestion, request nor link between them, in either direction.
  It ends their friendship, takes each out of the playlists of the other, and erases the answers to each other's links. In a playlist that
  belongs to a third person, both stay: it is not theirs. Common rankings and dots without a name still count everyone.
- Nobody is told that they are blocked: the profile answers as if it did not exist. The one who blocked finds the list in their settings, and
  unblocking gives nothing back: they ask for friendship again. A request that was declined, or still waited for the one who blocked, stays declined.
- A name or a title is refused when it is typed if it holds a slur, a call to hatred or to death, praise of nazism, terrorism or mass killers, or
  sexual violence, in French or in English above all, even disguised (`backend/app/core/hurtful_words.py`). Coarse words are not: songs are full of
  them. Nor are the words people use of themselves, unless hatred is beside them. The title of a playlist brought from Deezer is taken as it is. What
  gets through is reported.
- A name that would pass for the app or for those who run it ("Choosy", "Admin", "Support") is refused too.
- Only a new name or title is checked: whoever had theirs before the filter knew it keeps it, and changes everything else as they like.
- **Reporting** says what is wrong: an offensive name, picture or title, harassment, someone pretending to be another, spam, or something else. The
  person is not told, and nothing happens by itself: an [administrator](#administrators) reads the reports and may suspend the account. One
  report for each person, the latest.
- Guests have no profile: they neither block nor report, and nobody blocks them.

## Administrators

Those who run Choosy, named by the email address of their account in the settings of the server: nothing in the app gives this right.
On the [trial site](../README.md#run-it), whose people are made up, every account sees these pages. They are on the site and in the app, which only shows the way to them: the server answers nobody else.

- They see totals: how many people came, joined, played and came back, the albums ranked most in public rankings, and how many times Deezer was opened from here. Never what someone in
  particular does, nor their email address, nor a ranking they keep for themselves.
- The only names they see are those of people who were reported, of who reported them, and of who [wrote to us](#writing-to-us).
- **Suspending** an account closes it without deleting anything: the person can no longer sign in, nobody finds them, and their rankings no
  longer count. Restoring it brings everything back. An administrator cannot be suspended.
- **Deleting an album or a playlist for everyone** removes it from Choosy, for a title or a content that has no place here: every ranking of it goes, hidden ones too, with
  its duels, its links and its proposals in the groups. It cannot be undone, and nobody is told. Nothing changes on Deezer, and anyone may bring it back from there. An album
  stays in the catalogue, without any ranking.
- **Closing** the reports on someone erases them.
- For these totals, the app keeps the days when each person came and how many duels they played. When an account goes, only its share of the
  totals of each day stays, without a name.
- It also counts how many people come each day from each country, and with each model of phone or kind of computer, by the app or the site. Someone counts once
  a day, with the first device they open. Only these totals are kept, for a year: not who they are, nor their address, their city or what their browser
  says, and a country is never put together with a device, which could point at someone.

## Writing to us

Anyone, a guest too, can write an idea or a problem from the settings, in two thousand characters at most.

- We keep the words, the account, and from the app its version and the model of the phone, which often explain a problem. Nothing else is joined to it.
- Only the [administrators](#administrators) read it. Nothing in Choosy lets them answer.
- It is erased once handled, or with the account. That of a guest stays without a name when the guest is erased, since they go after a day; it follows them if they sign in
  to an account.
- Ten an hour and twenty a day at most.

## One ranking each

Everyone has their own ranking of a music, with its record and its progress. Nobody plays in the ranking of someone else, renames it or
erases it: what friends think [together](#the-ranking-friends-make-together) is computed from the rankings of each. A friend comes to a music by
a [link](#inviting-by-link) or because they were [asked](#asking-a-friend), and gets a ranking of their own.

## Inviting by link

Whoever ranks a music can send a link to anyone, on any network. Whoever opens it ranks the same music on their own, then sees
how [compatible](#compatibility) they are on it. It is the way in for people who do not know Choosy.

- The sender has an account, and has played enough for there to be something to compare: half a [dose](ranking-rules.md#dose).
- Someone who only looks at a ranking cannot send it: it is not theirs. They send their own, once they have one.
- Whoever opens it, signed out, plays at once as a [guest](#guests). They get a ranking of their own.
- The comparison comes once both have played enough. It shows the compatibility on this music, both top
  threes, and the songs that bring them together or divide them.
- Sending the link is agreeing to this, even with a hidden ranking or a closed profile: the link opens only this, not the profile.
- The link offers the friendship of the sender, unless they choose otherwise. If it does, anyone with an account who starts from it, or agrees to be compared, becomes their
  friend at once, without a request: the sender chose it, and the page of the link says so before the button. A guest does as soon as they have an account. Reading the page of the
  link makes no friend, nor does its preview in a messaging app. It happens once: whoever ends this friendship may still use the link.
- A person always has the same link for a ranking and each of these two choices. It cannot be turned off; it ends with the ranking
  or the account.
- Answering is agreeing to be compared, with the sender and with everyone who answers the same person about the same ranking. It is a social
  network, and sharing is what it is for: nothing warns of it. Someone who had ranked this music already agrees with a button. Until then, nobody is told anything.
- Once someone has seen their result, the sender is told, and the others can see them too: their name, their picture, and how much
  each agrees with the others, the latest thirty. With three people or more, also the closest two, the favourite of all, and what divides them most.
- A guest has no name: they say how the sender calls them before seeing their result. They see the score, both top threes, the song they
  disagree on most, and how many answered; the other songs, and who the others are, come with an account. The sender sees them like anyone.
- Those who answered can pass on the link, for more people to join. It is then the one without the friendship of the sender, who chose whom to offer it to.

## Asking a friend

A friend is asked to rank an album or a playlist with one button. It is the [link](#inviting-by-link) of the sender without the sending: the friend answers, and both compare, as with
it.

- Only between friends. Ending the friendship, or blocking, erases what each asked the other; starting the ranking over does not.
- A friend whose ranking of the music one already sees is not asked: theirs opens. When they keep it hidden, asking works as for anyone,
  so that nothing tells that it exists.
- One ask for a music and a friend. It can be taken back; asking again shows it again, without a second notice.
- The friend can put it away for good. The sender is not told, and still sees "Asked".
- Three rankings at most wait for the same friend, twenty for all of them: it is a question, not a campaign. Those put away count, or the
  sender would find out.

## What a phone is told

A notice is worth something only if it is rare. It says one thing that is true, new and about this person, and opens exactly that. No reproach, no
false hurry, and nothing that the app would like rather than the person. It speaks the language of the app on this phone.

**My friends**, told by the server at once:

- Someone asks to be friends, [asks to rank an album](#asking-a-friend), invites to a [group](#groups), or answers a link. The notice names them, and does not give away how much you agree.
- A friend wins the first record of an album that one ranks too, and whose ranking one may see: "Paul ranked AM too. Do you agree?". It waits for nothing, so it
  is told alone, never within a day of another notice, once every three days at most, and no longer after three without opening the app.

**A red dot**, with a number from two on, says how much waits for me: friend requests, albums that friends ask for and groups they invite to on People, answers to my links on Home, and their sum on the icon of
the app, where the system always writes the number, as long as "My friends" is on in the settings. It goes as each one is answered or seen, never by itself. A friend who ranked the same album, or anything about my own music, waits for
nothing and has none.

**Skins just won** stay in the app: they are won while playing, so a notice of the phone would tell what one is about to see. One line on Home, when nobody waits for me, and a dot lead to them until they are seen: on Me, the same red as for those who wait, with their number, though the icon of the app never counts them; on the collection of the site, purple.

**My music**, planned by the phone itself when the app is left, cancelled when it is opened:

- A final to play, a record ten duels away at most, or the album of the week when a friend ranked it or its artist is one of mine. Without anything of the kind, nothing.
- After three days without opening the app, then seven, then twenty, then silence until the next time. Each one says something else.
- One that leads to nothing makes the next ones start further apart; after five in a row there are none, until one is touched or the switch is turned on again.
- At the time of day when one usually opens the app, between 9:00 and 20:30.

**The goal of the day**, planned by the phone too, for who has a [streak](ranking-rules.md#the-goal-of-the-day) of two days at least:

- One reminder, at the usual time: today if the goal is still to reach and there are four hours left before it, else the day after. Then nothing more until the app is opened.
- It says how many days there are, never what would be lost, nor how long is left. A streak that would be over by then is not told, and nobody hears that one ended.
- It counts as one of the notices that lead to nothing: after five in a row, silence.

**For all of them:**

- The same news is told once. More of the same within a day changes the notice already there, without a sound: "Max and 2 others want to be your friends".
- Friends make a phone ring three times a day at most. The rest waits in the app. From 22:00 to 9:00, on the clock of the phone, what friends do arrives without a sound.
- Each kind has its switch in the settings. The phone asks for its agreement only once a link was sent or a friend asked, or from the settings.
- Nobody is told of what others did on a phone where they signed out, nor after a new password, until the app opens there again.

The numbers are in `backend/app/core/notices.py` and `mobile/src/notices/plan.ts`. Three a day is what one person can read as news; the gaps grow because someone who did not
come back after one notice rarely does after a second one alike.

## Stories

Anyone, a guest too, can make an [image](pages.md#stories) of what they see: the app publishes nothing itself.

- The link that goes with it never offers a friendship: anyone may see a story. That of a guest leads to the site, unless they answered a link.

## Who sees a profile

One choice for the whole account:

| | Who sees the profile and its playlists |
|---|---|
| `public` (default) | anyone with an account |
| `friends` | friends |
| `private` | nobody else |

- A profile that is not `public` can be **opened to everyone for 24 hours**, to send it to someone. It closes by itself, since the server looks at the time whenever someone asks to see it, and its
  owner may close it sooner. The lasting choice does not change: meanwhile the rankings do not count for everyone, and nobody is suggested for it.
- A playlist can be **hidden**: it leaves the profile, and only its owner can open it.
- Whoever brings a playlist from Deezer chooses then whether it is hidden, and may change it at any time. The favourite tracks of a Deezer profile are hidden unless one chooses otherwise: they
  were gathered for oneself. Any other playlist, and an album, shows. Starting over keeps the choice.
- To the others, a closed profile is a name, a picture and a button to ask for friendship. Nothing else shows, not even by a
  direct link to a playlist.
- A visitor sees the ranking with its [history](pages.md#history), its progress and the [groups](#groups) of the person, plays the previews, and can import the
  same music to rank it. The duels themselves, one by one, are for their owner only.

## What a profile shows

- Where to find the person on other networks (Instagram, TikTok, Snapchat), if they gave it: the app has no messages, and two people
  with the same taste may want to talk. Whoever may see the profile sees them, nobody else. No phone number, so no
  WhatsApp: it is too personal to be kept.
- The Deezer profile someone imports from is for them only: it shows nowhere, not even to friends.
- The number of duels includes those of hidden playlists, without naming them.
- Favourites are the first five of the person's [final](ranking-rules.md#the-final), or a guess before it. They are the same
  for everyone who sees the profile: nothing comes from a hidden ranking.

## Compatibility

The chance that two people prefer the same of two songs, from the music both ranked: 50% is no link between their tastes.
It compares how far each song is from the mean of each one's ranking, not its place, and trusts a ranking as far as its duels
allow ([the maths](ranking/compatibility.md)). Songs with too few duels do not count, and there is no score without enough songs in
common (`COMPARABLE_FROM`, `MIN_TRACKS`). A hidden playlist of the other person is left out of the score and of everything
compared, or it would be revealed. Whoever sees a profile can compare themselves with it.

## The map of tastes

Everyone as a dot, close to those whose taste is close ([how](ranking/vectors.md)).

- It counts what each person ranks, whatever their profile shows: the more people, the more reliable it is. The privacy
  page says so.
- A hidden ranking stays out. Someone who hides one leaves the map at once, and comes back without it at their next visit or the next day.
- A dot has a name only for those who may [see the profile](#who-sees-a-profile) behind it. Without a name, it says nothing more, and a friend whose
  profile is `private` is a dot like any other. Someone who opted out of being suggested is named to their friends only.
- Friends see how niche each other's tastes are, when the profile is open to them: from the same rankings as the dot, without the hidden ones.
- It names nobody by another way either: someone with a closed profile is never suggested for their taste.
- Limit: where nearly everyone is public, the few dots without a name stand out, and a place tells the kind of music. It does not tell who.
- My own place counts all I rank, hidden rankings included: nobody else sees it there.
- An artist is named only when enough people rank them.
- Guests do not see it and are not on it.

## Common ranking of an album

- It counts the rankings anyone may see: album not hidden, on a `public` profile.
- An album that many people rank has its ranking [renewed every hour](ranking/everyone.md#with-many-people).
- It says how many people rank it, never who: only [friends](#friends-who-rank-the-same-music) are named. A playlist says how many too, counted the same way.
- An album that nobody ranks in public, nor any friend, is not among those the search finds on Choosy: its presence would reveal that someone hides a ranking. It may be among those drawn before a word is typed, which says nothing of anyone: opening the page of an album is enough to bring it there. Its page opens as that of any album of Deezer, and says the same whether someone hides one or not.
- Guests see it but do not count. Their duels count, past ones included, once they create an account.

## Friends who rank the same music

An album or a playlist shows which of one's friends rank it too, and leads to their rankings.

- From the first duel, whether the ranking counts for everyone or not.
- Only what their profile already shows: not a hidden ranking, nor anything of a `private` profile.

## The ranking friends make together

An album or a playlist that friends rank too has a ranking of ours, "Friends", without anyone being asked: they [already show me](#friends-who-rank-the-same-music) theirs.

- It counts my duels and those of the friends above, [one voice each](ranking-rules.md#several-people), once each of us has played enough for a top three (`PODIUM_FROM`), from
  two people on. A duel that I play counts for me and for "Friends".
- It differs with who looks: it is about my friends, not about a group. So it always says whose duels count, with their faces and their names.
- A playlist is the same one when it comes from the same playlist of Deezer. Each of us took it on a day of their own: only the songs that all of us have are
  ranked, and a friend who lacks more than a quarter of those of mine (`MOST_MISSING`) is left out, or theirs would take too many away.
- Its chart goes from the first of these duels to now. It tells neither when they were played, nor by whom.
- A friend who answered [my link](#inviting-by-link) only counts once I have seen how much we agree, or the ranking would tell part of it before.
- My ranking may be hidden: only I see that it counts, and my friends make theirs without it. One that a friend hides, or on a `private` profile, never counts for me.
- Nothing remains in it of someone who is no longer a friend, deletes their ranking or their account.

## Groups

People, friends or not, whose rankings of the same music make one, the same for whoever looks: flatmates, a team, a class. A group is about people, never about one
music: it has a ranking of everything that at least two of its members rank.

- Anyone with an account makes one. **Open to everyone**, as it is at first, it is found by its name, shows on the profiles of its members, and anyone joins it. **By
  invitation**, it shows to its members only, and its link opens it. Whoever sees a group sees its rankings, and plays their songs.
- Every member with an account **invites their friends**, inside the app. A friend counts once they join, or declines for good: whoever invited then sees "Invitation declined", without being told, and inviting again changes nothing. Who invited may take it back, and so may a manager. Several friends who invite to the same group make one invitation. It ends with the friendship, or once the one who invited is no longer a member.
- For anyone else, every member may send the link. Someone without an account joins as a [guest](#guests), and plays at once what was proposed last.
- Every member with an account **proposes** something for the group to rank together: an album or a playlist of their music, or any other album, without having to rank it first. A member sees it until they ranked it and the group has a ranking of it. Whoever proposed it takes it away, and so does a manager; the twelve latest are kept (`MAX_PROPOSED`).
- Joining is agreeing to count: a closed profile counts too. A hidden ranking never does.
- The members know each other by name. To the others, a closed profile is only a number, and so is a guest, whom the members see as "Guest". A playlist has the title it has for whoever looks, or for a member they may see: someone may have renamed theirs. A cover that someone chose for their own never shows. Two people who
  [blocked](#blocking-and-reporting) each other do not see each other there, and both still count.
- It is computed as the ranking of [friends](#the-ranking-friends-make-together): one voice each, from a top three on, from two people on, with a chart that names nobody. Of a playlist that changed on
  Deezer, the version closest to those of the most members is ranked.
- Its managers change its name and who may find it, remove someone, or end it. Whoever makes the group is the first, and a manager names others, among the members with an account.
- Managers are equal: each may take it back from another one, or stop managing. There is always at least one: the last cannot stop, and when they leave, the oldest member with an account
  takes over.
- Someone who leaves or is removed leaves the ranking too, its past included. Someone removed is not told, and the link no longer lets them in: only the invitation of a manager does.
- Fifty members at most (`MOST_PEOPLE`): beyond, the common ranking says as much. A group without anyone left is erased.
- Only an invitation is [told to a phone](#what-a-phone-is-told), once. What the members do in a group, and what they propose, is not.
- The home page of a member shows the ranking of one group, if at least two members played in it in the last seven days and it changed since: of the last eight that someone else played, the one that changed the most. The whole ranking counts, not only its top: two places anywhere are told, or a song that reaches the first or the second place (`weight_of`). Without that, nothing shows. It names those who did, the latest first, never when,
  and tells the three songs that moved the most, with their place and how many they won or lost; if fewer moved, the first ones that stayed make three. A hidden ranking, or one without a top three yet, is not played there, nor is that of someone [blocked](#blocking-and-reporting).

## What friends ranked lately

The home page shows the albums and playlists that friends ranked, and who. The same rankings as [above](#friends-who-rank-the-same-music),
once they have a top three to look at (`PODIUM_FROM`): mine appears to my friends from then on, never when it is hidden.

- The latest first: each answer in a ranking puts it back at the top, a skipped duel does not. The order says who played last, the page never says when.
- A ranking leaves thirty days after its last answer. A music that several friends rank is there once, under the name of the last one who played.
- When I rank the music too, it says how alike both rankings are.
- What I [put away](#suggestions-put-away) leaves it, whoever ranks it.

## The duel that divides friends

The home page asks one of the duels of my rankings on which friends who rank the same music are [divided](ranking-rules.md#the-duel-that-divides), and says who is with me once I have answered, never before.

- The rankings are those [above](#friends-who-rank-the-same-music), never a hidden one. Only what a friend clearly prefers counts, not a guess.
- Someone whose answer to my link still waits to be revealed is left out of that music: it would be told before.
- Without friends to divide, it is everyone, by the rankings that [count for everyone](#common-ranking-of-an-album): a share, and no name.

## The favourite of a friend

The home page plays the first song of a ranking of a friend, when I do not have this music and did not [put it away](#suggestions-put-away). It must be far ahead of the
others, as a [favourite that stands out](ranking-rules.md#a-favourite-that-stands-out). The friends whose taste is the closest to mine take turns, one a day. The same rankings as above, never a hidden one.

## The song of the day

The home page plays [a song](ranking-rules.md#the-song-of-the-day) that is the same for everyone. It names nobody but one friend, with the
place they give it: the one whose taste is the closest among those who [rank its album](#friends-who-rank-the-same-music), once they have a top three. Never from a hidden ranking, nor from an answer to my link that still waits to be
revealed.

## Suggested albums

The home page suggests albums from what others rank, and shows no more than the search does: the rankings that
[count for everyone](#common-ranking-of-an-album), and those of [friends](#friends-who-rank-the-same-music), who are named.

## Suggestions put away

An album, a playlist or a person that is offered to me can be put away, and does not come back. Nobody is told, and it can be brought back.

- An album leaves the suggested albums, those by an artist one likes, the favourite of a friend, and what friends ranked lately. Another edition of it is not suggested instead.
- A playlist leaves what friends ranked lately, and the favourite of a friend. A person is no longer suggested, but still found by their name, and may ask to be friends.
- "Not with this friend" is something else: only [asking this friend](#asking-a-friend) for this music is no longer offered.
- The latest five hundred are kept (`MOST_KEPT`): beyond, the oldest may be offered again.

## Guests

A guest has no friends, shares nothing, sees no profile and has none. They only compare with someone whose
[link](#inviting-by-link) they opened, with the others who answered it, and with a [group](#groups) they joined by its link. They are deleted after a day, or after thirty if they came by a link: the
sender would otherwise lose them at once. A guest of the mobile app, by a link or not, is kept as long as they come back, and sixty days after: a phone is only theirs, and nobody
expects an app to forget what they did. The app says so where it offers an account. Once they create an account, they keep
their rankings and become someone like the others.

A guest who signs in to an account they already had brings it what they did, and disappears:

- Music the account does not rank moves as it is. For music both rank, the duels join those of the account, which gives the
  ranking, its name, its cover and who sees it. Only the duels of a track that this ranking never had are left out.
- The final of the account stays; that of the guest follows if there was none. So do the skins earned.
- The links they answered are answered by the account, except its own, those it had answered, and those of someone blocked since.
- What they put away, and what they wrote to us, become those of the account.
- On the site, music given to every guest only follows once played.
- Only the phone or browser of the guest can do it, once. If it fails, one is signed in all the same, and told.

## Signing in with Apple

In the iPhone app only. One button both opens an account and creates it: nobody has to remember which they did.

- The Apple account is what opens it, not its address, which may change. An address that Apple made to hide the real one is an address like any other.
- A guest who does it keeps what they ranked, as with an email.
- When the address already has an account, its password is asked once, and links both for good. We never checked that whoever typed that address
  had it: without the password, one could open the account of the other.
- Such an account has no password until one is chosen in the settings, which opens it on the site too. Until then the site says so to whoever types its
  address, and the email cannot be changed.
- Apple asks for the face or the finger again before a password is chosen or the account is deleted. Once deleted, Apple is told to forget it.
