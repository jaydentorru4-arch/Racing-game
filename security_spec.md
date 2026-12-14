# Security Specification — FOOD RUSH! Online Multiplayer

## Data Invariants
1. Every room document must be created by an authenticated user whose `uid` matches `hostId`, starting in `status == 'lobby'`, `playerCount == 1`, and `maxPlayers` between 2 and 8.
2. Only the room host (`existing().hostId == request.auth.uid`) can update race configuration (`trackId`, `randomTrack`, `aiCount`, `mode`, `raceSeed`, `countdownStartMs`) or transition room `status` (`lobby` -> `countdown` -> `racing` -> `finished`, or host rematch `finished` -> `lobby`).
3. Non-host players can only update `playerCount` on `/rooms/{roomId}` by `+1` when joining a `lobby` room that has space (`playerCount < maxPlayers`), or `-1` when leaving, and can finalize `winnerName`/`winningTeam`/`status: 'finished'` only when transitioning from `'racing'` to `'finished'`.
4. Player documents `/rooms/{roomId}/players/{playerId}` can only be created, updated, or deleted by the authenticated user whose `uid == playerId`.
5. Messages in `/rooms/{roomId}/messages/{messageId}` and coin pickups in `/rooms/{roomId}/coins/{coinId}` require the sender/collector to be a current member of `/rooms/{roomId}/players/{request.auth.uid}` and match `request.auth.uid`.
6. No blanket `list` queries are permitted on `/rooms`; clients fetch a specific room by `/rooms/{roomCode}` (`allow get`).

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `get` or `create` on `/rooms/ABC123`.
2. Creating `/rooms/ABC123` with `hostId != request.auth.uid`.
3. Creating `/rooms/ABC123` with `status: 'racing'` directly (skipping lobby).
4. Creating `/rooms/ABC123` with an extra shadow field `isAdmin: true`.
5. Creating `/rooms/ABC123` with a 150-char `roomId` or lowercase invalid `roomCode`.
6. Non-host updating `trackId` or `status: 'racing'` on `/rooms/ABC123`.
7. Joining `/rooms/ABC123` when `playerCount >= maxPlayers` (full room) or `status != 'lobby'` (closed/started room).
8. Creating `/rooms/ABC123/players/otherUid` impersonating another user.
9. Updating another player's `progressS` or `finished` state in `/rooms/ABC123/players/otherUid`.
10. Posting a message to `/rooms/ABC123/messages/msg1` when not a member of `/rooms/ABC123/players`.
11. Posting a message with `text` > 140 characters or client-spoofed `createdAt`.
12. Listing `/rooms` collection to scrape active rooms (`allow list: if false`).
