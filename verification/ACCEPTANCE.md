# Acceptance: grammar tutor

Run on the real plugin, installed from this folder into a disposable daemon
(`/tmp/paseo-verify-home`, port 16767), driven through the Paseo SDK against the real web UI.

- Model: `pi/magpie/auto/deepseek-v4.1-flash`, thinking `max` (the session default, as shipped)
- Settings: native `中文`, target `English`, max notes 3
- Samples: 24 hand-written English messages, 8 correct, 12 with one known error, 4 correct
  short replies that depend on context

## Results

| Metric | Result |
| --- | --- |
| False positives on correct messages | 0 / 12 |
| Recall on known errors | 12 / 12 |
| Span boundary acceptable (reported span contains the known error, at most 3x its length) | 10 / 12 |
| Card position | 24 / 24 directly under the user message, before the assistant reply |
| Pending card, send to visible | p50 107 ms, p95 1029 ms |
| Finished verdict, send to visible | p50 3715 ms, p95 5138 ms |
| Error cards | 0 |

Span misses: `G6` ("The reason why I am late is because the train was delayed") and `G10`
("I have a doubt about this requirement"). Both were flagged, but the reported span was wider
than the annotated one, so the string was not accepted as a tight boundary.

## What this does not prove

- One machine, one provider (`pi`), one model, 24 samples. Not a general accuracy claim.
- The four context samples were also correct in isolation, so they do not test context handling.
- Latency includes a loaded machine with several other pi harnesses resident.

## Settings exercised

`Max notes per message` was changed from 3 to 2 in the real settings screen, then a message
with three known errors was sent. The card came back with two notes (`I has went`, `buyed`),
which proves the setting reaches the daemon and the prompt.

The captures from these runs stay local: `verification/evidence/` holds the screenshots
(wide, narrow, dark, and the settings screen with the change applied) and the small
`result.json` from each run is committed beside them in the tree. Re-run the verification
skill to regenerate the images.
