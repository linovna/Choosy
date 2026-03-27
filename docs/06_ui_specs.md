# UI Specifications — Music Rankings

## Purpose of this Document

This document defines the **user interface structure of the Music Rankings application**.

It serves as the **authoritative specification for all frontend implementations**.  
AI agents and developers must rely on this document when building or modifying the interface.

The goal is to clearly define:

- all pages of the application
- the purpose of each page
- the UI components present on each page
- the user interactions associated with those components
- the navigation flows between pages

Any UI implementation must remain **consistent with the specifications defined here**.

# Application Pages Overview

The application is composed of the following pages:

1. **Login / Landing Page**
2. **Main Page (Dashboard)**
3. **Settings Page**
4. **Playlist Page**
5. **Versus Page**

Each page is described in detail below.

# Login / Landing Page

## Purpose

The Login / Landing Page has two objectives:

1. Allow existing users to **authenticate and access the application**
2. Allow new users to **create a new account**
3. Present a **brief explanation of the Music Rankings concept** to visitors

This page acts as the **entry point of the application**.

## UI Elements

### Authentication Section

Elements required:

- **Email input field**
- **Password input field**
- **Login button**

Expected behavior:

- Submitting valid credentials authenticates the user and redirects them to the **Main Page**.

### Concept Introduction Section

A short explanatory section describing:

- the goal of the platform
- the concept of ranking songs using pairwise comparisons
- the use of Elo ratings to determine song preference order

This section should remain **short and immediately understandable**.

# Main Page (Dashboard)

## Purpose

The Main Page is the **central dashboard of the application**.

It allows users to:

- view the playlists they have imported
- start ranking sessions
- manage playlists
- import new playlists
- access account settings

## Playlist List

The page displays a **list of playlists stored in the user's database**.

Each playlist should be displayed as a **playlist card or row**.

Each playlist element must display:

- playlist **cover image**
- playlist **title**
- **number of tracks**
- possibly **total duration**

## Playlist Actions

Each playlist must provide the following actions.

### Play Button

A **Play button** launches the **ranking mini-game** for that playlist.

Expected behavior:

- clicking the Play button redirects the user to the **Versus Page** for that playlist.

### Three Dots Menu (Context Menu)

Each playlist must include a **three-dots button** that opens a contextual menu.

The menu must allow the user to:

- **Delete the playlist**
- **Edit playlist properties**

Editable playlist properties include:

- playlist **title**
- playlist **cover image**

## Playlist Navigation

Clicking on a playlist (outside of the Play button or menu) redirects the user to the **Playlist Page**.

## Global Page Actions

The Main Page must include the following global actions.

### Import Playlist Button

A button labeled **“Import Playlist”**.

Expected behavior:

- opens a dialog allowing the user to import a playlist from **Deezer**.

The user must be able to provide either:

- a **playlist URL**
- a **playlist ID**

The system then imports the playlist and stores its tracks in the database.
If a user attempts to import a playlist whose deezer_playlist_id already exists among their playlists, the application must display basic information about the existing playlist and prompt the user to either overwrite the existing playlist or abort the import.

### Settings Button

A **Settings button** redirects the user to the **Settings Page**.

# Settings Page

## Purpose

The Settings Page allows users to manage **basic account information**.

## Editable User Information

The user must be able to modify:

- **Username**
- **Email address**

Each field should include a **save action**.

## Logout Action

The page must include a **Logout button**.

Expected behavior:

- logs the user out
- redirects the user to the **Login / Landing Page**

# Playlist Page

## Purpose

The Playlist Page displays **all information related to a specific playlist**.

It allows the user to:

- view playlist metadata
- browse tracks
- launch the ranking mode for that playlist

## Playlist Header Section

The top of the page contains a **playlist information header**.

The header must display:

- **Playlist title**
- **Cover image**
- **Number of tracks**
- **Total duration**
- any additional relevant metadata

## Track List

Below the header, the page displays the **list of tracks belonging to the playlist**.

Tracks must be displayed in a structured list or table.

Each track entry must display:

- **Track title**
- **Artist name**
- **Album**
- **Duration**
- **Elo score**

The list should reflect the **current Elo ranking order** of tracks.

## Playlist Page Actions

### Back to Main Page Button

A button allowing the user to return to the **Main Page**.

### Start Ranking Button

A button labeled **“Start Ranking”**.

Expected behavior:

- redirects the user to the **Versus Page**
- ranking will occur within the context of this playlist.

# Versus Page

## Purpose

The Versus Page is used for the **ranking mini-game**.

It presents two tracks from the same playlist and allows the user to express a preference between them.

This page drives the **pairwise comparison process used to update Elo ratings**.

## Layout

The page displays **two track panels**.

- One track on the **left side of the screen**
- One track on the **right side of the screen**

Both panels must have symmetrical layout and information.

## Track Information Display

Each track panel must display:

- **Track title**
- **Artist name**
- **Album**
- **Cover image**
- **Audio preview player**

The audio preview must use the **track preview provided by the Deezer API**, allowing the user to listen to a representative part of the track.

## Ranking Actions

The user must be able to perform **three actions**.

### Left or right Preference

Indicates that the **left or right track is preferred**.

Possible interactions:

- swipe gesture
- button
- keyboard shortcut (optional)

### Draw (Tie)

Allows the user to declare that the two tracks are **equally preferred**.

This must trigger a **draw result in the Elo system**.

## Navigation

The page must include a **Back button**.

The Back button should return the user to the page they came from:

- the **Main Page**, or
- the **Playlist Page currently being ranked**

The previous page context must therefore be preserved.

# General UI Principles

The interface should follow these principles:

- **Fast interactions**: ranking should require minimal effort
- **Clear hierarchy**: playlists → tracks → ranking
- **Minimal friction** during ranking sessions
- **Consistent navigation across pages**

Important icons such as the play button use the colors-primary.
Less important icons use the colors-icon-primary, and can be turn into the primary color if interacted with (such as the like button in deezer).

The ranking experience should prioritize **speed and fluidity**, allowing users to perform **many comparisons in a short time**.