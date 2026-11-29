WebDeck turns a phone's browser into a control panel for your PC. The design problem is who gets to press the buttons: a URL on the local network shouldn't be a key.

## The flow

1. On the PC you open **Connect Device**; the wizard enables LAN access and shows an invitation QR.
2. The phone scans it and automatically sends a suggested name.
3. Both sides compare a six-digit verification code.
4. A **local** administrator approves the request and picks a duration: temporary (15 minutes), 30 days or until revoked.

Holding the invitation grants no actions. Only whoever has the claim secret and arrives from the matching source address can receive the approved credential.

## Limits and credentials

Everything is bounded: at most 32 invitations and 32 pending requests, two requests per source, a two-minute lifetime, rate limits, and a single winner when several claims compete for the same invitation. Credentials are randomly generated, stored as SHA-256 hashes and delivered only through the claim endpoint authenticated with the secret. Realtime events carry no secrets.

## Capability-based permissions

Each device gets a profile: *View Only*, *Control My Deck*, *Full Controller* or *Custom*. Permissions are per capability (read, input, audio, windows, power, scripts, network and plugins) and are checked on every command, including actions nested inside a workflow. A recommended profile never changes an existing grant on its own, and widening permissions only adds what was requested without touching the expiry.

## Revoking

Revoking blocks the next command, HTTP or realtime, even if the socket is still open; active sockets are also closed, and a five-second heartbeat detects expiries and changes made by other processes. Nothing is retried automatically: after recovering, the device must repeat its action.

## Try it

From source, then open `http://127.0.0.1:5000`:

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

For an 8 × 4 demo deck with simulated desktop effects, run `node tools/demo/run.mjs`.

## What it doesn't promise

HTTP over the LAN is only suitable for trusted networks; if you need encryption, HTTPS has to be deployed separately. There is no internet relay and no automatic port forwarding.
