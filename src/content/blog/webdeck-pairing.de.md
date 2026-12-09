WebDeck macht den Browser eines Handys zum Bedienfeld für deinen PC. Das Designproblem ist, wer die Knöpfe drücken darf: Eine URL im lokalen Netz sollte kein Schlüssel sein.

## Der Ablauf

1. Auf dem PC öffnest du **Connect Device**; der Assistent aktiviert den LAN-Zugriff und zeigt einen Einladungs-QR-Code.
2. Das Handy scannt ihn und schickt automatisch einen vorgeschlagenen Namen.
3. Beide Seiten vergleichen einen sechsstelligen Bestätigungscode.
4. Ein **lokaler** Administrator bestätigt die Anfrage und wählt eine Dauer: temporär (15 Minuten), 30 Tage oder bis zum Widerruf.

Die Einladung zu besitzen gewährt keine Aktionen. Nur wer das Claim-Secret hat und von der passenden Quelladresse kommt, erhält das bestätigte Credential.

## Grenzen und Credentials

Alles ist begrenzt: höchstens 32 Einladungen und 32 offene Anfragen, zwei Anfragen pro Quelle, eine Lebensdauer von zwei Minuten, Rate Limits und genau ein Gewinner, wenn mehrere Claims um dieselbe Einladung konkurrieren. Credentials werden zufällig erzeugt, als SHA-256-Hashes gespeichert und nur über den Claim-Endpunkt ausgeliefert, der mit dem Secret authentifiziert wird. Echtzeit-Events enthalten keine Secrets.

## Fähigkeitsbasierte Berechtigungen

Jedes Gerät bekommt ein Profil: *View Only*, *Control My Deck*, *Full Controller* oder *Custom*. Berechtigungen gelten pro Fähigkeit (Lesen, Eingabe, Audio, Fenster, Energie, Skripte, Netzwerk und Plugins) und werden bei jedem Befehl geprüft, auch bei Aktionen, die in einem Workflow verschachtelt sind. Ein empfohlenes Profil ändert nie von sich aus eine bestehende Berechtigung, und das Erweitern von Berechtigungen fügt nur das Hinzugefügte hinzu, ohne den Ablaufzeitpunkt anzutasten.

## Widerrufen

Ein Widerruf blockiert den nächsten Befehl, ob HTTP oder Echtzeit, selbst wenn der Socket noch offen ist; aktive Sockets werden zusätzlich geschlossen, und ein Heartbeat alle fünf Sekunden erkennt Abläufe und Änderungen durch andere Prozesse. Nichts wird automatisch wiederholt: Nach dem Wiederherstellen muss das Gerät seine Aktion erneut ausführen.

## Ausprobieren

Aus den Quellen, dann `http://127.0.0.1:5000` öffnen:

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Für ein 8 × 4 Demo-Deck mit simulierten Desktop-Effekten führe `node tools/demo/run.mjs` aus.

## Was es nicht verspricht

HTTP im LAN eignet sich nur für vertrauenswürdige Netzwerke; wenn Verschlüsselung nötig ist, muss HTTPS separat bereitgestellt werden. Es gibt kein Internet-Relay und kein automatisches Port-Forwarding.
