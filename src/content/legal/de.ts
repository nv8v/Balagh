import type { LegalContent } from "./types";

const content: LegalContent = {
  draftNotice:
    "Entwurf, der noch von einer qualifizierten Rechtsanwältin oder einem Rechtsanwalt geprüft werden muss. Der Text beschreibt, wie Balagh tatsächlich funktioniert, ist aber rechtlich noch nicht endgültig.",
  contentsLabel: "Inhalt",
  privacy: {
    title: "Datenschutzerklärung",
    intro:
      "Balagh erhebt nur, was für die Bearbeitung Ihrer Meldungen nötig ist. Nichts, was Sie identifiziert, wird öffentlich angezeigt. Diese Seite erklärt in einfacher Sprache, welche Daten verarbeitet werden, warum, wie lange und welche Rechte Sie haben.",
    sections: [
      {
        id: "controller",
        title: "Wer verantwortlich ist",
        paragraphs: [
          "Verantwortlich für die Verarbeitung ist die Verwaltung, die Balagh betreibt: [Name und Anschrift der Verwaltung — noch zu ergänzen]. Fragen zu Ihren Daten richten Sie an [Kontaktadresse für Datenschutz — noch zu ergänzen].",
          "Die Verarbeitung unterliegt dem marokkanischen Gesetz 09-08 zum Schutz natürlicher Personen bei der Verarbeitung personenbezogener Daten und der Aufsicht der CNDP. Nummer der CNDP-Erklärung oder -Genehmigung: [noch zu ergänzen].",
        ],
      },
      {
        id: "collect",
        title: "Was wir erheben",
        paragraphs: ["Wir verarbeiten nur:"],
        items: [
          "Ihre E-Mail-Adresse und, wenn Sie möchten, den Namen, den Sie bei der Registrierung angeben;",
          "Ihre bevorzugte Sprache und ob Sie Status-E-Mails erhalten möchten;",
          "den Inhalt Ihrer Meldungen: Kategorie, Beschreibung, optionale Adresse, Standort und Fotos;",
          "technische und Sicherheitsprotokolle (IP-Adresse, Browser, Datum) zum Schutz des Dienstes.",
        ],
      },
      {
        id: "purposes",
        title: "Wofür wir sie nutzen",
        paragraphs: [
          "Ihre Daten dienen dazu, das Problem an die zuständige städtische Stelle weiterzuleiten, Sie über den Fortschritt zu informieren, Doppelmeldungen und Missbrauch zu verhindern und den Dienst sicher zu halten. Sie werden nie verkauft und nie für Werbung genutzt.",
          "Vorgeschlagene Rechtsgrundlage: die Wahrnehmung einer Aufgabe im öffentlichen Interesse für die Bearbeitung der Meldungen, Ihre Einwilligung für freiwillige Angaben (Name, Fotos, GPS-Position) und das berechtigte Interesse für die Sicherheit. Diese Grundlagen müssen juristisch bestätigt werden.",
        ],
      },
      {
        id: "public",
        title: "Was öffentlich ist",
        paragraphs: [
          "Die öffentliche Karte zeigt die Referenz der Meldung, ihre Kategorie, ihren Status, den Stadtbezirk, das Datum, die Fotos und einen absichtlich ungenauen Standort (um 15 bis 35 Meter verschoben).",
          "Ihr Name, Ihre E-Mail-Adresse, die Beschreibung und die eingegebene Adresse sind nie öffentlich. Abgelehnte oder vom Personal ausgeblendete Meldungen erscheinen nicht auf der Karte.",
        ],
      },
      {
        id: "photos-location",
        title: "Fotos und Standort",
        paragraphs: [
          "Fotos werden mit der Kamera Ihres Telefons aufgenommen. Vor dem Hochladen werden sie verkleinert und ihre Metadaten (EXIF, einschließlich GPS-Position und Gerätemodell) entfernt. Fotografieren Sie möglichst keine Gesichter oder Kennzeichen.",
          "Ihre Position wird nur abgefragt, wenn Sie auf „Meinen Standort verwenden“ tippen. Sie dient nur dazu, die Markierung für diese Meldung zu setzen; Sie können sie verschieben oder von Hand setzen. Den genauen Standort sieht nur das Personal, das die Meldung bearbeitet.",
        ],
      },
      {
        id: "staff-access",
        title: "Wer Ihre Angaben sieht",
        paragraphs: [
          "Mitarbeitende sehen nur die Meldungen ihrer Abteilung und dazu den Namen im Konto der meldenden Person. Administratorinnen und Administratoren sehen alle Meldungen und die Kontenliste (einschließlich E-Mail-Adressen), um Zugänge zu verwalten.",
          "Der Zugang des Personals ist durch eine Zwei-Schritt-Verifizierung geschützt, und jede sensible Aktion wird in einem Prüfprotokoll erfasst.",
        ],
      },
      {
        id: "publication",
        title: "Veröffentlichungsregeln für das Personal",
        paragraphs: [
          "Das Personal darf den Status einer Meldung und an die meldende Person gerichtete Notizen veröffentlichen. Als „intern“ markierte Notizen sieht nur das Personal.",
          "Eine Meldung wird auf der öffentlichen Karte ausgeblendet, wenn Foto oder Text eine erkennbare Person, ein Kennzeichen, das Innere einer Wohnung, personenbezogene Daten, beleidigende Inhalte oder einen sicherheitsrelevanten Ort zeigen oder wenn die meldende Person darum bittet.",
          "Die Entscheidung trifft die oder der Mitarbeitende der zuständigen Abteilung oder eine Administratorin bzw. ein Administrator. Bei Uneinigkeit entscheidet die Administration. Eine abgelehnte Meldung wird nie veröffentlicht.",
        ],
      },
      {
        id: "emails",
        title: "E-Mails",
        paragraphs: [
          "Wir senden die E-Mails, die Ihr Konto braucht (Bestätigung, Anmeldelink, Passwort zurücksetzen) und, wenn Sie zustimmen, eine E-Mail bei jeder Statusänderung Ihrer Meldungen. Diese E-Mails enthalten nie den genauen Standort oder interne Notizen.",
          "Sie können Status-E-Mails in den Einstellungen oder über den Abmeldelink in jeder E-Mail abbestellen.",
        ],
      },
      {
        id: "storage",
        title: "Speicherung in Ihrem Browser",
        paragraphs: ["Balagh verwendet keine Werbe-Cookies und keine Reichweitenmessung. Im Browser wird nur Folgendes gespeichert:"],
        items: [
          "balagh.theme: Ihre Darstellungswahl (Aïn Diab Hell oder Dunkel);",
          "balagh.lang: die gewählte Sprache;",
          "balagh.help.report: dass Sie die Hilfekarte im Meldeformular geschlossen haben;",
          "balagh.intro (nur für die Sitzung): dass Sie die Begrüßungsanimation gesehen haben;",
          "sb-…-auth-token: Ihre Supabase-Anmeldesitzung, die beim Abmelden gelöscht wird.",
          "Wenn die Bot-Prüfung Cloudflare Turnstile aktiviert ist, kann Cloudflare technische Daten speichern, die für diese Prüfung nötig sind.",
        ],
      },
      {
        id: "processors",
        title: "Dienstleister und Übermittlungen",
        paragraphs: [
          "Balagh nutzt technische Dienstleister: Supabase (Datenbank, Anmeldung, Fotospeicher), den Webhost, einen E-Mail-Versanddienst und, falls aktiviert, ein Fehlerüberwachungs-Tool, das so eingestellt ist, dass es keine personenbezogenen Daten erhält.",
          "Einige dieser Dienstleister befinden sich außerhalb Marokkos. Diese Übermittlungen bedürfen der Genehmigung der CNDP und vertraglicher Vertraulichkeitszusagen.",
        ],
      },
      {
        id: "security",
        title: "Sicherheit und Speicherdauer",
        paragraphs: [
          "Verbindungen sind verschlüsselt (HTTPS), Fotos liegen in einem privaten Speicher und jedes Konto erreicht nur, was es betrifft. Die Speicherfristen stehen in der Tabelle unten.",
        ],
      },
      {
        id: "rights",
        title: "Ihre Rechte",
        paragraphs: [
          "Nach dem Gesetz 09-08 haben Sie ein Recht auf Auskunft, Berichtigung und Widerspruch. In den Einstellungen können Sie Ihre Daten herunterladen (JSON-Datei) und Ihr Konto löschen.",
          "Wenn Sie Ihr Konto löschen, bleiben Ihre öffentlichen Meldungen im öffentlichen Interesse sichtbar, aber die Verbindung zu Ihnen wird dauerhaft entfernt. Sie können sich auch an die CNDP wenden (www.cndp.ma).",
        ],
      },
      {
        id: "changes",
        title: "Änderungen",
        paragraphs: [
          "Wir aktualisieren diese Seite, wenn sich der Dienst ändert. Das Datum der letzten Aktualisierung steht oben. Wesentliche Änderungen werden in der App angekündigt.",
        ],
      },
    ],
  },
  terms: {
    title: "Nutzungsbedingungen",
    intro: "Mit der Nutzung von Balagh akzeptieren Sie diese einfachen Regeln, die den Dienst für alle nützlich halten.",
    sections: [
      {
        id: "purpose",
        title: "Zweck des Dienstes",
        paragraphs: [
          "Mit Balagh melden Einwohnerinnen und Einwohner Probleme im öffentlichen Raum von Casablanca und verfolgen ihre Bearbeitung. Es ist kein Notdienst: Ist jemand in Gefahr, rufen Sie 19 (Polizei), 15 (Zivilschutz) oder 177 (Königliche Gendarmerie) an.",
        ],
      },
      {
        id: "account",
        title: "Ihr Konto",
        paragraphs: [
          "Verwenden Sie eine gültige E-Mail-Adresse und halten Sie Ihr Passwort geheim. Sie sind für die Meldungen aus Ihrem Konto verantwortlich. Ein Konto pro Person.",
        ],
      },
      {
        id: "content",
        title: "Zulässige Meldungen",
        paragraphs: ["Beschreiben Sie echte Probleme zutreffend. Nicht erlaubt sind:"],
        items: [
          "personenbezogene Daten (Namen, Telefonnummern, Kennzeichen) in der Beschreibung;",
          "Fotos erkennbarer Personen oder des Inneren einer Wohnung;",
          "Beleidigungen, Drohungen, diskriminierende oder werbliche Inhalte;",
          "falsche Meldungen oder wiederholte Meldungen desselben Problems.",
        ],
      },
      {
        id: "privacy",
        title: "Datenschutz",
        paragraphs: ["Ihr Name ist nie öffentlich. Wie Ihre Daten verarbeitet werden, beschreibt die Datenschutzerklärung, die Teil dieser Bedingungen ist."],
      },
      {
        id: "moderation",
        title: "Moderation",
        paragraphs: [
          "Das städtische Personal kann eine Meldung mit Begründung ablehnen, sie auf der öffentlichen Karte ausblenden oder ein Konto sperren, das gegen diese Regeln verstößt. Eine Ablehnung ist endgültig.",
        ],
      },
      {
        id: "licence",
        title: "Nutzung Ihrer Inhalte",
        paragraphs: [
          "Mit dem Absenden einer Meldung erlauben Sie der Verwaltung, Kategorie, Status, Fotos und ungefähren Standort im Rahmen des öffentlichen Dienstes zu nutzen und zu veröffentlichen. Sie bestätigen, dass Sie diese Fotos teilen dürfen.",
        ],
      },
      {
        id: "availability",
        title: "Verfügbarkeit",
        paragraphs: [
          "Der Dienst wird ohne Gewähr bereitgestellt. Bearbeitungszeiten hängen von den zuständigen Abteilungen ab und sind nicht garantiert. Für Wartungsarbeiten kann der Dienst unterbrochen werden.",
        ],
      },
      {
        id: "closing",
        title: "Konto schließen",
        paragraphs: ["Sie können Ihr Konto jederzeit in den Einstellungen löschen. Ihre öffentlichen Meldungen bleiben ohne Verbindung zu Ihnen sichtbar."],
      },
      {
        id: "law",
        title: "Anwendbares Recht",
        paragraphs: ["Für diese Bedingungen gilt marokkanisches Recht. Zuständiges Gericht: [juristisch zu bestätigen]."],
      },
    ],
  },
  retention: {
    title: "Speicherfristen",
    intro: "Vorgeschlagene Fristen, die von der Verwaltung und juristisch bestätigt werden müssen.",
    columns: { data: "Daten", period: "Gespeichert für", note: "Was danach passiert" },
    rows: [
      { id: "account", data: "Konto (E-Mail, Name, Sprache)", period: "Bis das Konto gelöscht wird", note: "Dauerhaft gelöscht; öffentliche Meldungen bleiben ohne Verbindung zu Ihnen." },
      { id: "reports", data: "Meldungen", period: "Als Archiv des öffentlichen Dienstes aufbewahrt", note: "Die Verbindung zur meldenden Person wird beim Löschen des Kontos entfernt." },
      { id: "photos", data: "Fotos", period: "Wie die Meldung", note: "Fotos ohne zugehörige Meldung werden automatisch gelöscht." },
      { id: "history", data: "Verlauf und Notizen", period: "Wie die Meldung", note: "Der Name der Mitarbeiterin oder des Mitarbeiters wird beim Löschen ihres Kontos entfernt." },
      { id: "emails", data: "Einträge zu Status-E-Mails", period: "90 Tage", note: "Gelöscht; sie verhindern nur wiederholte E-Mails." },
      { id: "contact", data: "Nachrichten aus dem Kontaktformular", period: "12 Monate im Postfach", note: "Nicht von Balagh gespeichert; nur ein anonymer Fingerabdruck begrenzt den Versand (24 Stunden)." },
      { id: "security", data: "Sicherheitsprotokolle", period: "400 Tage (mindestens 90)", note: "Automatisch gelöscht." },
      { id: "browser", data: "Browserspeicher", period: "Bis Sie ihn löschen", note: "Die Sitzung wird beim Abmelden gelöscht." },
    ],
  },
};

export default content;
