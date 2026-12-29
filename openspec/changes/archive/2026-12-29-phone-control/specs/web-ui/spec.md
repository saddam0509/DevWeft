## ADDED Requirements

### Requirement: Installable web app with an offline shell only
The web UI SHALL ship a web app manifest and a service worker that caches only the built app shell. The service worker SHALL never cache or serve `/v1/` responses, and the CSP SHALL allow only same-origin manifest and worker sources (ADR-046, ADR-019; DW-003).

#### Scenario: API never served from cache
- **WHEN** the service worker handles a request under `/v1/`
- **THEN** it passes the request to the network and stores nothing

#### Scenario: New build replaces the shell
- **WHEN** a new build's service worker activates
- **THEN** the old shell cache is deleted

### Requirement: Phone settings for install, passkey and notifications
On a remote session the web UI SHALL offer install help, passkey registration and a notifications opt-in, and SHALL say when the browser does not support one of them instead of failing silently (ADR-046; DW-003, DW-019).

#### Scenario: Unsupported push explained
- **WHEN** the browser has no Push API (for example iOS Safari outside the home-screen app)
- **THEN** the notifications setting says to install the app to the home screen first, and no subscription is attempted

### Requirement: Live session key bar on phones
At phone width the live agent session view SHALL show a key bar with Esc, Tab, Ctrl-C, arrow keys and Enter that sends those keys through the session input route (ADR-046, ADR-044; DW-003).

#### Scenario: Ctrl-C from the key bar
- **WHEN** a person on a phone taps Ctrl-C on the key bar of a live session
- **THEN** the session input route receives the Ctrl-C sequence for that session
