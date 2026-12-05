Grammar tutor reads each message you send to a Paseo agent and appends one short card under it with the notes most worth learning in your target language, written in your native language.

The card lists at most a few notes, each with the exact words it is about, a suggested rewrite, and one line on why it was flagged. When the message is already correct and natural, the card says so instead of inventing problems. The review runs while the agent answers, and the card is written when the turn ends, so it always sits outside the turn's collapsed tool group.

## Settings

- Native language: the language the notes are written in, Chinese by default.
- Target language: the language being reviewed, English by default.
- Model and thinking: the model the reviewer runs on, and how much reasoning it spends.
- Max notes per message: between 1 and 5, three by default.

## How it was checked

On one machine with the default model, over 24 hand-written English messages: 0 false positives on the 12 correct messages, 12 of 12 known errors found, 10 of 12 spans tight enough to paste. The verdict was ready 5 seconds after sending at p95. Small sample, one model.

## What it sends and where

Your message text goes to a background reviewer agent on the same daemon, and nowhere else. That agent runs in the project's working directory, cannot use tools, and sees one message per turn. No copy of the review is kept as a separate history: the card lives in that agent's timeline, so it is visible to anyone who can read the agent and is deleted with it.
