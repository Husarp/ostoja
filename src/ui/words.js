// Every sentence about what the players do, and the words of the windows made in round 35 (trade, costs, pace), in one place, so that another language is one more table here.
// {who}, {give} ... are places for names, goods and numbers. A sentence in three forms: he, she, and one without a gender for people and for old games (nobody asks a person).
(root => {
  const PL = {
    // ---- a roll
    'roll.me': 'Wypadło {n}', 'roll': ['{who} wyrzucił {n}', '{who} wyrzuciła {n}', '{who}: wypadło {n}'], 'roll.nobody': 'Nikt nic nie dostał', 'harvest.me': 'Zbierasz: {goods}',
    // ---- building; built: my own piece
    'build.droga': ['{who} zbudował drogę', '{who} zbudowała drogę', '{who}: nowa droga'], 'build.wies': ['{who} zbudował wioskę', '{who} zbudowała wioskę', '{who}: nowa wioska'], 'build.miasto': ['{who} zbudował miasto', '{who} zbudowała miasto', '{who}: nowe miasto'], 'build.rycerz': ['{who} wystawił rycerza', '{who} wystawiła rycerza', '{who}: nowy rycerz'],
    'built.droga': 'Droga stoi', 'built.wies': 'Wioska stoi', 'built.miasto': 'Miasto stoi', 'built.rycerz': 'Rycerz stoi',
    // ---- trade: from the player on turn, from whoever answers, and between others
    'bank': ['{who} wymienił w banku {give} na {get}', '{who} wymieniła w banku {give} na {get}', '{who}, wymiana w banku: {give} na {get}'], 'market': ['{who} wymienił na targu {give} na {get}', '{who} wymieniła na targu {give} na {get}', '{who}, wymiana na targu: {give} na {get}'],
    'accept': '{who} się zgadza', 'refuse': '{who} odmawia', 'counter': '{who} ma inną propozycję', 'wish.get': '{who} szuka: {get}', 'wish.give': '{who} chce oddać: {give}',
    'take.me': ['{who} dał ci {get} za {give}', '{who} dała ci {get} za {give}', '{who}: dostajesz {get} za {give}'], 'take': '{who} i {other} wymieniają się: {give} za {get}',
    // ---- the seven, the thief, the night
    'discard.me': 'Oddajesz {things}', 'discard': '{who} oddaje {things}', 'thief.fromMe': '{who} zabiera ci: {goods}', 'thief.me': 'Zabierasz: {goods}', 'thief': 'Złodziej zmienia pole', 'night': 'Noc: złodziej sam zmienia pole',
    // ---- tale cards and awards
    'tale.new': 'Nowa opowieść', 'tale.secret': 'Zostaje tajemnicą do końca.', 'tale.next': 'Zagrasz ją od następnej tury.', 'tale.tells': '{who} opowiada', 'tale.lose': 'Tracisz: {goods}.', 'tale.kronika': '',
    'tale.danina': 'Daninę płacą wszyscy, którzy mają: {good}.', 'tale.wozy': 'Z banku: {goods}.', 'tale.jarmark': 'Bank bierze teraz 2 za 1.', 'tale.drogowcy': 'Dwie drogi za darmo.', 'tale.dozynki': 'Pole daje plon jeszcze raz.', 'tale.zaciag': 'Nowy rycerz.',
    'buy': ['{who} kupił opowieść', '{who} kupiła opowieść', '{who}: nowa opowieść'], 'play.me': 'Opowieść: {card}', 'award': '{award}: {who}', 'award.me': '{award}: ty', 'award.nobody': '{award}: nikt',

    // ---- the trade window
    'tab.port': 'Port', 'tab.gracze': 'Gracze', 'tab.targ': 'Targ', 'market.day': 'Dzień targowy',
    'give': 'Oddajesz', 'get': 'Dostajesz', 'want': 'Chcesz', 'skip': 'Pomiń', 'any': 'cokolwiek', 'any.n': '{n} × cokolwiek', 'rate': '{n} za 1', 'add': '{good}: dodaj', 'less': '{good}: odejmij',
    'port.go': 'Wymień', 'port.pick': 'Stuknij, co oddajesz i co bierzesz', 'port.more': 'Wybierz jeszcze {things}', 'port.over': 'Za to dostaniesz {things}', 'port.turn': 'Z bankiem wymieniasz w swojej turze', 'port.none': 'Nie masz dość towarów na wymianę', 'port.done': 'Wymienione: {give} na {get}',
    'dice.first': 'Poczekaj, aż padną kości', 'offers.none': 'W tej turze już nie możesz proponować',
    'offer.pick': 'Wybierz towary. Jedną stronę możesz pominąć', 'offer.whatFor': 'Zapytasz, co chcą za', 'offer.whatGive': 'Zapytasz, co dadzą za', 'offer.to': 'Trafi do: {who}', 'offer.go': 'Zaproponuj', 'ask.go': 'Zapytaj', 'wish.go': 'Ogłoś', 'back': 'Wróć',
    'offer.mine': 'Twoja oferta', 'offer.asked': 'Twoje pytanie', 'offer.new': 'Nowa oferta', 'offer.nobody': 'Z nikim', 'offer.choose': 'Wybierz, z kim się wymienisz', 'offer.wait': 'Czekasz na odpowiedzi', 'offer.allNo': 'Nikt się nie zgodził',
    'row.thinks': 'myśli', 'row.no': 'nie chce', 'row.yes': 'zgadza się', 'row.gives': 'da', 'row.for': 'za', 'row.wants': 'szuka', 'row.offers': 'odda', 'row.silent': 'nic nie ogłasza', 'row.take': 'Wymień', 'row.agree': 'Zgoda', 'row.answer': 'Odpowiedz', 'row.have': 'Mam', 'row.label': '{who} da {give} za {get}', 'row.short': '(brakuje ci: {goods})',
    'wants': 'Kto czego szuka', 'wants.ask': 'Zapytaj wszystkich', 'wants.askOne': 'Zapytaj', 'wants.hint': 'Zapytaj, a każdy powie, na co by się wymienił', 'wants.mine': 'Ogłaszasz:', 'wants.stop': 'Przestań ogłaszać',
    // ---- somebody's offer to me
    'ofw.head': 'proponuje wymianę', 'ofw.count': '1 z {n}', 'ofw.no': 'Nie', 'ofw.other': 'Inaczej', 'ofw.yes': 'Zgoda', 'ofw.pick': 'Wybierz', 'ofw.send': 'Wyślij', 'ofw.give': 'Dajesz', 'ofw.lack': 'Brakuje ci: {goods}',
    'ofw.both': 'Czego szukasz i co za to dasz?', 'ofw.whatFor': 'Szuka: {goods}. Co chcesz w zamian?', 'ofw.whatGive': 'Dostajesz {goods}. Co dasz w zamian?', 'ofw.chosen': 'Wybrane: {n} z {of}',
    // ---- a new game: what things cost, what may be done before the roll
    'costs': 'Koszty', 'costs.klasyczne': 'klasyczne', 'costs.ostoja': 'z Ostoi', 'costs.wlasne': 'własne', 'costs.title': 'Własne koszty', 'costs.edit': 'Zmień koszty', 'costs.done': 'Gotowe', 'costs.hint': 'Każda rzecz kosztuje od 1 do {n} towarów', 'costs.fact': 'koszty {name}', 'early': 'Handel i budowa przed rzutem', 'early.fact': 'budowa przed rzutem', 'early.rule': 'W tej grze możesz handlować i budować także przed rzutem.',
    'thing.droga': 'Droga', 'thing.wies': 'Wioska', 'thing.miasto': 'Miasto', 'thing.karta': 'Opowieść',
    // ---- how fast the others move
    'pace': 'Tempo ruchów innych', 'pace.spokojne': 'Spokojne', 'pace.szybkie': 'Szybkie', 'pace.bardzo': 'Bardzo szybkie',
    // ---- round 47: the market day, the clock, lost phones, taking back
    'market.how': 'Każdy wymienia jeden towar z\u00a0bankiem. Potem handluje każdy z\u00a0każdym.', 'market.free': 'Wymień jeden towar za darmo', 'market.open': 'Dziś handluje każdy z każdym',
    'clock': 'Czas na turę', 'clock.0': 'bez limitu', 'clock.n': '{n} s', 'clock.fact': 'tura do {n} s', 'clock.fact.0': 'bez zegara', 'clock.tick': 'Tykanie pod koniec czasu',
    'late.roll': 'Czas minął: kości rzucone za ciebie', 'late.end': 'Czas minął: tura przeszła dalej', 'late.build': 'Czas minął: gra wybrała miejsce za ciebie', 'late.discard': 'Czas minął: gra oddała za ciebie {things}', 'late.market': 'Czas minął: bez wymiany', 'late.other': '{who}: czas minął',
    'away': 'bez połączenia', 'away.missed': '{who}: bez połączenia, tura przepada',
    'undo': 'Cofnij', 'undo.droga': 'Cofnij drogę', 'undo.wies': 'Cofnij wioskę', 'undo.miasto': 'Cofnij miasto', 'undo.done': 'Cofnięte',
    'undone.droga': ['{who} cofnął drogę', '{who} cofnęła drogę', '{who}: cofnięta droga'], 'undone.wies': ['{who} cofnął wioskę', '{who} cofnęła wioskę', '{who}: cofnięta wioska'], 'undone.miasto': ['{who} cofnął miasto', '{who} cofnęła miasto', '{who}: cofnięte miasto'],
    // ---- why something is not possible
    'no.phone': 'Telefon czeka na innego gracza', 'no.air': 'Kości jeszcze się toczą', 'no.opening': 'Najpierw wszyscy stawiają po dwie wioski', 'no.seven': 'Poczekaj, aż wszyscy skończą po siódemce', 'no.turn': 'Teraz gra {who}', 'no.roll': 'Najpierw rzuć kośćmi', 'no.rolled': 'Kości już rzucone, graj dalej', 'no.build': 'Budujesz w swojej turze', 'no.deck': 'Nie ma już opowieści', 'no.goods': 'Brakuje: {goods}',
    'no.room.droga': 'Nie ma teraz miejsca na drogę', 'no.room.wies': 'Nie ma teraz miejsca na wioskę', 'no.room.miasto': 'Nie masz wioski, która może być miastem', 'no.room.rycerz': 'Nie ma teraz miejsca na rycerza',
    'no.more': 'Nie masz więcej: {good}', 'no.rate': '{good}: potrzeba {n} za 1', 'no.side': 'Ten towar jest już po drugiej stronie', 'no.bank': 'Najpierw dołóż coś, co oddajesz',
    'place.corner': 'Wioska staje na rogu pól', 'place.taken': 'To miejsce jest zajęte', 'place.close': 'Za blisko innej wioski', 'place.far': 'Nie dochodzi tu twoja droga', 'place.village': 'Miasto powstaje z twojej wioski', 'place.town': 'Tu już stoi miasto', 'place.edge': 'Droga biegnie między polami', 'place.road': 'Tu już jest droga', 'place.start': 'Droga musi wychodzić z nowej wioski', 'place.line': 'Droga musi się łączyć z twoją', 'place.thief': 'Złodziej tam nie dojdzie', 'place.dozynki': 'Wybierz pole przy swoim domu', 'place.zaciag': 'Wybierz swój dom',
    'tale.why.kronika': 'Punkt na koniec gry', 'tale.why.turn': 'Zagrasz w swojej turze', 'tale.why.roll': 'Zagrasz po rzucie', 'tale.why.one': 'Jedna karta na turę', 'tale.why.next': 'Od następnej tury', 'tale.why.no': 'Teraz nie da się zagrać',
    // ---- the last moves, the costs, the numbers of the dice, after the end
    'moves': 'Ostatnie ruchy', 'moves.menu': 'Ruchy', 'moves.none': 'Jeszcze nic się nie wydarzyło.', 'prices': 'Koszty', 'prices.red': 'Na czerwono: tyle jeszcze nie masz.',
    'stats.none': 'Jeszcze nikt nie rzucał kośćmi.', 'stats.note': 'Rzutów: {n}. Nad słupkiem: ile razy wypadło.', 'stats.usual': 'przeciętnie',
    'result.island': 'Obejrzyj wyspę', 'result.back': 'Wróć do wyniku',
    // ---- hints of the first game
    'hints': 'Podpowiedzi w grze', 'hint.off': 'Wyłącz podpowiedzi', 'hint.close': 'Rozumiem',
    'hint.place': 'Wioska zbiera towary z pól, których dotyka. Najczęściej wypadają 6 i 8.', 'hint.map': 'Mapę przesuwasz palcem. Dwoma palcami ją przybliżysz.', 'hint.roll': 'Pola z numerem, który wypadnie, dają towary.', 'hint.build': 'Stać cię na budowę. Młotek pokaże, na co.', 'hint.trade': 'Brakuje towaru? Wymień go z bankiem albo z graczami.', 'hint.end': 'Gdy skończysz, oddaj turę tutaj.',
  };
  const TABLES = { pl: PL }; let table = PL;
  const say = (key, o = {}) => { const t = table[key]; if (t === undefined) throw new Error(`no words: ${key}`); return (Array.isArray(t) ? t[o.she === undefined ? 2 : o.she ? 1 : 0] : t).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''); };
  root.OstojaWords = { say, TABLES, use(lang) { table = TABLES[lang] || PL; } };
})(globalThis);
