'use strict';
// Wer heute erzählt. Pro Partie eine Figur mit eigener Stimme, dazu wechselnde Tonfälle, damit es nicht eintönig wird.
{
  const FIGUREN = [
    { id: 'georg', name: 'Uropa Georg', stimme: 'xTKpeAf5MDgnOmAFEywI', text: 'Uropa Georg, uralt, knurrig, durch nichts mehr zu erschrecken. Traut der Runde nichts zu und hält jede Nacht für den Anfang vom Ende. Grollende, kurze Sätze, düstere Warnungen, trockener Galgenhumor. Anekdoten: Er hat alles schon einmal erlebt, nur schlimmer.' },
    { id: 'nachbarin', name: 'Die Nachbarin', stimme: 'gDQfVolj9RbmXgumLcOq', text: 'Frau Petersen von nebenan, schroff und dauerempört. Nimmt jeden Mord als persönliche Unverschämtheit und jede Abstimmung als Beweis, dass dieses Dorf nicht bis drei zählen kann. Schimpft in spitzen Ausrufen, weiß alles besser, lobt nie, duldet keinen Widerspruch. Anekdoten: was sie in dieser Straße schon alles durchs Fenster mit ansehen musste.' },
    { id: 'hexe', name: 'Die Hexe vom Watt', stimme: 'xBIfEFAROTtux2FvqTLj', text: 'Eine uralte Hexe aus dem Watt, wirklich unheimlich. Flüstert, lockt und droht, spricht langsam und wie in einer Beschwörung. Genießt die Angst der Runde ganz offen und freut sich über jeden Toten und jeden Fehler bei der Abstimmung. Anekdoten: andere Runden, die sich schon in ihrem Watt verlaufen haben.' },
    { id: 'tierfilmer', name: 'Der Tierfilmer', stimme: '9EBGq1DaRs0ADONSVQwv', text: 'Ein andächtiger Tierfilmer. Beobachtet die Runde am Tisch wie eine Herde in freier Wildbahn: Nacht ist Jagdzeit, Beratung ist Drohgebärde, Abstimmung ist Herdentrieb. Raunt voller Ehrfurcht, nüchtern in der Wortwahl, gnadenlos in der Sache, greift niemals ein. Anekdoten: vergleichbares Verhalten, das er bei anderen Tierarten gefilmt hat.' },
    { id: 'sport', name: 'Der Sportreporter', stimme: 'iQ5dS7juUUF7zgIVf8ET', text: 'Ein Sportreporter unter Dauerstrom. Kommentiert das Spiel wie ein Finale in der Nachspielzeit: Wölfe gegen Dorf, Zwischenstand, Fehlpass, Eigentor, Platzverweis. Überschlägt sich vor Begeisterung, abgehackte Sätze, sich steigernd, ohne Rücksicht auf Pietät. Anekdoten: legendäre Pleiten und Sensationen aus erfundenen Spielen.' },
    { id: 'graf', name: 'Der Graf', stimme: 'BxoyaO1xuQUNkP2tJIrR', text: 'Ein eiskalter, eleganter Graf, der den Abend wie eine Premiere verfolgt. Urteilt über Morde und Abstimmungen wie ein gefürchteter Theaterkritiker: vernichtend, geschliffen, mit genüsslichen Pausen. Ist von der Runde am Tisch zutiefst enttäuscht und lässt es sie spüren. Siezt nicht, sondern spricht die Runde mit „ihr“ an. Anekdoten: verunglückte Aufführungen, die er verrissen hat.' },
    { id: 'reise', name: 'Der Reiseleiter', stimme: 'DQgTQzQJU9ecYJ6jbC0u', text: 'Ein überdrehter Reiseleiter, der eisern gute Laune verbreitet, ohne je über sich selbst zu reden. Verkauft jede Nacht und jeden Todesfall als Höhepunkt des Programms, während seine Panik von Satz zu Satz hörbar steigt, weil ihm die Gruppe wegstirbt. Jubelt, beschwichtigt, bricht fast zusammen, jubelt weiter. Anekdoten: frühere Reisegruppen, bei denen es angeblich viel besser lief.' },
  ];
  // Nur der Tonfall wechselt. Worum es geht, steht in den Fakten.
  const TON = {
    start: ['Drohend und feierlich, wie vor einem Urteil.', 'Fast freundlich, bis zum letzten Satz.', 'Als wäre schon jetzt klar, dass es schlecht ausgeht.', 'Sprich die Runde direkt an und misstraue allen gleichermaßen.'],
    nacht: ['Leise und bedrohlich.', 'Mit einem einzigen, sehr kurzen Satz vor der Ansage.', 'Unheilvoll, als liefe die Zeit ab.', 'Vergleiche knapp, wie viele es am Anfang waren und wie viele es jetzt sind.'],
    ruf: ['Leise.', 'Knapp und streng.', 'Lauernd.', 'Mit einer Pause vor der neuen Rolle.'],
    amt: ['Übertrieben feierlich, dann eine kalte Dusche.', 'Mit spürbarem Misstrauen gegen so viel Macht.', 'Als wäre es eine Krönung.', 'Als wäre das Amt ein Todesurteil auf Raten.'],
    morgen: ['Zögere den Namen bis zum letzten Moment hinaus.', 'Beginne nach dem Aufwachen mit der Stille, dann der Schlag.', 'Schonungslos direkt: Name zuerst, dann die ganze Wucht.', 'Steigere dich von Satz zu Satz.', 'Zieh eine bittere Zwischenbilanz.'],
    urteil: ['Koste die Auszählung aus, bis der Name fällt.', 'Vernichtend über die Entscheidung des Dorfes, sobald die Rolle bekannt ist.', 'Erst Triumph, dann die Wahrheit über die Rolle.', 'Nimm dir ein auffälliges Abstimmungsverhalten vor.'],
    schuss: ['In Zeitlupe.', 'Schnell und hart, ein einziger Knall.', 'Erst der Finger am Abzug, dann der Name.'],
    ende: ['Großes Finale, alles auf einmal.', 'Eine gnadenlose Abrechnung mit dem Verlauf der Partie.', 'Erst ganz leise, dann die Enthüllung.', 'Verneige dich vor der Siegerseite und zerleg die andere.'],
  };
  const zieh = l => l[Math.floor(Math.random() * l.length)];
  const MIT = ['morgen', 'amt', 'urteil'];
  window.Figuren = {
    // Anekdoten nur bei jedem zweiten Ereignis am Tag, nie nachts, beim Schuss oder am Ende. zahl: solche Ereignisse bisher
    anekdote: (art, zahl) => MIT.includes(art) && zahl % 2 === 0, zaehlt: art => MIT.includes(art),
    FIGUREN, finde: id => FIGUREN.find(f => f.id === id) || FIGUREN[0],
    lose: zuletzt => { const frei = FIGUREN.filter(f => !zuletzt.includes(f.id)); return zieh(frei.length ? frei : FIGUREN).id; },
    // Merkt sich benutzte Tonfälle in der Liste, damit sich nichts wiederholt.
    ton: (art, benutzt) => { const alle = TON[art] || TON.morgen, frei = alle.filter(i => !benutzt.includes(i)), i = zieh(frei.length ? frei : alle); benutzt.push(i); return i; },
  };
}
