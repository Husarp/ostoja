# Ostoja, for developers

The page for players is the [README](../README.md).

## What it sends

Offline games stay on the phone. Online games go through the game's server, which runs the rules; a room is deleted when it is no longer used. A game over Bluetooth sends nothing to the internet: the host's phone runs it and holds the whole game, everybody's cards too, and the phone of the next in line keeps a copy, so the game can go on when the host leaves. Active players see their own hand. Spectators see the hand of the player whose turn it is. The app can send anonymous error reports (no names, chat or room codes); switch it off in Settings, on the last tab. A report you write yourself (Settings, *Send a report*) goes only when you tap Send, and shows first what goes along: your text, the picture you add, your player name, the phone's model and the last errors, under a random number. Making or joining an online room tells the server the phone's model, the player name and the app's version under the same number, at most twice a day. Pictures are deleted after 30 days, texts after 180.

## How it is made

- `src/`: the rules (`rules.js`), the island (`map.js`, `board.js`, `sea.js`, `sky.js`), bots, online rooms and the screens (`ui/`). Plain JavaScript; the phone, the bots and the server share the same rules.
- `phone/`: the Android app (Capacitor) with in-app updates.
- `design/`: the pictures the app is built from.

Tests: `node --test src/rules.test.mjs src/room.test.mjs src/ui/app.test.mjs`, and `npm test` in `phone/`. The tests that draw pictures need drawing tools that are not in this repository.

All rights reserved, see [LICENSE](../LICENSE). Fonts and libraries keep their own licences, see `licenses/`.
