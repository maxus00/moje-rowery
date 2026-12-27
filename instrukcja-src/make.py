from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor, white, black
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from pathlib import Path
pdfmetrics.registerFont(TTFont('DV','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DVB','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
pdfmetrics.registerFontFamily('DV',normal='DV',bold='DVB')
W,H=A4; M=40; INK=HexColor('#18120e'); Y=HexColor('#ffb400'); RED=HexColor('#ef1824'); BG=HexColor('#f7f5f0'); SOFT=HexColor('#fff2cd')
url='https://maxus00.github.io/moje-rowery/'
out='Moje-rowery-instrukcja-v2.pdf'; c=canvas.Canvas(out,pagesize=A4);c.setTitle('Moje rowery – instrukcja użytkownika v2');c.setAuthor('Moje rowery')
def p(txt,x,y,w,font=10.4,leading=15,color=INK,bold=False):
    style=ParagraphStyle('p',fontName='DVB' if bold else 'DV',fontSize=font,leading=leading,textColor=color,spaceAfter=0)
    a=Paragraph(txt,style); _,hh=a.wrap(w,1000);a.drawOn(c,x,y-hh);return y-hh
def page(n,kicker,title,desc):
    c.setFillColor(BG);c.rect(0,0,W,H,fill=1,stroke=0)
    c.setFillColor(black);c.rect(0,H-122,W,122,fill=1,stroke=0)
    c.setFillColor(Y);c.rect(0,H-126,W*0.68,4,fill=1,stroke=0);c.setFillColor(RED);c.rect(W*.68,H-126,W*.32,4,fill=1,stroke=0)
    p('MOJE ROWERY  •  INSTRUKCJA V2.2.3',M,H-23,W-2*M,9,13,Y,True)
    p(kicker.upper(),M,H-44,W-2*M,9,13,white)
    p(title,M,H-61,W-2*M,24,29,white,True)
    y=p(desc,M,H-146,W-2*M,11.3,17)
    c.setStrokeColor(HexColor('#dfd9cf'));c.line(M,39,W-M,39); p('Moje rowery  |  wersja 2.2.3  |  '+str(n)+' z 5',M,28,W-2*M,8,10,HexColor('#65594a'))
    return y-17
def box(y,num,title,body,sub=None):
    textheight=15
    content_width=W-2*M-55
    st=ParagraphStyle('q',fontName='DV',fontSize=10.3,leading=14.5,textColor=INK)
    pp=Paragraph(body,st);_,h=pp.wrap(content_width,1000)
    if sub:
       sp=Paragraph(sub,st); _,sh=sp.wrap(content_width,1000)
    else: sh=0
    bh=27+h+sh+(8 if sub else 0)+15
    c.setFillColor(white);c.roundRect(M,y-bh,W-2*M,bh,10,fill=1,stroke=0)
    c.setFillColor(Y);c.roundRect(M+12,y-38,29,26,6,fill=1,stroke=0)
    p(num,M+18,y-17,20,11,13,INK,True)
    q=p(title,M+53,y-11,content_width,12,16,INK,True)-6
    q=p(body,M+53,q,content_width,10.3,14.5)-5
    if sub:p(sub,M+53,q,content_width,10.3,14.5)
    return y-bh-9
def notice(y,title,body):
    st=ParagraphStyle('q',fontName='DV',fontSize=10.3,leading=14.5); _,h=Paragraph(body,st).wrap(W-2*M-28,1000)
    bh=35+h+9
    c.setFillColor(SOFT);c.roundRect(M,y-bh,W-2*M,bh,9,fill=1,stroke=0)
    p(title,M+14,y-10,W-2*M-28,11,15,INK,True);p(body,M+14,y-28,W-2*M-28,10.3,14.5)
    return y-bh-10
y=page(1,'Pierwsze uruchomienie','Twój rower w jednym miejscu','Kartoteka rowerowa pozwala uporządkować podzespoły, historię wymian, zakupy i przeglądy. Po pierwszym uruchomieniu otwiera się samouczek; naciśnij Odtwórz film albo Pomiń. Film ma polskie napisy i nagranego lektora. Dźwięk jest domyślnie włączony. Jeśli go nie słychać, wybierz Odtwórz z dźwiękiem albo otwórz film bezpośrednio. Później znajdziesz go pod ? Instrukcja.')
c.setFillColor(white);c.roundRect(M,y-80,W-2*M,80,10,fill=1,stroke=0)
p('OTWÓRZ APLIKACJĘ',M+14,y-13,W-2*M-105,10,14,INK,True)
p(f'<link href="{url}" color="#a04d00">{url}</link>',M+14,y-35,W-2*M-105,10,15)
p('Safari, Chrome lub inna aktualna przeglądarka.',M+14,y-56,W-2*M-105,8.6,12)
widget=qr.QrCodeWidget(url); b=widget.getBounds(); d=Drawing(60,60,transform=[60/(b[2]-b[0]),0,0,60/(b[3]-b[1]),0,0]);d.add(widget);renderPDF.draw(d,c,W-M-74,y-70)
y-=92
y=box(y,'01','Dodaj rower','Wybierz <b>Dodaj rower</b> i wpisz znane dane. <b>Kompaktowy</b> pokazuje jedno zadanie z menu, <b>Pełny</b> wszystkie zakładki. Wybierz napęd elektryczny lub tradycyjny oraz rodzaj roweru. Możesz mieć kilka odrębnych kartotek.')
y=box(y,'02','Masz fakturę lub numer ramy?','W <b>Więcej działań</b> użyj <b>Rozpoznaj z faktury</b> i wskaż PDF z tekstem lub wklej tekst. Sprawdź propozycje, popraw brakujące pola i potwierdź. Numer ramy pozostaje prywatny. Okno identyfikacji rozdziela katalog modelu i kontakt ze wsparciem producenta.')
y=box(y,'03','Zacznij od czystej karty lub przykładu','<b>Więcej działań → Dane przykładowe</b> działają tylko w pustej sesji. Możesz bezpiecznie poćwiczyć na fikcyjnych danych, a następnie rozpocząć własną kartotekę od nowej sesji.')
y=notice(y,'WAŻNE: zapis przed zamknięciem','Dane są tylko w tej sesji. Po zmianach widzisz przypomnienie. Wybierz <b>Zapisz kopię JSON</b> (do 16 MiB) i sprawdź, czy plik jest w Plikach. <b>Wczytaj kopię JSON</b> domyślnie łączy różne rekordy. Zastąpienie wymaga zapisania kopii obecnych danych i osobnego potwierdzenia. Nie ma automatycznego zapisu.')
assert y>50,y;c.showPage()
y=page(2,'Kartoteka i zakupy','Od specyfikacji do montażu','Rozróżniamy to, co producent mógł zamontować, to, co zostało kupione, oraz to, co naprawdę jest na Twoim rowerze.')
y=box(y,'01','Fabryczne / Wczytaj specyfikację','Załącz PDF lub TXT, albo wklej opis ze strony. Program lokalnie rozpoznaje typowe nazwy podzespołów i pokazuje resztę do ręcznego przypisania. Rozpoznane pozycje są zaznaczone domyślnie. Odznacz niepotrzebne i zapisz.')
y=box(y,'02','Fabryczne jako punkt wyjścia','W <b>Części roweru</b> od razu zobaczysz zapisane części fabryczne. W Kompaktowym użyj <b>Pokaż też puste pozycje</b> lub wyszukaj część. Rozwiń szczegóły albo Więcej. Formularze podpowiadają istniejące oznaczenia i parametry. Katalog nie potwierdza fizycznego montażu.')
y=box(y,'03','Zakupy do weryfikacji','Dodaj zakup i jego dokument, status odbioru oraz ewentualną reklamację. Sam zakup nie zmienia specyfikacji. Wybierz „Potwierdź montaż na wybranym rowerze” dopiero po faktycznej wymianie.')
y=box(y,'04','Zapas i Historia','Część dostępną na przyszłość oznacz jako <b>Zapas</b>, także gdy pochodzi z innego roweru. Po montażu zużyta sztuka znika z zapasu. Wymiany i demontaże zachowują poprzedni zapis w <b>Historii</b>.')
y=box(y,'05','Warsztat i eksploatacja','Narzędzia, smary, uszczelniacze i inne niemontowane wyposażenie nie powinny trafić do listy podzespołów. W sekcji warsztatowej można zachować model, sklep, termin zakupu i uwagi.')
y=notice(y,'Dobór części zamiennych','W <b>Dobór części</b> wybierz pozycję. Program przygotuje wyszukiwanie OEM, alternatywy i parametry. Katalog nie gwarantuje zgodności: przed zakupem sprawdź mocowanie i dokumentację.')
assert y>48,y;c.showPage()
y=page(3,'Przeglądy, dokumenty i rozwój','Twój rower, Twoje dane','Wszystko od serwisu po świadome udostępnianie informacji. Aplikacja jest rozwijana etapami: poniżej rzeczy dostępne dziś i kierunek dalszego rozwoju.')
y=box(y,'01','Przeglądy i serwis','Wybierz podzespół i kliknij <b>Dodaj przegląd</b>. Wpisz zakres prac, serwis, datę oddania i odbioru, koszt i planowany następny termin. Możesz poprawić zapis po odbiorze. Na razie program nie wysyła automatycznych przypomnień.')
y=box(y,'02','Dokumenty','Zapisuj odniesienia do faktur, zamówień, instrukcji i reklamacji. Prywatne linki mogą wymagać zalogowania do Twojej poczty lub dysku. Pliki źródłowe nie są publikowane w aplikacji.')
y=box(y,'03','Moje AI i Grupy','Jeśli używasz własnego asystenta AI, możesz przekazać mu przygotowaną instrukcję i przejrzeć otrzymane propozycje JSON. Grupy i logo są lokalnym prototypem. Udostępnianie wybranej specyfikacji otwiera mechanizm systemowy, np. WhatsApp; sam wybierasz odbiorcę.')
y=notice(y,'Prywatność','Nigdy nie udostępniaj całej prywatnej kopii JSON osobom postronnym. Może zawierać numer ramy, dokumenty i koszty. Przed wysłaniem pojedynczej specyfikacji przeczytaj jej treść. Dane publicznego programu są oddzielone od Twojej prywatnej kartoteki.')
y=notice(y,'Co dalej?','Wspólne konta opisuje strona 5. Bezpośrednia synchronizacja aktywności wymaga odpowiednich zgód i osobnej integracji. Na dziś aktywności można wprowadzić ręcznie lub z GPX/TCX.')
assert y>48,y;c.showPage()
y=page(4,'Aktywności z roweru i zegarka','Rejestr jazd i przebieg','Dane ukończonych przejazdów przypisuj do wybranego roweru. Możesz używać programu bez konta i bez sztucznej inteligencji.')
y=box(y,'01','Dodaj aktywność ręcznie','W zakładce <b>Aktywności</b> wybierz „Dodaj aktywność”. Wskaż źródło (np. Bosch eBike Flow, Apple Watch / Trening, iPhone, Strava, Komoot, Garmin, Wahoo, Suunto, Polar). Podaj datę i godzinę, dystans oraz opcjonalnie czas jazdy.')
y=box(y,'02','Import GPX lub TCX','Wyeksportuj ukończoną jazdę z aplikacji rejestrującej. W Moje rowery wybierz właściwy rower, następnie <b>Wczytaj GPX lub TCX</b>. Sprawdź propozycję i potwierdź jej zapis. Plik GPX musi mieć zarejestrowaną trasę z czasem; planowanego przejazdu nie doliczamy.')
y=box(y,'03','Uważaj na duplikaty','Bosch może synchronizować ten sam przejazd ze Stravą, Komoot i Apple Health. Program ostrzega przy podobnym dystansie i czasie rozpoczęcia. Nie potwierdzaj duplikatu, jeśli to ten sam przejazd.')
y=box(y,'04','Zapis i korekta','Sekcja pokazuje sumę zaimportowanych jazd, kilometrów i godzin. Możesz poprawić wpis lub usunąć tylko wybraną aktywność po wyraźnym potwierdzeniu. Przed zamknięciem zapisz nową kopię JSON.')
y=notice(y,'Prywatność i ograniczenia','Zapisujemy podsumowanie, nie współrzędne GPS ani dane zdrowotne. Czas GPX może obejmować postoje. Suma jazd nie jest pomiarem licznika roweru ani godzin pracy silnika. Bezpośrednie integracje, FIT i Apple Health nie są jeszcze obsługiwane; możesz korzystać z ręcznego podsumowania.')
assert y>48,y;c.showPage()
y=page(5,'Wspólne konta','Gość lub prywatne konto','Konto jest dodatkową opcją dostępną po uruchomieniu i dopuszczeniu wspólnej usługi. Gość nadal ma wszystkie lokalne narzędzia. Nie ma automatycznego wysyłania prywatnej kartoteki.')
y=box(y,'01','Zaloguj się świadomie','W panelu Moje konto rozwiń Zaloguj się przez Google i pobierz kopię JSON. Sprawdź zapis w Plikach i zaznacz potwierdzenie. Wybierz logowanie przez Google; po powrocie potwierdź istniejącą sesję. Zmiana konta pokazuje oddzielną kartotekę.')
y=box(y,'02','Przenieś dane z kopii','Rozwiń Ustawienia zaawansowane → Kopie zapasowe i import → Przenieś dane z kopii JSON lub użyj Wczytaj kopię JSON w kartotece. Domyślne połączenie nie nadpisuje konfliktów. Sprawdź zakres, zapisz kopię bieżących danych i potwierdź. To nadal lokalny zapis.')
y=box(y,'03','Zapisz lub odczytaj z chmury','Wybierz Zapisz w chmurze. W pilotażu używaj tylko danych fikcyjnych. Sprawdź dokładny zakres kopii, zaznacz świadomie, pobierz kopię i potwierdź zapis. Na drugim urządzeniu wybierz Pobierz z chmury. Pojedynczy rekord nie jest pełną kartoteką. Logo i pliki PDF nie są wysyłane.')
y=box(y,'04','Udostępniaj tylko to, co wybrałeś','Pełna kartoteka pozostaje prywatna. Rozwiń Udostępnianie. Rekord techniczny można udostępnić wybranym lub wszystkim zalogowanym dopiero po osobnym wyborze i podglądzie pól. Nie udostępniaj numeru ramy, faktur, historii ani prywatnych uwag.')
y=notice(y,'Wylogowanie','Wyloguj otwiera osobne potwierdzenie. Zabezpiecz zmiany, potwierdź zapis i dopiero zakończ sesję. Jeżeli logowanie jest niedostępne, zostań gościem i zapisuj JSON. Nigdy nie usuwaj istniejących danych, aby uruchomić konto.')
assert y>48,y;c.showPage();c.save()
print(out)
