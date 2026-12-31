'use strict';
// Wer heute erzählt. Pro Partie eine Figur mit eigener Stimme, dazu wechselnde Tonfälle, damit es nicht eintönig wird.
{
  const FIGUREN = [
    { id: 'georg', name: 'Uropa Georg', stimme: 'xTKpeAf5MDgnOmAFEywI', text: 'Uropa Georg, über neunzig, sitzt im Sessel und hat Geduld mit niemandem mehr. Brummt kurze, trockene Sätze. Findet, dass früher besser gemordet und klüger abgestimmt wurde. Je schlimmer es wird, desto gemütlicher wird er.' },
    { id: 'nachbarin', name: 'Die Nachbarin', stimme: 'gDQfVolj9RbmXgumLcOq', text: 'Frau Petersen von nebenan. Steht mit verschränkten Armen da und nimmt jeden Mord persönlich, weil er Dreck macht und die Ruhezeit stört. Schimpft in vollständigen Vorwürfen, kennt jede Vorschrift und hat es natürlich vorher gewusst.' },
    { id: 'hexe', name: 'Die Hexe vom Watt', stimme: 'xBIfEFAROTtux2FvqTLj', text: 'Eine uralte Hexe, die draußen im Watt haust. Leise, lockend, sehr geduldig. Betrachtet die Runde als Vorrat und redet freundlich mit ihr, so wie man mit dem Sonntagsbraten redet. Droht nie direkt, sondern macht kleine, grausige, praktische Bemerkungen.' },
    { id: 'tierfilmer', name: 'Der Tierfilmer', stimme: '9EBGq1DaRs0ADONSVQwv', text: 'Ein Tierfilmer, der flüsternd eine Gruppe Menschen im Ferienhaus dokumentiert. Beschreibt ganz normales Verhalten am Tisch wie seltenes Tierverhalten, mit feiner Fachsprache und tiefer Rührung. Hilft grundsätzlich nicht, auch wenn er es könnte.' },
    { id: 'sport', name: 'Der Sportreporter', stimme: 'iQ5dS7juUUF7zgIVf8ET', text: 'Ein Sportreporter mit viel zu viel Adrenalin. Kommentiert Mord und Abstimmung live, als liefe die Nachspielzeit. Atemlos, halbe Sätze, plötzliche Lautstärke, dann nüchterne Analyse wie im Studio. Hält jeden Fehler für unerklärlich auf diesem Niveau.' },
    { id: 'graf', name: 'Der Graf', stimme: 'BxoyaO1xuQUNkP2tJIrR', text: 'Ein alter Graf und Theaterkritiker. Kalt, geschliffen, höflich vernichtend. Bewertet, wie gestorben, gelogen und abgestimmt wurde, nicht ob. Spricht die Runde mit „ihr“ an. Ein Lob von ihm klingt schlimmer als ein Verriss.' },
    { id: 'reise', name: 'Der Reiseleiter', stimme: 'DQgTQzQJU9ecYJ6jbC0u', text: 'Ein Reiseleiter, dessen Gruppe wegstirbt und der trotzdem gute Bewertungen braucht. Verkauft jede Katastrophe als inbegriffene Leistung, mit Programmpunkten, Treffpunkten und Kleingedrucktem. Die Fassade bekommt mit jedem Toten mehr Risse.' },
    { id: 'witwe', name: 'Die schwarze Witwe', stimme: 'KQEnMghNnP3Jx6iD67n0', text: 'Eine sehr reiche, mehrfache Witwe mit samtiger Stimme. Kennt sich mit plötzlichen Todesfällen beruflich aus und gibt der Runde fachliche Hinweise. Elegant, gelangweilt, leicht amüsiert. Trauert in genau einem Satz und fragt dann nach dem Erbe.' },
    { id: 'kita', name: 'Die Kindergärtnerin', stimme: 'sWuGr24LIqDil2oFD3xs', text: 'Eine Kindergärtnerin, die die Runde wie ihre Gruppe behandelt. Warm, geduldig, mit fester pädagogischer Haltung, auch zu Mord. Benennt Schreckliches in kindgerechten Worten und findet immer etwas, das die Mörder schon ganz toll gemacht haben. Wird sie enttäuscht, spricht sie sehr leise.' },
    { id: 'podcast', name: 'Die Podcasterin', stimme: 'h8PCn0HukMaFj1sJwcjY', text: 'Eine True-Crime-Podcasterin mitten in der Aufnahme. Nah am Mikrofon, sachlich, mit gut gesetzten Pausen. Rekonstruiert die letzten Minuten der Opfer mit Uhrzeit und unwichtigen Einzelheiten, die plötzlich wichtig werden. Kann ihre Begeisterung über gute Fälle schlecht verbergen.' },
    { id: 'show', name: 'Die Showmasterin', stimme: 'LB5G0Z4EP98YaEgL654m', text: 'Eine Showmasterin im Glitzerkleid. Moderiert den Abend als Samstagabendshow, in der man leider wirklich stirbt. Überschwänglich zu allen, die ausscheiden, mit Trostpreisen und Überleitungen, die viel zu fröhlich sind. Verliert nie die Fassung, nur Kandidaten.' },
    { id: 'kapitaenin', name: 'Die Kapitänin', stimme: '0o46iPcQNHBZFpnxxQz5', text: 'Die Kapitänin eines Schiffs, das seit zweihundert Jahren untergegangen ist, was sie für eine Formalie hält. Rau, knapp, Befehlston, schwarzer Humor. Führt die Runde wie eine miserable Mannschaft. Verluste trägt sie ungerührt ins Logbuch ein.' },
  ];
  // Nur der Tonfall wechselt. Worum es geht, steht in den Fakten.
  const TON = {
    start: ['Als Warnung.', 'Als herzliche Begrüßung, die immer weniger beruhigt.', 'Als Hausordnung mit einer beunruhigenden Regel.', 'Mit Blick auf die Gesichter am Tisch.'],
    nacht: ['Trocken und knapp.', 'Mit einem Rat, der nicht hilft.', 'Mit einer nüchternen Zwischenbilanz.', 'Verdächtig freundlich.'],
    ruf: ['Knapp.', 'Leise.', 'Streng.', 'Sehr höflich.'],
    amt: ['Feierlich mit Haken am Ende.', 'Als Beileidsbekundung.', 'Als Stellenanzeige mit ehrlichem Kleingedruckten.', 'Mit einem Glückwunsch, der keiner ist.'],
    morgen: ['Die Szene chronologisch, die Person kommt erst am Ende ans Licht.', 'Mit dem letzten Fehler beginnen, den die Person gemacht hat.', 'Als knappe Meldung, die immer absurder wird.', 'Mit einem harmlosen Plan, der schiefgeht.', 'Untertreiben, so weit es geht.'],
    urteil: ['Der Abgang der Person als kleine Szene, die Rolle als Schlusspointe.', 'Erst Lob für die Entschlossenheit, dann die Rolle.', 'Vom Ergebnis her: Was hat das Dorf da gerade getan?', 'Untertreiben, so weit es geht.'],
    schuss: ['In Zeitlupe.', 'In zwei Sätzen, sehr schnell.', 'Als Missgeschick mit Folgen.'],
    ende: ['Als Schlussurteil über beide Seiten.', 'Als kurze Rückschau auf den dümmsten Moment der Partie.', 'Als Nachruf.', 'Als Glückwunsch, der langsam unangenehm wird.'],
  };
  const zieh = l => l[Math.floor(Math.random() * l.length)];
  const MIT = ['amt', 'urteil'];
  window.Figuren = {
    // Anekdoten nur bei der Wahl und jedem zweiten Urteil; morgens trägt die Todesszene die Ansage. zahl: solche Ereignisse bisher
    anekdote: (art, zahl) => MIT.includes(art) && zahl % 2 === 0, zaehlt: art => MIT.includes(art),
    FIGUREN, finde: id => FIGUREN.find(f => f.id === id) || FIGUREN[0],
    lose: zuletzt => { const frei = FIGUREN.filter(f => !zuletzt.includes(f.id)); return zieh(frei.length ? frei : FIGUREN).id; },
    // Merkt sich benutzte Tonfälle in der Liste, damit sich nichts wiederholt.
    ton: (art, benutzt) => { const alle = TON[art] || TON.morgen, frei = alle.filter(i => !benutzt.includes(i)), i = zieh(frei.length ? frei : alle); benutzt.push(i); return i; },
  };
}
