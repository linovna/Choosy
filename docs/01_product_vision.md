# Product vision — Music Rankings

## Purpose

**Music Rankings** is a web application designed to help users rank the songs of the albums they love, and of their playlists, according to personal preference.

The goal of this application is simple: rank the songs of an album so that my favorite tracks appear at the top, and as the user scrolls down the list, the tracks reflect progressively lower personal preference.

**Albums come first.** They are what the app is expected to rank: everyone knows the same ones, so friends can compare how they rate each song. Playlists come second, and work exactly the same way. In the rest of this documentation, "playlist" covers both unless stated otherwise. See `adr/008-albums.md`.

The system achieves this through a structured ranking process based on **pairwise comparisons and an Elo rating system**.

## Core Concept

Each track in a playlist is assigned an **Elo rating**, similar to the rating system used in chess.

The Elo score represents the **relative preference level** of a track compared to the other tracks in the same playlist.

Instead of asking the user to manually sort a large list of songs, the system repeatedly asks a much simpler question:

> "Which of these two tracks do you prefer?"

By collecting enough comparisons, the system converges toward a **stable ranking of all tracks in the playlist**.

## Ranking Method

The ranking process relies on **pairwise comparisons between tracks**.

During a ranking session:

1. Two tracks from the same playlist are selected.
2. They are presented simultaneously to the user.
3. The user selects the track they prefer.
4. The Elo ratings of both tracks are updated based on the outcome.

Over time, tracks that are consistently preferred will gain Elo points and move toward the top of the playlist, while others will lose Elo and move downward.

## Interaction Model

The application is designed to make ranking **fast, intuitive, and low effort**.

Typical interaction flow:

1. Two tracks from the same playlist are displayed.
2. One track appears on the **left side of the screen**.
3. The other appears on the **right side of the screen**.
4. The user performs a **swipe gesture or slider action** to indicate their preference.
5. The system records the result and updates the Elo scores.
6. A new comparison is immediately presented.

This interaction model allows users to rank large playlists through **short, repeated micro-decisions**.

## Ranking Together

A playlist is personal by default. Its owner can share it with friends: everyone then plays duels in the same
playlist, and every duel moves the same ratings. The result is the ranking of the group, not of one person.

Friends are added by username and must accept. See `adr/006-friends-and-shared-playlists.md`.

Each playlist is public, visible to its owner's friends, or private. A whole profile can be kept for friends. The visible ones appear on the owner's profile
with their favourite tracks. Two people who ranked the same playlist separately see how much they agree. Friends of
friends are suggested. See `adr/007-profiles-and-visibility.md`.

## System Goals

The system must:

- Maintain a **reliable ranking of tracks within each playlist**
- Converge toward a **stable ordering using Elo ratings**
- Allow rankings to **improve progressively as more comparisons are made**
- Provide an interaction model that is **fast and frictionless**

The system should remain scalable so that playlists with **hundreds of tracks** can still be ranked efficiently.

## Role of This Documentation

The documentation in this project serves as the **single source of truth for AI agents and developers working on the system**.

Its purpose is to provide clear and authoritative definitions of:

- the product vision
- the system architecture
- the data model
- the ranking algorithm
- the interaction flow
- the rules governing Elo updates

All AI agents generating or modifying code must treat these documents as **canonical references**.

When implementing features, modifying behavior, or generating code, agents should prioritize consistency with this documentation over assumptions.

## Scope of the Project

Music Rankings focuses on the following core capabilities:

- Importing albums and playlists
- Storing tracks and associated Elo ratings
- Running ranking sessions based on pairwise comparisons
- Updating track rankings using the Elo algorithm
- Displaying albums and playlists ordered by preference
- Being friends with other users, and ranking an album or a playlist together
- Seeing how others rank, as far as they allow it, and comparing with them

Additional features may be added later, but they must remain consistent with the **core ranking philosophy defined in this document**.