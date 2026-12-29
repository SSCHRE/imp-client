# Imposter

A party word game you play in the browser, online with friends in a room or on a single phone that gets passed around.

## Structure

- `client/` React, Vite and TypeScript frontend
- `server/` Node and TypeScript backend with a `ws` WebSocket server; rooms are kept in memory
- `shared/` word lists and game rules (imposter count, word picking, shuffling) used by both the client and the server
- `deploy/` setup script for an Ubuntu server
- `smoke/` end-to-end smoke tests that talk to a real server over WebSocket

## Run

```
npm install
npm run dev
```

The client runs on http://localhost:5173 and proxies `/ws` to the server on port 3001.

```
npm run build
npm start
```

`npm start` serves the built client and the WebSocket endpoint on http://localhost:3001 (set `PORT` to change it).

Other scripts: `npm run typecheck` and `npm run smoke` (builds, then starts throwaway servers on ports 3101 to 3104 and runs every suite in `smoke/`).

## Run on an Ubuntu server

```
git clone https://github.com/SSCHRE/imp-client.git
cd imp-client
sudo ./deploy/setup.sh
```

The game is then on `http://<server ip>:3001`. Use `sudo PORT=3100 ./deploy/setup.sh` for another port; it is remembered for later runs.

The script puts everything in `/opt/imposter`, including its own copy of Node, and starts an `imposter` systemd service that comes back after a crash or reboot. It leaves nginx, Apache and any installed Node alone.

To update, run `git pull && sudo ./deploy/setup.sh`. A restart ends the games that are being played.

Logs: `sudo journalctl -u imposter -f`

To remove it:

```
sudo systemctl disable --now imposter
sudo rm -r /etc/systemd/system/imposter.service /opt/imposter
sudo userdel imposter
```

## Configuration

The server reads these environment variables, all optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3001 | HTTP and WebSocket port |
| `HINT_SECONDS` | 30 | Time for one hint turn |
| `VOTE_SECONDS` | 60 | Time for the vote phase |
| `GUESS_SECONDS` | 25 | Time for the imposter guess |
| `OFFLINE_GRACE_SECONDS` | 30 | How long a disconnected player is kept before removal |
| `HOST_GRACE_SECONDS` | 300 | The same for the host, who keeps the role during that time |

Fractions work too (`HINT_SECONDS=0.5`). The smoke tests use short values to exercise the timeouts.

## Notes

- Languages: English and Dutch, picked from the browser and switchable in the banner.
- Players reconnect to their room using a token stored in localStorage.
- Join and leave events show up in the room chat, there are no popups.
- After an update, open pages reload by themselves as soon as they reconnect to the new server. A pass-the-phone game is left alone until it is closed.
- Rooms have a phase (`lobby`, `playing`, `reveal`) and a round counter; the same room is reused for every round.

## Chat

There is one chat per room and its message box is the only place to type during a game. It sits next to the game on wide screens and is docked to the bottom on phones.

- On your turn the box switches to hint mode and the message you send is your hint. A caught imposter gets the same kind of mode for the guess. In every other case you are just chatting.
- Enter sends and Shift+Enter starts a new line. Enter is ignored for a moment right after the box changes mode, so a half typed message does not go out as your hint.
- A hint that arrives after the turn has passed is posted as a normal message. A late guess is dropped.
- The server does not filter messages, so a hint or chat message that spells out the secret word is shown to everyone, imposters included.

## Pass the phone

The home screen toggle switches to a local game on one device (`/pass`). Nothing is sent to the server.

1. Enter 3 to 12 names, pick categories, imposter count, hints, word language and the discussion time. Names and settings are remembered in localStorage.
2. Each player in turn sees a "pass the phone to" screen, taps to see their card (the word, or the imposter card with the category when hints are on) and hides it again before passing on.
3. After the last card a discussion screen shows who starts and a countdown timer.
4. Reveal shows the imposters and the word. Next round keeps the same players and deals a fresh word and new imposters straight away. Change setup goes back to the form with the same names.

Imposter counts follow the same rules as online games.

## Sound and motion

Sound effects are tiny WebAudio beeps generated in the browser, there are no audio files. The speaker button in the header mutes them and the choice is kept in localStorage. Animations are CSS plus a small canvas for confetti, and are skipped when the system asks for reduced motion. Round start and reveal effects only play when you see them happen, not after reloading the page.

## How a game works

1. The host picks settings (categories, imposters, hints, word language) and presses Start. At least 3 connected players are needed.
2. The server picks a secret word from the selected categories in the room's word language (the host's setting) and randomly picks the imposters. Auto uses 1 imposter below 6 players, 2 for 6 to 9 and 3 from 10 (rooms hold up to 12 players). A chosen number is capped so imposters are always fewer than half of the players.
3. Crewmates see the word. Imposters never receive it; with hints on they see the category.
4. Hint phase: players take turns in the order they joined the room, the same every round, and give a hint in the chat. A hint can be a word or a few sentences, up to 200 characters. Each turn lasts 30 seconds by default and is skipped when time runs out or the player is offline.
5. Vote phase: everyone votes for who they think an imposter is (60 seconds, or until all have voted). The host can end voting early.
6. Result: the N most voted players, where N is the number of imposters, are the suspects. The crew wins only if the suspects are exactly the imposters with no tie at the cutoff. Otherwise the imposters win.
7. If the crew caught the imposters, each imposter gets one guess (25 seconds) at the secret word, at most 40 characters on one line. A correct guess turns the round into an imposter win.
8. Scores: every crewmate gets 1 point when the crew wins, every imposter gets 2 points when the imposters win. Scores stay for the whole room.
9. After the reveal only the host sees Next round (same players, new word, reshuffled imposters) and Back to lobby (to change settings).

Players who join during a round spectate and chat until the next round. If a player disconnects their turn is skipped; after 30 seconds offline (by default) they are removed. The room creator stays host while disconnected (refresh, locked phone) and nobody else can start or continue a game. Only when the creator presses Leave, or stays away for 5 minutes (by default), does host move to another player, with a message in the chat. If a round drops below 3 players or loses all its imposters or crewmates, it is cancelled without points.

Words live in `shared/src/data.ts` as `english|dutch` lines per category. A line without a Dutch part uses the English word in both languages (names and loanwords). Rebuild the shared package (`npm run build -w shared`) after editing it.

A word only comes back once every word in the selected categories has had its turn, and then the longest ago ones first. The browser also remembers the last words it saw, so a new room or a server update doesn't start repeating them.
