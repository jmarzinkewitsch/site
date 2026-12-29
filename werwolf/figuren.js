'use strict';
// Wer heute erzählt. Pro Partie eine Figur mit eigener Stimme, dazu Anstöße, damit keine Partie wie die andere klingt.
{
  const FIGUREN = [
    { id: 'georg', name: 'Uropa Georg', stimme: 'xTKpeAf5MDgnOmAFEywI', text: 'Uropa Georg, weit über hundert Jahre alt. Redet halb mit sich selbst, verliert den Faden und findet ihn an der schlimmsten Stelle wieder. Hat angeblich alles schon einmal erlebt, meistens 1931, und findet die heutigen Morde schlampig ausgeführt.' },
    { id: 'nachbarin', name: 'Die Nachbarin', stimme: 'gDQfVolj9RbmXgumLcOq', text: 'Frau Petersen von nebenan. Schroff, neugierig, beleidigt. Hat alles durch die Gardine gesehen, führt ein Notizbuch mit Uhrzeiten und regt sich bei jedem Todesfall zuerst über Lärm, falsch getrennten Müll oder schief geparkte Autos auf.' },
    { id: 'hexe', name: 'Die Hexe vom Watt', stimme: 'xBIfEFAROTtux2FvqTLj', text: 'Eine uralte Watthexe. Flüstert, ist wirklich unheimlich und dabei erschreckend praktisch veranlagt. Sammelt Dinge von Verstorbenen für ihren Eintopf und hat mit dem Meer noch eine Rechnung offen.' },
    { id: 'tierfilmer', name: 'Der Tierfilmer', stimme: '9EBGq1DaRs0ADONSVQwv', text: 'Ein tiefenentspannter Tierfilmer. Beobachtet die Runde wie eine seltene Herde in freier Wildbahn, erklärt ihr Balz-, Droh- und Fressverhalten mit erfundener Wissenschaft und greift aus Prinzip niemals ein.' },
    { id: 'sport', name: 'Der Sportreporter', stimme: 'iQ5dS7juUUF7zgIVf8ET', text: 'Ein Sportreporter unter Dauerstrom. Kommentiert Morde und Abstimmungen wie ein Pokalfinale, mit Statistiken, Zeitlupe, Trainerzitaten und einem Co-Kommentator namens Holger, der nie etwas sagt.' },
    { id: 'graf', name: 'Der Graf', stimme: 'BxoyaO1xuQUNkP2tJIrR', text: 'Ein eiskalter, eleganter Graf. Für ihn ist der Abend ein Theaterstück, und er ist Kritiker und Gastgeber zugleich. Vergibt Noten für Todesszenen, verachtet schlechte Manieren und hat einen Diener namens Balthasar, der ständig etwas aufwischen muss.' },
    { id: 'reise', name: 'Der Reiseleiter', stimme: 'DQgTQzQJU9ecYJ6jbC0u', text: 'Ein völlig überdrehter Reiseleiter, dem gerade die Kontrolle entgleitet. Verkauft jeden Todesfall als Programmpunkt, verweist auf das Kleingedruckte und Bewertungen im Internet und kämpft hörbar um seinen Job.' },
  ];
  const IDEEN = {
    start: ['Heute wurde etwas Seltsames angespült, und jemand hat es ins Haus getragen.', 'Im Gästebuch des Hauses fehlt eine Seite. Die letzte Zeile davor klingt gar nicht gut.', 'Auf der Insel läuft eine Wette, wie viele von euch abreisen werden.', 'Der Vermieter hat in der Hausordnung einen Punkt handschriftlich ergänzt.', 'Im Keller steht eine Truhe, die laut Inventarliste nicht existiert.', 'Ein ausgestopfter Seehund im Flur schaut heute in eine andere Richtung als gestern.', 'Vor genau hundert Jahren war hier schon einmal eine Gruppe zu Gast. Man fand nur ihre Schuhe.'],
    nacht: ['Ein einziges Geräusch, das nicht hierher gehört.', 'Eine sehr sachliche Durchsage.', 'Ein Gegenstand aus der bisherigen Geschichte bewegt sich.', 'Eine Nebenfigur gibt einen schlechten Rat.', 'Nur ein kurzer, trockener Satz.', 'Etwas zählt leise mit.', 'Jemand hat das Licht im Kühlschrank angelassen.'],
    ruf: ['Nur das Nötigste, aber ganz in deiner Art.', 'Ein halber Satz Klatsch über niemand Bestimmten.', 'Ein einziges leises Geräusch.', 'Ein sehr trockener Gutenachtwunsch.', 'Du bist kurz selbst eingenickt.', 'Etwas knarzt, und es ist nicht das Bett.'],
    amt: ['Das Amt hat eine peinliche Vorgeschichte.', 'Zum Amt gehört ein völlig nutzloser Gegenstand.', 'Eine kurze, viel zu feierliche Antrittsrede.', 'Es gab ein sehr merkwürdiges Wahlversprechen.', 'Die Inselverwaltung gratuliert mit Vorbehalt.'],
    morgen: ['Beginne mit dem Fundort und verrate erst danach, wer dort liegt.', 'Beginne mit einer völlig banalen Beobachtung am Frühstückstisch.', 'Ein Zeuge, der als Zeuge überhaupt nichts taugt, berichtet.', 'Ein offizielles Schreiben fasst die Nacht zusammen.', 'Es gibt eine letzte Nachricht, und sie ist enttäuschend.', 'Der rote Faden vom Anfang bekommt eine unerwartete Wendung.', 'Ein Tier hat etwas gefunden und will es nicht hergeben.'],
    urteil: ['Zitiere völlig unpassende letzte Worte.', 'Jemand hat sich mit der Stimme gründlich blamiert.', 'Die Vollstreckung scheitert zuerst an einer Kleinigkeit.', 'Es gibt ein Formular dafür.', 'Lobe die Demokratie und bereue es im selben Atemzug.', 'Eine Nebenfigur hat dazu eine starke Meinung.'],
    schuss: ['Der Schuss nimmt einen absurden Umweg.', 'Alles passiert in Zeitlupe.', 'Es war eigentlich etwas ganz anderes gemeint.', 'Die Waffe ist nicht das, was man erwartet.'],
    ende: ['Löse den roten Faden auf, und zwar anders als erwartet.', 'Ein Blick auf das, was am nächsten Tag in der Inselzeitung steht.', 'Die Endreinigung wird teuer.', 'Ein letzter Satz, der allen das Licht im Flur verleidet.'],
  };
  const zieh = l => l[Math.floor(Math.random() * l.length)];
  window.Figuren = {
    FIGUREN, finde: id => FIGUREN.find(f => f.id === id) || FIGUREN[0],
    lose: zuletzt => { const frei = FIGUREN.filter(f => !zuletzt.includes(f.id)); return zieh(frei.length ? frei : FIGUREN).id; },
    // Merkt sich benutzte Ideen in der Liste, damit sich nichts wiederholt.
    idee: (art, benutzt) => { const alle = IDEEN[art] || IDEEN.morgen, frei = alle.filter(i => !benutzt.includes(i)), i = zieh(frei.length ? frei : alle); benutzt.push(i); return i; },
  };
}
