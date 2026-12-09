# Reaktion auf Vorfälle

[English (maßgeblich)](../incident-response.md) · **Deutsch**

Bei Abweichungen gilt der englische Text. Die rechtlichen Schritte (wer wann zu benachrichtigen ist)
entscheidet die Eigentümerin bzw. der Eigentümer mit der Datenschutzstelle der Gemeinde und der
Rechtsberatung; dieses Dokument trifft diese Entscheidung nicht.

## 1. Was ein Vorfall ist

| Stufe | Beispiele | Reaktion innerhalb |
| --- | --- | --- |
| **SEV-1** | Personenbezogene Daten offengelegt oder möglicherweise offengelegt (Namen, E-Mails, genaue Standorte, Fotos der Meldenden); ein Angreifer mit Mitarbeiter- oder Adminzugang; der Service-Role-Schlüssel ist geleakt; die Website zeigt Inhalte, die wir nicht veröffentlicht haben. | Sofort, Tag und Nacht |
| **SEV-2** | Bürgerinnen und Bürger können nicht melden oder sich anmelden; die öffentliche Karte ist ausgefallen; Status-E-Mails an falsche Personen; ein Honeytoken-Alarm. | 1 Stunde |
| **SEV-3** | Eine Funktion defekt, mit Umgehung; langsame Seiten; verspätete E-Mails. | Nächster Arbeitstag |

Im Zweifel die höhere Stufe wählen.

## 2. Rollen

- **Vorfallleitung**: die erste Person aus dem Team, die den Vorfall bestätigt. Entscheidet, koordiniert, führt das Protokoll.
- **Eigentümer**: bei SEV-1 und SEV-2 sofort informiert. Entscheidet über öffentliche Kommunikation und
  die Benachrichtigung von Behörden und Betroffenen.
- **Datenschutzstelle** der Gemeinde: bei jedem SEV-1 mit personenbezogenen Daten sofort informiert.

Die Kontakte stehen in der Eigentümer-Checkliste, nicht in diesem Repository.

## 3. Die ersten 30 Minuten

1. **Protokoll anlegen**: privates Dokument mit Uhrzeiten (UTC), Beobachtungen, Maßnahmen und wer sie ergriff.
2. **Eindämmen, ohne Beweise zu zerstören**:
   - Schlüssel oder Geheimnis geleakt: rotieren (`docs/runbook.md`, „Rotating secrets“).
   - Kompromittiertes Mitarbeiterkonto: Dashboard → Authentication → Benutzer → **Ban**; danach die
     Rolle mit `public.admin_set_role` entziehen (der Audit-Verlauf bleibt erhalten).
   - Missbrauch von bestimmten Adressen: `SECURITY_RESPONDER_MODE=enforce` oder Sperre in Cloudflare.
   - Fehlerhaftes Deployment: die Website zurückrollen (`docs/runbook.md`).
   - Fehlerhafte E-Mails: pausieren (`update private.notification_settings set webhook_url = null;`).
   - **Keine** Logs, Zeilen, Konten oder Dateien löschen; noch kein Backup zurückspielen.
3. **Beweise sichern**: Postgres-, Auth- und Edge-Function-Logs sowie `private.security_audit_logs`
   für den Zeitraum exportieren. Nur im privaten Vorfallordner ablegen.
4. **Bewerten**: welche Daten, wie viele Personen, seit wann, dauert es an?
5. **Informieren**: Eigentümer (und Datenschutzstelle) nur mit Fakten.

## 4. Vorfälle mit personenbezogenen Daten

- Betroffene Datenkategorien und Personen anhand von `docs/data-inventory.md` ermitteln.
- Der Eigentümer entscheidet mit Datenschutzstelle und Rechtsberatung, ob und wann die CNDP
  (Gesetz 09-08) und die Betroffenen benachrichtigt werden und mit welchem Inhalt. Die Entscheidung und
  ihre Gründe ins Protokoll schreiben, auch eine Entscheidung gegen eine Benachrichtigung.
- Während der Untersuchung nie personenbezogene Daten in Chats, Tickets, Fehlertracking oder dieses
  Repository schreiben. Personen über Meldungsreferenz oder Konto-ID bezeichnen.

## 5. Kommunikation

- Hinweis auf der Website: nur was Nutzende brauchen (was nicht geht, was zu tun ist, nächstes Update).
- Nicht über Ursachen, Angreifer oder Zahlen spekulieren, bevor sie bestätigt sind.
- Vorlage: „Seit [Uhrzeit] ist [Funktion] nicht verfügbar. Ihre Meldungen sind sicher / Wir prüfen, ob
  [Daten] betroffen waren. Nächstes Update um [Uhrzeit].“

## 6. Wiederherstellung und Abschluss

1. Die Ursache mit einer normalen, geprüften Änderung beheben (Migration, Funktion, Deployment). Ein
   Backup nur zurückspielen, wenn Daten verloren oder beschädigt sind, und nur auf Entscheidung des Eigentümers.
2. Verfügbarkeit, Fehlertracking und Sicherheitsalarme 24 Stunden lang beobachten.
3. Innerhalb von fünf Arbeitstagen eine Nachbetrachtung ohne Schuldzuweisung schreiben: Zeitverlauf,
   Auswirkung, Ursache, was funktionierte, Maßnahmen mit Verantwortlichen und Terminen. Einen Test oder
   eine Prüfung ergänzen, die es erkannt hätte.
4. Dieses Dokument und das Runbook anpassen, wenn ein Schritt fehlte oder falsch war.
