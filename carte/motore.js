/*
 * Motore dei form a carte di GGDB (carte/<cliente>.html). Una pagina per cliente: il motore è uno solo.
 * La pagina dà: le carte dentro #tavolo (l'ultima è l'invio), un <li data-k> in #giocate per ogni carta,
 * e sul <form id="f">:
 *   data-modulo   nome del form, va al CRM (POST /api/lead) e nell'oggetto della mail: es. "urugames"
 *   data-analisi  facoltativo, livelli dell'analisi "nome carte prezzo, ...": es. "mirata 2 500, estesa 4 1000"
 *   data-chiedi-nome  facoltativo: il campo nome resta visibile (facoltativo) anche con il token
 * Carte domanda: le scelte (.opt-row, con data-label per il nome del gruppo) o un textarea; senza scelte si scartano
 * (con data-vuota il pulsante dice quel testo, es. "Salta"); data-base = si gioca sempre, anche senza scelte;
 * data-base con data-vuota = giocarla senza scelte vuol dire quel testo, es. "Nessun problema".
 * Carte modulo (data-modulo, data-min, data-max in euro IVA esclusa): pezzi del progetto con prezzo, si giocano o si
 * scartano; data-base = sempre nel progetto. Se ci sono, la pagina può avere #forbice (#tot, #f-min, #f-max, #f-sel)
 * e nella carta finale #riepilogo e #analisi. Senza carte modulo il form raccoglie solo le risposte.
 * Facoltativo #attesa: la rotella a schermo durante l'invio (come in domande.html).
 * Si arriva con ?t=<token del lead> (colonna U "Token form" del CRM). Per le prove si usa il token di PROVA-01.
 */
(function () {
  var tavolo = document.getElementById('tavolo'), form = document.getElementById('f');
  var slotAttiva = document.getElementById('slot-attiva'), slotMazzo = document.getElementById('slot-mazzo'), slotCimitero = document.getElementById('cimitero');
  var bottone = document.getElementById('gioca'), bScarta = document.getElementById('scarta'), stato = document.getElementById('stato');
  var nome = document.getElementById('f-nome'), privacy = document.getElementById('f-privacy');
  var riduci = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var param = new URLSearchParams(location.search);
  var t = (param.get('t') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  // Senza token non sappiamo di chi sono le risposte: il nome diventa obbligatorio.
  // Con il token sappiamo già chi è: il nome non serve, salvo data-chiedi-nome (non sappiamo come si chiama
  // chi risponde): allora resta facoltativo.
  if (t && !form.hasAttribute('data-chiedi-nome')) nome.closest('.field').hidden = true;
  if (!t) {
    nome.required = true; nome.placeholder = 'Obbligatorio';
    nome.setAttribute('aria-describedby', 'err-nome');
  }

  // Dorso delle carte: il marchio, come sulla landing.
  var logo = document.querySelector('.page-head .logo');
  tavolo.querySelectorAll('.pcard-back').forEach(function (b) {
    var l = logo.cloneNode(true); l.removeAttribute('role'); l.removeAttribute('aria-label'); b.appendChild(l);
  });

  var carte = Array.prototype.slice.call(tavolo.querySelectorAll('.carta'));
  var fine = carte[carte.length - 1];
  var domande = carte.slice(0, -1);
  var N = domande.length;
  var slot = {};
  tavolo.querySelectorAll('#giocate li').forEach(function (li) { slot[li.dataset.k] = li; });
  domande.forEach(function (c, i) {
    c.querySelector('.pc-cost').textContent = i + 1;
    c.querySelector('.pc-n').textContent = (i + 1) + '/' + N;
  });

  // ---- Prezzi: stanno solo negli attributi delle carte modulo (data-min, data-max, euro IVA esclusa).
  var moduli = domande.filter(function (c) { return c.hasAttribute('data-modulo'); });
  function modulo(c) { return c.hasAttribute('data-modulo'); }
  // Il punto delle migliaia anche a quattro cifre (toLocaleString in italiano lo mette solo da 10.000).
  function cifra(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function euro(n) { return cifra(n) + ' €'; }
  function forbice(a, b) { return a === b ? euro(a) : cifra(a) + '-' + euro(b); }
  function prezzoDi(c) { return forbice(+c.dataset.min, +c.dataset.max); }
  moduli.forEach(function (c) { var p = c.querySelector('.prezzo'); if (p) p.textContent = prezzoDi(c); });
  function el(id) { return document.getElementById(id); }
  var NOME_FORM = (form.dataset.modulo || '').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'carte';
  var base = moduli.filter(function (c) { return c.hasAttribute('data-base'); });
  var MIN = base.reduce(function (s, c) { return s + +c.dataset.min; }, 0);
  var MAX = moduli.reduce(function (s, c) { return s + +c.dataset.max; }, 0);
  if (el('f-min')) el('f-min').textContent = (base.length ? 'Solo ' + base.map(function (c) { return c.querySelector('.pcard-name').textContent.toLowerCase(); }).join(', ') + ' ' : 'Da ') + euro(MIN);
  if (el('f-max')) el('f-max').textContent = 'Tutte le carte ' + euro(MAX);
  // L'analisi che porta al preventivo definitivo: il livello segue quante carte ci sono nel progetto.
  var ANALISI = (form.dataset.analisi || '').split(',').map(function (x) {
    var p = x.trim().split(/\s+/); return {nome: p[0], fino: +p[1], prezzo: +p[2]};
  }).filter(function (l) { return l.nome && l.fino && l.prezzo; });
  function nelProgetto() { return moduli.filter(function (c) { return giocata[c.dataset.k] || c.hasAttribute('data-base'); }); }
  function aggiornaTotale() {
    if (!moduli.length) return null;
    var dentro = nelProgetto();
    var a = dentro.reduce(function (s, c) { return s + +c.dataset.min; }, 0), b = dentro.reduce(function (s, c) { return s + +c.dataset.max; }, 0);
    if (el('tot')) el('tot').textContent = forbice(a, b);
    var sel = el('f-sel'), giro = MAX - MIN || 1;
    if (sel) {
      sel.style.left = ((a - MIN) / giro * 100).toFixed(1) + '%';
      sel.style.width = Math.max(3, (b - a) / giro * 100).toFixed(1) + '%';
    }
    var nomi = dentro.map(function (c) { return c.querySelector('.pcard-name').textContent; });
    var r = el('riepilogo');
    if (r) {
      r.textContent = '';
      r.appendChild(document.createTextNode((dentro.length === 1 ? '1 carta' : dentro.length + ' carte') + ' nel progetto: '));
      var st = document.createElement('strong'); st.textContent = forbice(a, b) + ' + IVA'; r.appendChild(st);
    }
    var liv = ANALISI.filter(function (l) { return dentro.length <= l.fino; })[0];
    if (el('analisi')) el('analisi').textContent = liv ? 'Il prezzo fisso arriva dopo un\'analisi ' + liv.nome + ' sul tuo caso, ' + euro(liv.prezzo) + ' + IVA: proviamo sulle tue carte cosa regge.' : '';
    return {min: a, max: b, carte: nomi, analisi: liv};
  }

  var giocata = {}, cimitero = [], attiva = domande[0], spedito = false;

  // ---- Gemme. Ogni carta ha la sua gemma: un solido e un colore (rubino, zaffiro, perla, giaietto, smeraldo; la carta
  // finale è una stella d'oro). La gemma è sempre intera e del suo colore: ogni scelta in più la taglia più fine,
  // con più facce e più dettagli. Due scelte danno una gemma finita, più semplice di una con cinque.
  // Il solido è vero: si ruota, si tolgono le facce nascoste e ogni faccia prende la sua luce.
  var NS = 'http://www.w3.org/2000/svg';
  var GEMME = {
    rubino: {solido: 'icosaedro', c: '#E8273C', luce: '#FF4A5C'},
    zaffiro: {solido: 'anello', c: '#2F6BFF', luce: '#4F86FF'},
    perla: {solido: 'perla', c: '#EFE9DA', luce: '#FFF6DE'},
    giaietto: {solido: 'quarzo', c: '#4A3F5C', luce: '#9A86C4'},
    smeraldo: {solido: 'ottaedro', c: '#1FBF6A', luce: '#3EE08A'},
    ametista: {solido: 'ottaedro', c: '#9A5CE0', luce: '#B98CF0'},
    ambra: {solido: 'icosaedro', c: '#E8892A', luce: '#FFA64D'},
    oro: {solido: 'stella', c: '#E8B64A', luce: '#FFD36A'}
  };
  var LUCE = norma([-.5, .7, .6]), META = norma([-.5, .7, 1.6]), INCLINA = .26;
  function norma(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function tono(c, k, w) { // k: luce sul colore, w: quanto va verso il bianco
    return 'rgb(' + c.map(function (v) { return Math.round(Math.min(255, v * k + (255 - v * k) * w)); }).join(',') + ')';
  }
  function rotX(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
  function ruotaY(p, th) { var c = Math.cos(th), s = Math.sin(th); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
  // Normali verso l'esterno: rispetto al centro del solido, o a f.ref (l'anello, che ha un buco, e la sua pietra).
  function chiudi(V, F) {
    var lo = [9, 9, 9], hi = [-9, -9, -9];
    V.forEach(function (v) { for (var k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } });
    var centro = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    F.forEach(function (f) {
      var a = V[f.v[0]], b = V[f.v[1]], c = V[f.v[2]];
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      var n = norma([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
      var cen = [0, 0, 0], q = f.v.length; f.v.forEach(function (j) { cen[0] += V[j][0] / q; cen[1] += V[j][1] / q; cen[2] += V[j][2] / q; });
      var r = f.ref || centro;
      if (n[0] * (cen[0] - r[0]) + n[1] * (cen[1] - r[1]) + n[2] * (cen[2] - r[2]) < 0) n = [-n[0], -n[1], -n[2]];
      f.n = n;
    });
    return {V: V, F: F};
  }
  // Vertici condivisi: lo stesso punto calcolato da due facce diventa un solo vertice.
  function vertici() {
    var V = [], chiavi = {};
    return {V: V, id: function (q) {
      var key = q.map(function (x) { return Math.round(x * 1e4); }).join();
      if (!(key in chiavi)) { chiavi[key] = V.length; V.push(q); }
      return chiavi[key];
    }};
  }
  // Solido a anelli: [raggio, altezza] dall'alto in basso, con le punte sopra e sotto.
  function adAnelli(m, sopra, anelli, sotto) {
    var V = [], F = [], i, k;
    anelli.forEach(function (a) { for (var j = 0; j < m; j++) { var ang = (j + .5) * 2 * Math.PI / m; V.push([a[0] * Math.cos(ang), a[1], a[0] * Math.sin(ang)]); } });
    function v(r, j) { return r * m + j % m; }
    var giu = V.length; V.push([0, sotto, 0]); var su = V.length; V.push([0, sopra, 0]);
    for (i = 0; i < m; i++) {
      F.push({v: [su, v(0, i + 1), v(0, i)]});
      for (k = 0; k < anelli.length - 1; k++) F.push({v: [v(k, i), v(k, i + 1), v(k + 1, i + 1), v(k + 1, i)]});
      F.push({v: [v(anelli.length - 1, i), v(anelli.length - 1, i + 1), giu]});
    }
    return chiudi(V, F);
  }
  function icosaedro() {
    var p = (1 + Math.sqrt(5)) / 2, V = [], F = [], i, j, k;
    [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { V.push([0, a, b * p], [a, b * p, 0], [b * p, 0, a]); }); });
    V = V.map(function (v) { return rotX(v, .55); });
    function d(x, y) { return Math.hypot(V[x][0] - V[y][0], V[x][1] - V[y][1], V[x][2] - V[y][2]); }
    for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) for (k = j + 1; k < 12; k++)
      if (Math.abs(d(i, j) - 2) < .01 && Math.abs(d(j, k) - 2) < .01 && Math.abs(d(i, k) - 2) < .01) F.push({v: [i, j, k]});
    return chiudi(V, F);
  }
  // Ogni triangolo diviso in f×f, gonfiato verso la sfera di 'gonfia' (0 piatto, 1 sfera).
  function geodesica(M, f, gonfia) {
    var R = Math.hypot(M.V[0][0], M.V[0][1], M.V[0][2]), vv = vertici(), F = [];
    function P(a, b, c, i, j) {
      var w = f - i - j, p = [0, 1, 2].map(function (x) { return (a[x] * w + b[x] * i + c[x] * j) / f; });
      var k = (1 - gonfia) + gonfia * R / Math.hypot(p[0], p[1], p[2]);
      return vv.id([p[0] * k, p[1] * k, p[2] * k]);
    }
    M.F.forEach(function (fc) {
      var a = M.V[fc.v[0]], b = M.V[fc.v[1]], c = M.V[fc.v[2]];
      for (var i = 0; i < f; i++) for (var j = 0; j < f - i; j++) {
        F.push({v: [P(a, b, c, i, j), P(a, b, c, i + 1, j), P(a, b, c, i, j + 1)]});
        if (j < f - i - 1) F.push({v: [P(a, b, c, i + 1, j), P(a, b, c, i + 1, j + 1), P(a, b, c, i, j + 1)]});
      }
    });
    return chiudi(vv.V, F);
  }
  // Una punta bassa su ogni faccia: ogni faccia diventa tre o quattro faccette.
  function kis(M, h) {
    var V = M.V.slice(), F = [];
    M.F.forEach(function (f) {
      var c = [0, 0, 0], q = f.v.length;
      f.v.forEach(function (j) { for (var x = 0; x < 3; x++) c[x] += M.V[j][x] / q; });
      var e = Math.hypot(M.V[f.v[0]][0] - c[0], M.V[f.v[0]][1] - c[1], M.V[f.v[0]][2] - c[2]) * h, t = V.length;
      V.push([c[0] + f.n[0] * e, c[1] + f.n[1] * e, c[2] + f.n[2] * e]);
      for (var i = 0; i < q; i++) F.push({v: [t, f.v[i], f.v[(i + 1) % q]]});
    });
    return chiudi(V, F);
  }
  // Anello sfaccettato: m spicchi, k lati del tubo. Al taglio più fine porta una pietra chiara.
  function anello(m, k, pietra) {
    var R = 1, r = .36, V = [], F = [], i, j;
    for (i = 0; i < m; i++) for (j = 0; j < k; j++) {
      var u = 2 * Math.PI * i / m, w = 2 * Math.PI * j / k;
      V.push([(R + r * Math.cos(w)) * Math.cos(u), r * Math.sin(w), (R + r * Math.cos(w)) * Math.sin(u)]);
    }
    for (i = 0; i < m; i++) {
      var um = 2 * Math.PI * (i + .5) / m, ref = [R * Math.cos(um), 0, R * Math.sin(um)];
      for (j = 0; j < k; j++) F.push({v: [i * k + j, ((i + 1) % m) * k + j, ((i + 1) % m) * k + (j + 1) % k, i * k + (j + 1) % k], ref: ref});
    }
    if (pietra) {
      var x0 = R + r - .04, cen = [x0 + .2, 0, 0], b = V.length, q = 6;
      V.push([x0 + .5, 0, 0], [x0 - .06, 0, 0]);
      for (j = 0; j < q; j++) { var a = 2 * Math.PI * (j + .5) / q; V.push([x0 + .2, .26 * Math.cos(a), .26 * Math.sin(a)]); }
      for (j = 0; j < q; j++) {
        var p1 = b + 2 + j, p2 = b + 2 + (j + 1) % q;
        F.push({v: [b, p1, p2], ref: cen, col: '#F4F1EA'}, {v: [b + 1, p2, p1], ref: cen, col: '#F4F1EA'});
      }
    }
    return chiudi(V, F);
  }
  // Un cubo che si arrotonda verso la perla: n tasselli per lato, t quanto è tondo.
  function perla(n, t) {
    var vv = vertici(), F = [];
    function P(p) { var k = (1 - t) + t * 1.22 / Math.hypot(p[0], p[1], p[2]); return vv.id([p[0] * k, p[1] * k, p[2] * k]); }
    [0, 1, 2].forEach(function (ax) { [1, -1].forEach(function (s) {
      for (var a = 0; a < n; a++) for (var b = 0; b < n; b++) {
        F.push({v: [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(function (uv) {
          var p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = -1 + uv[0] * 2 / n; p[(ax + 2) % 3] = -1 + uv[1] * 2 / n; return P(p);
        })});
      }
    }); });
    return chiudi(vv.V, F);
  }
  // Stella a otto punte: un ottaedro con una piramide su ogni faccia, alta s (a .34 è quasi piatta).
  function stella(s) {
    var V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = [], l = 0;
    [1, -1].forEach(function (sx) { [1, -1].forEach(function (sy) { [1, -1].forEach(function (sz) {
      var a = sx > 0 ? 0 : 1, b = sy > 0 ? 2 : 3, c = sz > 0 ? 4 : 5, cima = V.length;
      V.push([sx * s, sy * s, sz * s]);
      F.push({v: [cima, a, b], l: l}, {v: [cima, b, c], l: l}, {v: [cima, c, a], l: l}); l++;
    }); }); });
    V = V.map(function (v) { return rotX(v, .62); });
    return chiudi(V, F);
  }
  // Un cristallo piccolo che spunta dal fianco del quarzo: alto y sull'asse, girato di ang, grande k.
  function cristallo(y, ang, k) {
    var M = adAnelli(6, 1.25, [[.36, .74], [.36, -.4]], -.5);
    function r(p) { return ruotaY(rotX(p, .7), ang); }
    var base = ruotaY([0, y, .36], ang), cen = r([0, .2 * k, 0]);
    M.V = M.V.map(function (v) { var q = r([v[0] * k, v[1] * k + .5 * k, v[2] * k]); return [q[0] + base[0], q[1] + base[1], q[2] + base[2]]; });
    M.F.forEach(function (f) { f.n = r(f.n); f.ref = [cen[0] + base[0], cen[1] + base[1], cen[2] + base[2]]; });
    return M;
  }
  function unisci(lista) {
    var V = [], F = [];
    lista.forEach(function (M) {
      var o = V.length; V.push.apply(V, M.V);
      M.F.forEach(function (f) { F.push({v: f.v.map(function (j) { return j + o; }), n: f.n, ref: f.ref, col: f.col, l: f.l}); });
    });
    return {V: V, F: F};
  }
  // I tagli di ogni solido, dal grezzo (0) al più fine. La stella ne ha uno per carta giocata.
  var SOLIDI = {
    icosaedro: function () { // un dado da venti facce che si sfaccetta
      var ico = icosaedro(), g2 = geodesica(ico, 2, .45);
      return [ico, kis(ico, .22), g2, kis(g2, .18), kis(geodesica(ico, 3, .55), .14)];
    },
    anello: function () { // un anello che si arrotonda e alla fine prende una pietra
      return [anello(6, 3), anello(8, 4), anello(12, 4), anello(16, 5), anello(18, 6, true)];
    },
    perla: function () { return [perla(1, 0), perla(2, .32), perla(3, .56), perla(4, .78), perla(6, .94)]; },
    quarzo: function () { // un cristallo lungo, sdraiato: prende più lati, poi gli crescono accanto altri cristalli
      var uno = adAnelli(6, 1.08, [[.5, .58], [.5, -.46]], -.98);
      var a = cristallo(-.2, .9, .42), b = cristallo(.2, 3.4, .36), c = cristallo(-.5, 2.2, .3);
      return [adAnelli(4, 1.0, [[.5, .5], [.5, -.4]], -.9), uno, unisci([uno, a]), unisci([uno, a, b]),
        unisci([adAnelli(8, 1.1, [[.5, .6], [.5, -.46]], -.98), a, b, c])];
    },
    ottaedro: function () { // da ottaedro a gemma tagliata, con cintura e corona
      return [
        adAnelli(4, .95, [[1, 0]], -.95),
        adAnelli(6, .95, [[1, 0]], -.95),
        adAnelli(8, .95, [[1, .07], [1, -.07]], -.95),
        adAnelli(8, .8, [[.5, .62], [1, .07], [1, -.07]], -.95),
        adAnelli(12, .8, [[.5, .62], [.85, .36], [1, .07], [1, -.07], [.5, -.6]], -.95)
      ];
    },
    stella: function () { return [.34, .62, .8, .96, 1.1, 1.24].map(stella); }
  };
  function gira(p, th, g) {
    var q = ruotaY(p, th);
    if (g && g.sdraiato) q = ruotaY([q[1], -q[0], q[2]], .42);
    if (g && g.anello) q = ruotaY(rotX(q, 1.12), .38 * Math.sin(th * .6));
    var ci = Math.cos(INCLINA), si = Math.sin(INCLINA);
    return [q[0], q[1] * ci - q[2] * si, q[1] * si + q[2] * ci];
  }

  var gemme = [];
  function gemmaDi(c) { for (var i = 0; i < gemme.length; i++) if (gemme[i].card === c) return gemme[i]; return null; }
  function coloreCarta(c) { return GEMME[c.dataset.gemma].c; }
  // Colori delle carte con una risposta: diventano le punte della stella finale.
  function giocati() {
    return domande.filter(function (c) { return giocata[c.dataset.k]; }).map(coloreCarta);
  }
  // Quante scelte ha fatto la carta: opzioni toccate e campi scritti. Per la mossa conta quanto hai scritto.
  function scelte(c) {
    if (c === fine) return giocati().length;
    var area = c.querySelector('textarea');
    if (area) { var n = area.value.trim().length; return n === 0 ? 0 : n < 20 ? 1 : n < 50 ? 2 : n < 90 ? 3 : 4; }
    var x = c.querySelectorAll('.opt-row input:checked').length;
    Array.prototype.forEach.call(c.querySelectorAll('.pc-text input[type=text]'), function (i) { if (i.value.trim()) x++; });
    return x;
  }
  function aggiorna(g) {
    g.scelte = scelte(g.card);
    g.n = Math.min(g.tagli.length - 1, g.scelte);
    g.gc = g.card === fine ? giocati() : null;
  }
  function disegna(g, ora) {
    var mesh = g.tagli[g.n], col = rgb(coloreCarta(g.card)), grezza = g.n === 0;
    var p = Math.min(1, Math.max(0, (ora - g.colpo) / 420)), s = g.s * (1 + .1 * Math.sin(Math.PI * p));
    var cy = g.cy + (riduci ? 0 : Math.sin(ora / 700 + g.th * .2) * 1.6);
    var P = mesh.V.map(function (v) { var q = gira(v, g.th, g); return [150 + q[0] * s, cy - q[1] * s, q[2]]; });
    var bordo = 'stroke="rgba(10,10,12,' + (.5 - .07 * g.n).toFixed(2) + ')" stroke-width=".6"', out = [];
    mesh.F.forEach(function (f) {
      var nn = gira(f.n, g.th, g);
      if (nn[2] <= .01) return;
      var z = 0; f.v.forEach(function (j) { z += P[j][2]; }); z /= f.v.length;
      var punti = f.v.map(function (j) { return P[j][0].toFixed(1) + ',' + P[j][1].toFixed(1); }).join(' ');
      var d = Math.max(0, nn[0] * LUCE[0] + nn[1] * LUCE[1] + nn[2] * LUCE[2]);
      var sp = Math.pow(Math.max(0, nn[0] * META[0] + nn[1] * META[1] + nn[2] * META[2]), 16);
      var base = f.col ? rgb(f.col) : g.gc && g.gc.length && f.l >= 0 ? rgb(g.gc[f.l % g.gc.length]) : col;
      var fill = grezza ? tono(base, .3 + .55 * d + .2 * nn[2], sp * .35) // grezza: opaca, ancora da tagliare
        : tono(base, Math.min(1.2, .34 + .7 * d + .3 * nn[2]), Math.min(.9, sp));
      out.push([z, '<polygon points="' + punti + '" fill="' + fill + '" ' + bordo + ' stroke-linejoin="round"/>']);
    });
    out.sort(function (a, b) { return a[0] - b[0]; });
    g.corpo.innerHTML = out.map(function (o) { return o[1]; }).join('');
  }
  // Alone e bagliore: spenti sulla gemma grezza, pieni dal primo taglio.
  function alone(g) {
    var luce = GEMME[g.card.dataset.gemma].luce, r = rgb(luce).join(',');
    g.stop.forEach(function (s) { s.setAttribute('stop-color', luce); });
    g.stop[0].setAttribute('stop-opacity', g.n ? (.44 + .04 * g.n).toFixed(2) : '.16');
    g.corpo.style.filter = g.n ? 'drop-shadow(0 0 ' + (4 + g.n) + 'px rgba(' + r + ',.55))' : 'none';
  }
  function scintille(g, colore) {
    if (riduci) return;
    for (var i = 0; i < 7; i++) {
      var a = Math.random() * 2 * Math.PI, d = 36 + Math.random() * 30, p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M150 ' + (g.cy - 4.5) + 'l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z');
      p.setAttribute('fill', i % 3 ? colore : '#fff');
      p.setAttribute('class', 'scintilla');
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * d * .55).toFixed(1) + 'px');
      p.style.animationDelay = (i * 28) + 'ms';
      g.scintille.appendChild(p);
      setTimeout(p.remove.bind(p), 1000);
    }
  }
  var STELLE = '<g fill="#4a4c51"><circle cx="26" cy="14" r="1"/><circle cx="64" cy="70" r=".8"/><circle cx="92" cy="22" r=".7"/><circle cx="214" cy="16" r="1"/><circle cx="246" cy="64" r=".8"/><circle cx="276" cy="30" r=".7"/></g>';
  carte.forEach(function (c, i) {
    var svg = c.querySelector('svg.arte'), gm = GEMME[c.dataset.gemma]; if (!svg || !gm) return;
    c.style.setProperty('--c', gm.c);
    var g = {card: c, tagli: SOLIDI[gm.solido](), sdraiato: gm.solido === 'quarzo', anello: gm.solido === 'anello', th: i * 1.3, spinta: 0, colpo: -1e9};
    // misura: ogni taglio riempie l'altezza dell'illustrazione a qualunque rotazione, sempre alla stessa scala
    var alto = -9, basso = 9, largo = 0;
    g.tagli.forEach(function (m) {
      for (var a = 0; a < 24; a++) m.V.forEach(function (v) { var q = gira(v, a * Math.PI / 12, g); alto = Math.max(alto, q[1]); basso = Math.min(basso, q[1]); largo = Math.max(largo, Math.abs(q[0])); });
    });
    g.s = Math.min(76 / (alto - basso), 120 / largo); g.cy = 48 + (alto + basso) / 2 * g.s;
    svg.innerHTML = '<defs><radialGradient id="alone-' + i + '"><stop offset="0"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>' + STELLE +
      '<ellipse cx="150" cy="' + (g.cy - basso * g.s + 3).toFixed(1) + '" rx="' + (g.s * 2.2).toFixed(1) + '" ry="9" fill="url(#alone-' + i + ')"/><g></g><g></g>';
    var gs = svg.querySelectorAll('g');
    g.corpo = gs[1]; g.scintille = gs[2]; g.stop = Array.prototype.slice.call(svg.querySelectorAll('stop'));
    aggiorna(g);
    gemme.push(g);
  });
  // Una scelta in più taglia la gemma più fine, la fa girare più forte, pulsare e lancia scintille del suo colore.
  function sceltaCambiata(c) {
    var g = gemmaDi(c); if (!g) return;
    var prima = g.scelte, ora = performance.now();
    aggiorna(g);
    if (g.scelte > prima) { g.colpo = ora; g.spinta = 6; scintille(g, GEMME[c.dataset.gemma].luce); }
    alone(g); disegna(g, ora);
    var gf = gemmaDi(fine); if (gf && gf !== g) { aggiorna(gf); alone(gf); disegna(gf, ora); }
  }
  var ultimoGiro = performance.now();
  function giro(ora) {
    var dt = Math.min(.05, (ora - ultimoGiro) / 1000); ultimoGiro = ora;
    gemme.forEach(function (g) {
      if (g.card !== attiva && !(spedito && g.card === fine)) return;
      g.th += dt * (.5 + g.spinta); g.spinta *= Math.pow(.03, dt);
      disegna(g, ora);
    });
    requestAnimationFrame(giro);
  }
  gemme.forEach(function (g) { alone(g); disegna(g, 0); });
  if (!riduci) requestAnimationFrame(giro);

  // ---- La carta davanti si inclina sotto il puntatore, con un riflesso che lo segue.
  carte.forEach(function (c) {
    var l = document.createElement('span'); l.className = 'luce'; l.setAttribute('aria-hidden', 'true');
    c.querySelector('.pcard-front').appendChild(l);
  });
  function raddrizza() {
    carte.forEach(function (c) {
      if (!c.classList.contains('inclina')) return;
      c.classList.remove('inclina'); c.querySelector('.carta-in').style.transform = '';
    });
  }
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches && !riduci) {
    tavolo.addEventListener('pointermove', function (e) {
      if (!attiva || occupato) return;
      var r = attiva.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) { raddrizza(); return; }
      attiva.classList.add('inclina');
      attiva.querySelector('.carta-in').style.transform = 'rotateY(' + ((x - .5) * 10).toFixed(2) + 'deg) rotateX(' + ((.5 - y) * 8).toFixed(2) + 'deg)';
      var f = attiva.querySelector('.pcard-front');
      f.style.setProperty('--lx', (x * 100).toFixed(0) + '%'); f.style.setProperty('--ly', (y * 100).toFixed(0) + '%');
    });
    tavolo.addEventListener('pointerleave', raddrizza);
  }

  // ---- Giocare la carta: le opzioni non scelte cadono, quelle scelte diventano le abilità della carta
  // (con il loro simbolo, che va anche in alto al posto del numero). La domanda scende in fondo, come testo di colore.
  var occupato = false;
  function pip(colore) { var p = document.createElement('span'); p.className = 'pip'; p.style.setProperty('--c', colore); return p; }
  function trasforma(c, poi) {
    var testo = c.querySelector('.pc-text'), ul = testo.querySelector('.abilita'), costi = c.querySelector('.costi');
    if (!ul) {
      ul = document.createElement('ul'); ul.className = 'abilita'; testo.appendChild(ul);
      var fl = document.createElement('p'); fl.className = 'pc-flavor flavor-giocata'; fl.textContent = (c.querySelector('.pc-desc') || c.querySelector('.pc-rule')).textContent;
      testo.appendChild(fl);
      costi = document.createElement('span'); costi.className = 'costi'; costi.setAttribute('aria-hidden', 'true');
      c.querySelector('.pc-head').appendChild(costi);
    }
    ul.innerHTML = ''; costi.innerHTML = '';
    var voci = [], da = {}, opzioni = Array.prototype.slice.call(c.querySelectorAll('.opt-row .opt-btn'));
    opzioni.forEach(function (l, i) {
      var inp = l.querySelector('input');
      if (inp.checked) { voci.push({n: inp.value, c: coloreCarta(c)}); da[inp.value] = l.getBoundingClientRect(); return; }
      if (riduci) return;
      l.style.setProperty('--dx', ((i % 2 ? 1 : -1) * (8 + Math.random() * 22)).toFixed(0) + 'px');
      l.style.setProperty('--r', ((Math.random() - .5) * 60).toFixed(0) + 'deg');
      l.style.animationDelay = (i * 25) + 'ms';
      l.classList.add('via');
    });
    var area = c.querySelector('textarea');
    if (area) voci.push({n: area.value.trim(), c: coloreCarta(c), testo: true});
    if (modulo(c)) voci.unshift({n: prezzoDi(c) + ' + IVA', c: coloreCarta(c)});
    voci.forEach(function (v) {
      var li = document.createElement('li'); li.appendChild(pip(v.c));
      var s = document.createElement('span'); s.textContent = v.n; li.appendChild(s);
      if (v.testo) li.className = 'testo';
      li.dataset.n = v.n; ul.appendChild(li);
      costi.appendChild(pip(v.c));
    });
    var acc = c.querySelector('#f-account');
    if (acc && acc.value.trim()) { var nota = document.createElement('li'); nota.className = 'nota'; nota.textContent = acc.value.trim(); ul.appendChild(nota); }
    ul.classList.toggle('tante', voci.length > 5);
    costi.classList.toggle('tante', voci.length > 5);
    setTimeout(function () {
      c.classList.add('giocata');
      if (!riduci) {
        Array.prototype.forEach.call(ul.children, function (li) {
          var a = da[li.dataset.n]; if (!a) return;
          var b = li.getBoundingClientRect();
          li.style.transition = 'none'; li.style.transform = 'translate(' + (a.left - b.left).toFixed(0) + 'px,' + (a.top - b.top).toFixed(0) + 'px)';
        });
        ul.offsetWidth;
        Array.prototype.forEach.call(ul.children, function (li, i) {
          li.style.transition = ''; li.style.transitionDelay = (i * 45) + 'ms'; li.style.transform = '';
        });
        var luce = c.querySelector('.luce'); luce.classList.remove('foil'); luce.offsetWidth; luce.classList.add('foil');
        setTimeout(function () { luce.classList.remove('foil'); }, 950);
      }
      setTimeout(poi, riduci ? 0 : 560 + Math.min(voci.length, 10) * 45);
    }, riduci || !opzioni.length ? 0 : 360);
  }
  // Ripresa in mano, la carta torna domanda con le sue opzioni.
  function ripristina(c) {
    c.classList.remove('giocata');
    c.querySelectorAll('.opt-btn.via').forEach(function (l) { l.classList.remove('via'); l.style.animationDelay = ''; });
  }

  // Le scelte toccate sulla carta, gruppo per gruppo ("Giochi: Magic, Pokémon. ...").
  function sceltaTesto(c) {
    var area = c.querySelector('textarea');
    var scelte = Array.prototype.map.call(c.querySelectorAll('.opt-row'), function (row) {
      var v = Array.prototype.map.call(row.querySelectorAll('input:checked'), function (i) { return i.value; });
      var testo = v.length ? (row.dataset.label ? row.dataset.label + ': ' : '') + v.join(', ') : '';
      // Per le regole contano anche quelle non toccate: sono da discutere.
      if (row.dataset.altri && v.length) {
        var altri = Array.prototype.map.call(row.querySelectorAll('input:not(:checked)'), function (i) { return i.value; });
        if (altri.length) testo += '. ' + row.dataset.altri + ': ' + altri.join(', ');
      }
      return testo;
    });
    // Il testo libero è una risposta come le scelte.
    if (area) scelte.push(area.value.trim());
    return scelte.filter(Boolean).join('. ');
  }
  // Le carte modulo dicono se sono nel progetto; le altre sono le scelte fatte.
  function risposta(c) {
    var s = sceltaTesto(c);
    if (!modulo(c)) return s || (cimitero.indexOf(c.dataset.k) >= 0 && c.dataset.vuota ? c.dataset.vuota : giocata[c.dataset.k] ? c.dataset.vuota || 'Giocata senza scelte' : '');
    var k = c.dataset.k;
    var stato = giocata[k] ? 'Nel progetto (' + prezzoDi(c) + ')' : cimitero.indexOf(k) >= 0 ? 'Scartata' : '';
    return stato && s ? stato + '. ' + s : stato || (s ? 'Non giocata. ' + s : '');
  }
  // Il testo sotto la carta nella zona "In gioco".
  function sottotitolo(c) {
    if (modulo(c)) return prezzoDi(c);
    return Array.prototype.map.call(c.querySelectorAll('.opt-row input:checked'), function (i) { return i.value; }).join(', ') || (c.hasAttribute('data-base') && c.dataset.vuota) || '';
  }

  function rel(el) {
    var r = el.getBoundingClientRect(), t = tavolo.getBoundingClientRect();
    return {x: r.left - t.left, y: r.top - t.top, w: r.width, h: r.height};
  }

  // Mette ogni carta al suo posto: al centro quella attiva, tappate quelle giocate, scoperte e storte quelle scartate
  // nel cimitero, coperte le altre nel mazzo.
  var STORTE = [-5, 4, -2, 6, -3];
  function disponi() {
    var A = rel(slotAttiva), M = rel(slotMazzo), C = rel(slotCimitero);
    var ax = A.x + A.w / 2, ay = A.y + A.h / 2, nelMazzo = 0;
    carte.forEach(function (c) {
      c.style.left = A.x + 'px'; c.style.top = A.y + 'px';
      c.style.width = A.w + 'px'; c.style.height = A.h + 'px';
      var tr, coperta = false, z;
      var morta = cimitero.indexOf(c.dataset.k);
      if (c === attiva) { tr = 'none'; z = 40; }
      else if (morta >= 0) {
        tr = 'translate(' + (C.x + C.w / 2 - ax + morta * 1.5) + 'px,' + (C.y + C.h / 2 - ay - morta * 1.5) + 'px) rotate(' + STORTE[morta % 5] + 'deg) scale(' + (C.w / A.w) + ')';
        z = 20 + morta;
      }
      else if (giocata[c.dataset.k]) {
        var T = rel(slot[c.dataset.k].querySelector('.impronta'));
        var dx = T.x + T.w / 2 - ax, dy = T.y + T.h / 2 - ay;
        // Finito il turno le carte si stappano: restano nella zona, dritte.
        tr = spedito ? 'translate(' + dx + 'px,' + dy + 'px) scale(' + (T.h / A.h) + ')'
                     : 'translate(' + dx + 'px,' + dy + 'px) rotate(90deg) scale(' + (T.w / A.h) + ')';
        z = 10;
      } else {
        var off = Math.min(nelMazzo, 4) * 2;
        tr = 'translate(' + (M.x + M.w / 2 - ax + off) + 'px,' + (M.y + M.h / 2 - ay + off) + 'px) scale(' + (M.w / A.w) + ')';
        coperta = true; z = 30 - nelMazzo; nelMazzo++;
      }
      c.style.transform = tr; c.style.zIndex = z;
      c.classList.toggle('coperta', coperta);
      c.classList.toggle('scartata', morta >= 0 && c !== attiva);
      var fuori = c !== attiva || spedito && c !== fine;
      c.inert = fuori;
      if (fuori) c.setAttribute('aria-hidden', 'true'); else c.removeAttribute('aria-hidden');
    });
    aggiornaTotale();
    document.getElementById('n-mazzo').textContent = nelMazzo;
    document.getElementById('n-cimitero').textContent = cimitero.length;
    slotCimitero.disabled = !cimitero.length || spedito;
    slotCimitero.setAttribute('aria-label', cimitero.length ? 'Cimitero, ' + cimitero.length + (cimitero.length > 1 ? ' carte' : ' carta') + ': riprendi l\'ultima scartata' : 'Cimitero vuoto');
    aggiornaBottone();
  }

  // Carta modulo: due pulsanti, Gioca (nel progetto) e Scarta; la base solo Gioca.
  // Le altre carte: Gioca se c'è una scelta, altrimenti il pulsante scarta (con il testo di data-vuota, se c'è).
  function aggiornaBottone() {
    if (spedito) { bottone.hidden = true; bScarta.hidden = true; return; }
    if (!attiva) return;
    bScarta.hidden = !(modulo(attiva) && !attiva.hasAttribute('data-base'));
    if (attiva === fine) { bottone.textContent = moduli.length ? 'Invia il progetto' : 'Invia le risposte'; bottone.classList.remove('scarta'); return; }
    var piena = modulo(attiva) || attiva.hasAttribute('data-base') || !!sceltaTesto(attiva);
    var vuota = !modulo(attiva) && !sceltaTesto(attiva) && attiva.dataset.vuota;
    bottone.textContent = vuota || (piena ? 'Gioca la carta' : 'Scarta');
    bottone.classList.toggle('scarta', !piena);
  }

  var telefono = window.matchMedia('(max-width:760px)');
  function pesca(c, annuncia, prima) {
    raddrizza();
    // il fuoco non resta dentro una carta che sta per uscire (verrebbe nascosta con aria-hidden)
    var f = document.activeElement && document.activeElement.closest && document.activeElement.closest('.carta');
    if (f && f !== c) bottone.focus({preventScroll: true});
    attiva = c;
    if (cimitero.indexOf(c.dataset.k) >= 0) cimitero.splice(cimitero.indexOf(c.dataset.k), 1);
    disponi();
    // Sul telefono la carta nuova arriva in cima allo schermo, con il bottone sotto a portata di pollice.
    if (annuncia && telefono.matches) {
      var y = tavolo.getBoundingClientRect().top + window.pageYOffset - 8;
      if (Math.abs(window.pageYOffset - y) > 4) window.scrollTo({top: y, behavior: riduci ? 'auto' : 'smooth'});
    }
    if (annuncia) {
      stato.textContent = (prima || '') + (c === fine ? (prima ? 'Ultima carta.' : 'Ultima carta. Puoi riprendere ogni carta sul tavolo.')
                                     : 'Carta ' + (domande.indexOf(c) + 1) + ' di ' + N + (prima ? '.' : '. Puoi riprendere ogni carta sul tavolo.'));
      setTimeout(function () { c.querySelector('.pcard-name').focus({preventScroll: true}); }, riduci ? 0 : 500);
    }
  }

  function prossima() {
    for (var i = 0; i < N; i++) { var k = domande[i].dataset.k; if (!giocata[k] && cimitero.indexOf(k) < 0) return domande[i]; }
    return fine;
  }

  // Con una risposta la carta va in gioco; senza, la si scarta al cimitero.
  function scarta() {
    if (occupato || spedito || !attiva || attiva === fine || attiva.hasAttribute('data-base')) return;
    cimitero.push(attiva.dataset.k);
    pesca(prossima(), true, modulo(attiva) ? 'Carta fuori dal progetto. ' : attiva.dataset.vuota ? 'Carta saltata. ' : 'Carta scartata. ');
  }
  bScarta.addEventListener('click', scarta);

  function gioca() {
    var k = attiva.dataset.k;
    if (!modulo(attiva) && !attiva.hasAttribute('data-base') && !sceltaTesto(attiva)) { scarta(); return; }
    var c = attiva;
    occupato = true; bottone.disabled = true; raddrizza();
    trasforma(c, function () {
      occupato = false; bottone.disabled = false;
      giocata[k] = true;
      var b = slot[k].querySelector('.riprendi');
      b.disabled = false;
      b.querySelector('.r-risp').textContent = sottotitolo(c);
      b.setAttribute('aria-label', 'Cambia la risposta: ' + c.querySelector('.pcard-name').textContent);
      pesca(prossima(), true);
    });
  }

  // Una carta in gioco torna in mano: quella che avevi davanti torna nel mazzo.
  tavolo.querySelectorAll('.riprendi').forEach(function (b) {
    b.addEventListener('click', function () {
      if (spedito) return;
      if (occupato) return;
      var k = b.parentNode.dataset.k, c = tavolo.querySelector('.carta[data-k="' + k + '"]');
      giocata[k] = false; b.disabled = true;
      ripristina(c);
      pesca(c, true);
    });
  });

  // Dal cimitero si riprende l'ultima carta scartata.
  slotCimitero.addEventListener('click', function () {
    if (spedito || !cimitero.length) return;
    pesca(tavolo.querySelector('.carta[data-k="' + cimitero[cimitero.length - 1] + '"]'), true);
  });

  // Tastiera: Ctrl/Cmd+Invio gioca la carta (all'ultima invia). Invio su un'opzione la seleziona invece di giocare.
  // Invio nel campo del nome porta al consenso, se manca, invece di tentare l'invio.
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing) return;
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (!bottone.disabled && !spedito) bottone.click(); return; }
    if (e.target.type === 'checkbox' || e.target.type === 'radio') { e.preventDefault(); e.target.click(); return; }
    if (e.target === nome && !privacy.checked) { e.preventDefault(); privacy.focus(); }
  });

  form.addEventListener('input', function (e) { aggiornaBottone(); var c = e.target.closest('.carta'); if (c) sceltaCambiata(c); });
  form.addEventListener('change', function () { aggiornaBottone(); });

  // Il layout cambia con la finestra: le carte si riposizionano senza animazione.
  var rifai;
  window.addEventListener('resize', function () {
    tavolo.classList.add('senza-anim'); disponi();
    clearTimeout(rifai); rifai = setTimeout(function () { tavolo.classList.remove('senza-anim'); }, 100);
  });

  // Partenza: tutte nel mazzo, poi si pesca la prima.
  tavolo.classList.add('senza-anim');
  attiva = null; disponi();
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      tavolo.classList.remove('senza-anim');
      setTimeout(function () { pesca(domande[0], false); }, riduci ? 0 : 350);
    });
  });

  // ---- Invio ----
  function raccogli() {
    var dati = {t: t, nome: nome.value.trim(), modulo: NOME_FORM, risposte: {}};
    domande.forEach(function (c) { dati.risposte[c.dataset.campo] = risposta(c); });
    var tot = aggiornaTotale();
    if (tot) dati.risposte['Totale'] = forbice(tot.min, tot.max) + ' + IVA (' + tot.carte.join(', ') + ')';
    // Le scelte della carta finale (es. il prossimo passo), una voce per gruppo.
    Array.prototype.forEach.call(fine.querySelectorAll('.opt-row[data-label]'), function (row) {
      dati.risposte[row.dataset.label] = Array.prototype.map.call(row.querySelectorAll('input:checked'), function (i) { return i.value; }).join(', ');
    });
    return dati;
  }

  function mostra(id, si) { document.getElementById(id).hidden = !si; }

  // Con il token le risposte vanno al CRM (POST /api/lead): il server cerca il lead solo per token e aggiunge
  // un messaggio "loro → noi" senza toccare il resto del lead; un token sconosciuto dà 404.
  // In parallelo parte una copia per mail con web3forms (token nell'oggetto e in Provenienza).
  // Con il token conta il CRM: se non risponde compare il ripiego WhatsApp. Senza token conta la mail.
  // invia() risponde {ok, mail}: mail dice se la copia per mail è partita (cambia il testo del ripiego).
  var CRM = 'https://ggdb-server.tail7fee8d.ts.net:10000/api/lead';
  function conTempo(url, opzioni) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var stop = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    opzioni.signal = ctrl ? ctrl.signal : undefined;
    return fetch(url, opzioni)
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok && j.success !== false && j.ok !== false; }); })
      .catch(function () { return false; })
      .then(function (ok) { clearTimeout(stop); return ok; });
  }
  function inviaCrm(dati) {
    if (!dati.t) return Promise.resolve(false);
    return conTempo(CRM, {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({t: dati.t, nome: dati.nome, modulo: dati.modulo, risposte: dati.risposte})});
  }
  function invia(dati) {
    return Promise.all([inviaCrm(dati), inviaMail(dati)]).then(function (e) { return {ok: dati.t ? e[0] : e[1], mail: e[1]}; });
  }
  function inviaMail(dati) {
    var fd = new FormData();
    fd.append('access_key', 'c37c6102-7838-48f9-a68e-770cd5c8535b');
    fd.append('subject', 'Form ' + NOME_FORM + ' – ' + (dati.t || dati.nome));
    fd.append('from_name', 'Landing GGDB');
    fd.append('Provenienza', dati.t);
    fd.append('Nome', dati.nome);
    Object.keys(dati.risposte).forEach(function (k) { fd.append(k, dati.risposte[k]); });
    return conTempo('https://api.web3forms.com/submit', {method: 'POST', body: fd, headers: {Accept: 'application/json'}});
  }

  var tentato = false, inviando = false;
  function controlla() {
    var vuoto = !domande.some(function (c) { return risposta(c); });
    var noNome = !t && !nome.value.trim(), noPriv = !privacy.checked;
    mostra('err-nome', noNome); mostra('err-vuoto', vuoto); mostra('err-privacy', noPriv);
    if (noNome) nome.setAttribute('aria-invalid', 'true'); else nome.removeAttribute('aria-invalid');
    return noNome ? nome : noPriv ? privacy : vuoto ? true : null;
  }
  form.addEventListener('input', function () { if (tentato) controlla(); });
  form.addEventListener('change', function () { if (tentato) controlla(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (occupato) return;
    if (attiva !== fine) { gioca(); return; }
    tentato = true;
    var primo = controlla();
    if (primo) { if (primo.focus) primo.focus(); return; }
    if (inviando || form.querySelector('[name="botcheck"]').checked) return;
    inviando = true; bottone.disabled = true; bottone.textContent = 'Invio in corso…';
    if (el('attesa')) { mostra('attesa', true); window.addEventListener('beforeunload', trattieni); }
    var dati = raccogli();
    invia(dati).then(function (esito) {
      inviando = false; bottone.disabled = false;
      if (el('attesa')) { mostra('attesa', false); window.removeEventListener('beforeunload', trattieni); }
      if (esito.ok) {
        spedito = true;
        mostra('invio', false); mostra('grazie', true);
        stato.textContent = moduli.length ? 'Progetto inviato.' : 'Risposte inviate.';
        var gf = gemmaDi(fine);
        if (gf) { gf.colpo = performance.now(); gf.spinta = 9; giocati().concat([GEMME.oro.luce]).forEach(function (x, i) { setTimeout(function () { scintille(gf, x); }, i * 90); }); }
        disponi();
        fine.querySelector('.pcard-name').focus({preventScroll: true});
        fine.scrollIntoView({block: 'center', behavior: riduci ? 'auto' : 'smooth'});
      } else { aggiornaBottone(); alternativa(dati, esito.mail); }
    });
  });

  // Chi prova a chiudere la pagina mentre l'invio è in corso riceve l'avviso del browser.
  function trattieni(e) { e.preventDefault(); e.returnValue = ''; }

  // Se il servizio non risponde, le risposte partono su WhatsApp con un tocco.
  function alternativa(dati, mailPartita) {
    var vecchio = document.getElementById('form-fallito');
    if (vecchio) vecchio.remove();
    var righe = [(mailPartita ? 'Ciao! Vi mando anche qui le mie risposte' : 'Ciao! Il modulo non è partito, ecco le mie risposte') + (dati.t ? ' (' + dati.t + ')' : '') + ':', 'Nome: ' + (dati.nome || '-')];
    Object.keys(dati.risposte).forEach(function (k) { righe.push(k + ': ' + (dati.risposte[k] || '-')); });
    var box = document.createElement('div');
    box.id = 'form-fallito'; box.setAttribute('role', 'alert');
    var p = document.createElement('p');
    p.textContent = mailPartita
      ? 'Le risposte potrebbero non esserci arrivate. Se vuoi essere sicuro che ci arrivino, mandacele anche su WhatsApp: il messaggio è già pronto.'
      : 'Non siamo riusciti a inviare le risposte. Mandacele su WhatsApp, il messaggio è già pronto.';
    var a = document.createElement('a');
    a.href = 'https://wa.me/393336397137?text=' + encodeURIComponent(righe.join('\n'));
    a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Invia su WhatsApp';
    box.appendChild(p); box.appendChild(a);
    document.querySelector('.azioni').appendChild(box);
  }
})();
