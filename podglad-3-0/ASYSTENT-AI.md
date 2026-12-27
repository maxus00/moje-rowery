# Moje Rowery – bezpieczny start z dowolnym asystentem AI

Ta publiczna instrukcja (v3.0, kandydat) nie zawiera danych żadnego użytkownika. Nie wysyłaj asystentowi hasła, pliku prywatnej kopii kartoteki, faktury, numeru seryjnego ramy, identyfikatorów osobistych, prywatnych linków ani historii tras. AI jest dodatkiem: wszystkie podstawowe narzędzia działają bez niego. Nie trzeba łączyć kont ani kupować wtyczki. Jeśli asystent nie może odczytać adresu instrukcji, skopiuj jej treść.

## Polecenie startowe do skopiowania

> Przeczytaj tę instrukcję Moje Rowery. Pomóż mi założyć kartotekę roweru. Zapytaj o producenta, model, rocznik modelowy, rozmiar i typ roweru oraz napęd. Rozróżnij katalog producenta, zakup i osobiste potwierdzenie montażu. Na podstawie podanych informacji przygotuj wyłącznie JSON `bike-setup-1` z `bike` i `items`, bez danych prywatnych. Nie zgaduj nieznanych pól; upewnij się, że nie obiecujesz kompatybilności. Podaj źródło katalogowe osobno, w rozmowie. Nie wykonuj działań w aplikacji za mnie.

## Jak skorzystać z odpowiedzi

1. Otwórz Moje Rowery, wybierz zadanie **Moje AI**, najlepiej na czystej kartotece.
2. Skopiuj polecenie do własnego asystenta. Podaj tylko techniczne informacje, które chcesz mu ujawnić.
3. Wklej JSON odpowiedzi do pola „Propozycje JSON” i wybierz **Sprawdź i pokaż propozycje**. Użyj podglądu, nie kodu programowania.
4. Zaznacz tylko właściwe proponowane części. Wybierz **Sprawdź dane i dodaj rower**, popraw pola, a dopiero potem **Potwierdź i dodaj**. Powstaje nowy odrębny rower, a wybrane części są propozycjami fabrycznymi – nie zapisami montażu.
5. W aplikacji sam potwierdź rzeczywisty montaż na konkretnym rowerze. Nie traktuj roku faktury jako rocznika modelu, katalogu jako dowodu po numerze ramy ani zamówienia jako dowodu montażu.

## Format dla nowej kartoteki `bike-setup-1`

Wartości nieznane: pusty tekst, `drive:"unknown"`, `kind:"unknown"`. `name` jest wymaganą nazwą lub jest wyprowadzana z `brand` / `model`. `drive`: `unknown`, `electric`, `classic`. `kind`: `unknown`, `mtb`, `gravel`, `road`, `trekking`, `city`, `bmx`, `cargo`, `folding`, `other`. `items` – maksymalnie 300, żadnych dowolnych dodatkowych pól: `slot`, `maker`, `model`, `code`, `spec`, `raw`. `slot` to identyfikator z listy na dole albo pusty tekst. W `raw` używaj tylko technicznego cytatu, bez danych osobowych i linków. Maksymalny tekst JSON to 150 kB.

```json
{
  "schema":"bike-setup-1",
  "bike":{"name":"Fikcyjny rower testowy","brand":"Przykład","model":"Test A","year":"2024","frameSize":"M","color":"","drive":"classic","kind":"gravel"},
  "items":[{"slot":"cassette","maker":"Przykład","model":"TEST","code":"","spec":"11–34T; 11 rzędów (fikcyjna wartość testowa)","raw":"Fikcyjny katalog"}]
}
```

## Istniejący rower: `bike-proposals-1`

Dla roweru już założonego nie twórz drugiej kartoteki. Wybierz właściwy rower, Moje AI, przekaż asystentowi tylko publiczne dane techniczne i wykorzystaj format:

```json
{"schema":"bike-proposals-1","items":[{"slot":"chain","maker":"","model":"","code":"","spec":"11 rzędów – przykład","raw":""}]}
```

## Co AI może, a czego nie może

- Może pomóc odczytać wybrane dane katalogowe, wyjaśnić standardy, przygotować techniczne propozycje i listę parametrów do sprawdzenia. Rozróżnia wariant producenta od części potwierdzonej i proponuje źródło.
- Nie może odzyskać hasła, synchronizować, logować się jako użytkownik, publikować faktury, usuwać danych ani przyjmować zapewnienia o kompatybilności bez weryfikacji. Nie ma połączenia API z prywatną kartoteką. Użytkownik kontroluje wszystkie operacje.
- Dokumenty PDF/TXT można odczytać lokalnie w aplikacji bez udziału zewnętrznego AI. Złożone skany mogą wymagać OCR po stronie użytkownika.
- Dane konta synchronizują się jako prywatne po uruchomieniu funkcji. Aktywności i logotypy pozostają lokalne; w trybie gościa całość pozostaje lokalna. Zaawansowana kopia JSON jest zawsze prywatna.

## Dozwolone identyfikatory części
- frame – Rama
- fork – Widelec
- shock – Amortyzator tylny
- headset – Stery
- stem – Mostek
- handlebar – Kierownica
- grips – Chwyty / owijka
- front-wheel – Koło przednie
- rear-wheel – Koło tylne
- front-tire – Opona przednia
- rear-tire – Opona tylna
- front-insert – Wkładka opony przedniej
- rear-insert – Wkładka opony tylnej
- front-valve – Wentyl przedni
- rear-valve – Wentyl tylny
- front-rimstrip – Taśma obręczy przedniej
- rear-rimstrip – Taśma obręczy tylnej
- front-axle – Oś przednia
- rear-axle – Oś tylna
- front-hub – Piasta przednia
- rear-hub – Piasta tylna
- freehub – Bębenek piasty tylnej
- front-brake – Hamulec przedni
- rear-brake – Hamulec tylny
- front-rotor – Tarcza przednia
- rear-rotor – Tarcza tylna
- front-pads – Klocki przednie
- rear-pads – Klocki tylne
- crank – Korba
- bottom-bracket – Suport
- chainring – Zębatka korby
- cassette – Kaseta / wolnobieg
- chain – Łańcuch
- front-derailleur – Przerzutka przednia
- rear-derailleur – Przerzutka tylna
- pulleys – Kółka przerzutki
- shifter – Manetki
- pedals – Pedały
- chain-guide – Prowadnica łańcucha
- hanger – Hak przerzutki
- saddle – Siodło
- seatpost – Sztyca
- seatpost-remote – Manetka sztycy
- motor – Silnik
- battery – Akumulator
- charger – Ładowarka
- ebike-display – Komputer / wyświetlacz
- ebike-remote – Pilot sterowania e-bike
- battery-cover – Osłona akumulatora
- motor-cover – Osłona silnika
- speed-sensor – Czujnik prędkości
- front-fender – Błotnik przedni
- rear-fender – Błotnik tylny
- phone-mount – Uchwyt telefonu
- bottle-cage – Koszyk bidonu
- front-light – Oświetlenie przednie
- rear-light – Oświetlenie tylne
- rack – Bagażnik
- kickstand – Podpórka
- other – Inne / do ustalenia
