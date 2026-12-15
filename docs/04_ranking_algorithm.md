# Ranking Algorithm — Music Rankings

## Purpose

This document defines the Elo-based ranking logic used to update track ratings in Music Rankings.

It serves as the source of truth for AI agents implementing:

- rating updates after a comparison
- placement match behavior
- matchmaking strategy

This document focuses only on ranking mechanics and algorithmic behavior.

## Elo Rating Update

Each comparison between two tracks updates their Elo ratings.

The system supports three possible outcomes from track A's perspective:

* `1` → track A wins
* `0.5` → draw
* `0` → track A loses

The expected score of each track is computed from the current ratings. Ratings are then updated using the Elo formula, with **independent K-factors for each track**.

This allows provisional tracks to move faster than stable tracks during placement matches.

### Reference implementation

```python
def elo_adjustment(rating_a, rating_b, score_a, K_a=32, K_b=32):
    """
    Compute updated Elo ratings for two tracks after a match.
    K coefficient is the maximum number of points that can be won or lost in a match.

    Parameters
    ----------
    rating_a : float
        Elo rating of track A.
    rating_b : float
        Elo rating of track B.
    score_a : float
        Match outcome from A's perspective:
        1.0 = A wins
        0.5 = draw
        0.0 = A loses
    K_a : float
        K-factor applied to track A.
    K_b : float
        K-factor applied to track B.

    Returns
    -------
    tuple[float, float]
        Updated ratings for track A and track B.

    Notes
    -----
    Expected scores are still shared by both tracks, but each rating is updated
    with its own K-factor. This allows provisional tracks to move faster than
    stable tracks.
    """
    if score_a not in (0, 0.5, 1):
        raise ValueError("score_a must be 0, 0.5, or 1")

    expected_a = 1 / (1 + 10 ** ((rating_b - rating_a) / 400))
    expected_b = 1 - expected_a
    score_b = 1 - score_a

    new_rating_a = rating_a + K_a * (score_a - expected_a)
    new_rating_b = rating_b + K_b * (score_b - expected_b)

    return new_rating_a, new_rating_b


def elo_adjustment_from_result(
    rating_a,
    rating_b,
    result,
    provisional_a=False,
    provisional_b=False,
    placement_K=64,
    regular_K=32,
):
    """
    Convenience wrapper converting string match results into Elo score values
    and assigning a per-track K-factor depending on placement status.

    Parameters
    ----------
    rating_a : float
        Elo rating of track A.
    rating_b : float
        Elo rating of track B.
    result : str
        "A"    -> track A wins
        "B"    -> track B wins
        "draw" -> draw
    provisional_a : bool
        Whether track A is still in placement matches.
    provisional_b : bool
        Whether track B is still in placement matches.
    placement_K : float
        K-factor for provisional tracks.
    regular_K : float
        K-factor for stable tracks.

    Returns
    -------
    tuple[float, float]
        Updated ratings for track A and track B.
    """
    score_map = {
        "A": 1,
        "draw": 0.5,
        "B": 0,
    }

    if result not in score_map:
        raise ValueError("result must be 'A', 'B', or 'draw'")

    K_a = placement_K if provisional_a else regular_K
    K_b = placement_K if provisional_b else regular_K

    return elo_adjustment(
        rating_a=rating_a,
        rating_b=rating_b,
        score_a=score_map[result],
        K_a=K_a,
        K_b=K_b,
    )
````

### Implementation rules

* Ratings are stored and updated as floats.
* Ratings must not be rounded during Elo computation.
* Each track uses its **own K-factor** during rating updates.
* Standard comparisons use `K=32`, unless a placement rule specifies otherwise.
* Draws are supported as a normal match outcome and must be handled as shown in the reference implementation.

## Shared Playlists

When several people rank a playlist, there is still one rating per track. Each duel counts the same, whoever plays
it, and the placement phase counts everyone's duels together (ADR-006).

## Placement Matches

To accelerate convergence for new or under-ranked tracks, the system uses a placement phase.
Placement matches allow new tracks to move quickly toward a realistic rating region instead of requiring many low-impact comparisons.

### Rules

* A track with very few matches is considered **provisional**.
* Provisional tracks use a higher K-factor: `K=64`.
* Once a track reaches the placement threshold **(e.g. 5)**, it exits the provisional phase.
* After placement, the track uses the standard K-factor: `K=32`.

### Recommended rule

Use the higher K-factor whenever a comparison involves a provisional track.

This keeps early ratings responsive and helps new tracks settle quickly into the existing ranking.

## Matchmaking Strategy

The system must not select track pairings randomly without constraints.

The purpose of matchmaking is to maximize the informational value of each comparison while minimizing the number of matches needed to reach a stable ordering.

### 1. Prefer similar Elo ratings

Tracks with close Elo ratings should be matched together whenever possible.

Reason:

* comparisons between similarly rated tracks are more informative than highly unbalanced matchups
* they refine ordering in dense rating regions more efficiently

### 2. Prioritize provisional tracks

Tracks with few matches should be selected more frequently until they complete their placement phase.

Reason:

* new tracks need faster exposure to the ranking system
* delaying provisional matches slows convergence for the whole playlist

### 3. Anchor provisional tracks to stable tracks

When selecting an opponent for a provisional track, prefer a track with a stable rating whenever possible.

Reason:

* stable tracks act as anchors in the rating distribution
* this helps provisional tracks find an appropriate position more quickly

### 4. Avoid repetitive pairings

The system should avoid repeating the same matchup too frequently unless repetition is justified by convergence needs.

Reason:

* repeated comparisons reduce coverage of the playlist
* excessive repetition wastes comparisons that could improve global ranking quality elsewhere

## Implementation Guidance for Pair Selection

The exact pairing algorithm is implementation-dependent, but it should respect the following priorities:

1. surface provisional tracks frequently
2. choose opponents with nearby Elo ratings
3. prefer stable opponents when the selected track is provisional
4. penalize recently repeated pairings

A practical implementation may combine these criteria through weighted scoring, filtering, or heuristic selection.

When several pairs are exactly equal under these criteria, the choice is random: breaking ties by track id made songs of the same album meet first (ADR-003).

This document does not require a single strict matchmaking formula, but all implementations must preserve the above priorities.

## Summary of Required Behavior

* Track ratings are updated using the Elo system.
* Comparisons support win, loss, and draw.
* Ratings are updated as floats without rounding.
* Standard K-factor is `32`.
* Provisional tracks use `K=64`.
* A track is provisional until it has completed at least `5` matches.
* Matchmaking should favor informative comparisons, especially between similarly rated tracks.
* Provisional tracks must be prioritized and anchored quickly against stable tracks.
* Repetitive pairings should be limited.
