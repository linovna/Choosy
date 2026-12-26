# Product vision

Choosy answers two questions: *which songs do I really prefer?* and *do my friends hear the same thing?*

It started as a tool to sort one's own playlists. It is now a small social network around musical taste: people rank
the albums they know, show their rankings, and compare them with those of their friends.

## Ranking

Sorting a list of songs by hand is tedious, and nobody can say whether a song deserves the 14th or the 15th place. So
the app never asks. It shows two songs and asks one simple question:

> Which of these two tracks do you prefer?

Each answer is a duel that moves the ratings of both songs, like a chess game does for two players. Duel after duel, the
favourites rise to the top ([ranking rules](ranking-rules.md)).

What matters, in this order:

1. **A representative ranking in very few duels.** The app exists to ask for as little sorting as possible. Precision in
   the long run comes second.
2. **Fast, effortless duels.** One gesture, on a phone as on a keyboard, with the music playing. It should feel like a
   game, not like a form.
3. **A ranking that lasts.** It gets better with each duel, survives changes of the playlist on Deezer, and works with
   a ten-track album as with hundreds of songs.

## Albums first, then playlists

Two people rarely have the same playlist, but everyone knows the same albums. Albums are therefore what people come
for: they are what makes rankings comparable. Playlists come second and work the same way, for more personal collections.

In the code and in these documents, "playlist" covers both unless stated otherwise.

## The social side

Ranking is done alone in a few minutes; comparing is what makes it worth talking about. The app offers four things:

- **Invite.** A link sent to anyone asks "Would you agree?": they rank the same music at once, without an account, and both see
  how compatible they are. Everyone who answers meets on one page, and anyone can take an image of it to their stories. It is the main way in for newcomers.
- **Compare.** When two people ranked the same album on their own, they see how compatible they are, the
  songs they both love, and those that divide them. This is the heart of the social side.
- **Discover someone's taste.** A profile shows what a person ranks and their favourite songs, chosen in a final between the
  best of all their rankings. Friends of friends are
  suggested.
- **What we think together.** Friends who rank the same music get a common ranking from all their duels, without
  asking for it. Each keeps their own.

Three principles hold whatever is added:

- **The ranking stays at the centre.** Social features come from rankings and lead back to them. Someone without any
  friends must still find the app useful.
- **Everyone controls what they show.** Profiles are open by default, since comparing is the point, but anyone can close
  theirs or hide a ranking. The app never reveals, even indirectly, what someone chose to hide.
- **Friendship is mutual.** A friend is someone who accepted, not a follower.

The details are in the [social rules](social-rules.md).

## Trying it

A visitor can play at once, without an account, with a few albums already there. If they like it, they
create an account and keep their rankings. The social features are for real accounts only,
except comparing with the person who sent them a link, and with the others who answered it.

## Limits

- Music comes from Deezer, through its public API: public playlists and albums, with 30-second previews.
- What comes next is in the [to-do](todo.md) (in French). Any new feature must fit the idea above.
