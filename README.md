# Taschengeld

Private Taschengeldverwaltung fürs Heimnetz. Ein Container mit Node.js 24 und SQLite, ohne externe Dienste. Namen, Geburtstage und Buchungen liegen im Docker-Volume `daten`.

## Installation unter Ubuntu

Vorausgesetzt sind Docker mit Compose v2 und Git-Zugriff auf dieses Repository.

```sh
git clone https://github.com/coveur-codex/taschengeld.git
cd taschengeld
docker compose up -d --build
```

Auf Android im WLAN oder über den bestehenden VPN-Zugang `http://IP-DER-UBUNTU-VM:8181` öffnen. Über das Chrome-Menü lässt sich eine Verknüpfung zum Startbildschirm hinzufügen.

**Zugriff** Ohne Konfiguration kann jeder mit Netzwerkzugriff auf Port 8181 alle Daten lesen und ändern. Nur im vertrauenswürdigen Heimnetz betreiben und keine Portweiterleitung ins Internet einrichten. Für ein Passwort vor dem Start eine Datei `.env` neben `compose.yaml` anlegen. Beispiel mit zufällig erzeugtem Passwort bei der Erstinstallation:

```sh
(umask 077 && set -C && echo "PASSWORD=$(openssl rand -hex 12)" > .env)
cat .env
```

Benutzername `admin`. HTTP Basic Auth verschlüsselt die Verbindung nicht. Für ungeschützte Netze VPN oder HTTPS einsetzen. Bei Portkonflikten in der Datei eine eigene Zeile mit `PORT=8182` ergänzen. Nach Änderungen `docker compose up -d` ausführen.

## Erste Buchungen

1. Über **Kind hinzufügen** Name und Geburtsdatum eingeben. Den Anfangssaldo einschließlich heute eintragen, z. B. 6,00 bei sechs Euro Rückstand, 0 bei vollständiger Auszahlung oder -4 bei vier Euro Vorschuss.
2. Ab dem nächsten Samstag zählt das Alter am jeweiligen Samstag in Berlin. Mit sechs Jahren gibt es 0,50 € pro Woche, pro Geburtstag 0,50 € mehr. Vor dem sechsten Geburtstag gibt es keine Gutschrift. Beim Abruf werden fehlende Wochen automatisch nachgetragen, auch nach Serverausfällen.
3. **Auszahlen** erfasst den tatsächlich übergebenen Betrag. Bei 6 € offen bleiben nach 5 € noch 1 € offen. Nach 10 € werden 4 € Vorschuss mit künftigen Wochen verrechnet. **Alle auszahlen** begleicht nur positive Salden.
4. Über **Saldo ändern** den gewünschten neuen Stand eingeben. Die Differenz erscheint als Korrektur im **Verlauf**. Dort lassen sich Buchungen nach Kind filtern und für die Notiz aufklappen.

Die Wochenenderinnerung wird separat in ChatGPT eingerichtet. Die App verschickt keine Nachrichten.

## Update

Im selben Verzeichnis ausführen, damit Compose das bisherige Volume verwendet.

```sh
git pull --ff-only
docker compose up -d --build
```

## Sicherung und Wiederherstellung

Vor Updates eine Kopie außerhalb des Projekts sichern. Die Datei enthält persönliche Daten. Kein `docker compose down -v` verwenden, da dies das Datenvolume löscht.

```sh
docker compose stop taschengeld
docker compose cp taschengeld:/data/taschengeld.sqlite "../taschengeld-$(date +%F-%H%M%S).sqlite"
docker compose start taschengeld
```

Zur Wiederherstellung zuerst den aktuellen Stand sichern. Dann den Dateinamen ersetzen. Der folgende Befehl überschreibt die Datenbank.

```sh
docker compose stop taschengeld
docker compose run --rm -T taschengeld sh -c 'cat > /data/taschengeld.sqlite' < ../SICHERUNG.sqlite
docker compose start taschengeld
```

## Tests

Mit Node.js 24 im Projektverzeichnis `node ledger.test.mjs` ausführen. Tests verwenden ausschließlich Datenbanken im Arbeitsspeicher.
