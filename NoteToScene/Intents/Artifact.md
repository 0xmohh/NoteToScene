# Artifact

A private claude.ai artifact of the lesson that a Claude voice teaches live. "Play the narrated lesson" reads every hook and teaching line while the 3D scenes follow the voice. "Play" runs it silently.

## Ideal State

- `artifact.html` was built by `build.ts artifact` from the checked `scenes.js` and `teach.js`, and all of its scripts parse.
- It was opened once in a local browser in silent mode: the start card shows, Play starts the timeline, and there are no console errors other than a missing favicon.
- The artifact is created, then declares exactly `{"tts": {}}`, and the person gets the link. It is described as created, private to them.
- The reply says where the voice works (claude.ai or the desktop app in Chromium browsers) and that the voice itself was not heard in testing.

## Anti-criteria

- Never declares a capability the page does not use, and never changes who can see the artifact.
- Never says the artifact was published or shared.
- Never presents the narrated length as the silent length.

## Tool contract

```bash
bun ~/.claude/skills/NoteToScene/Tools/build.ts artifact --project ~/NoteToSceneProjects/<slug> --title "<Module title>"
cp ~/NoteToSceneProjects/<slug>/artifact.html <a folder inside the session's working directory>/index.html
```
Then `publish_files` with that `index.html` (new artifact: `title` and `icon` "play"; update: `slug` and `base_version`), and `declare_capabilities` with `{"tts": {}}` and the returned version. The client attaches only files inside the session's working directory, so copy the file there first. To preview, serve it over http: Playwright refuses `file://`.

## Output format

The link, what the two buttons do, the narrated and silent lengths, and where the voice works.
