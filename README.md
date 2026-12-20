# YouTube Cleaner

A Chromium extension for cleaning up your YouTube account. Remove videos
from **Liked videos** and clear the **Watch later** playlist manually or
on an automatic schedule.

```{=html}
<p align="center">
```
`<img src="docs/screenshot.webp" alt="YouTube Cleaner extension popup showing cleanup actions and scheduling options" width="360">`{=html}
```{=html}
</p>
```
```{=html}
<p align="center">
```
`<strong>`{=html}English`</strong>`{=html} ·
`<a href="#türkçe">`{=html}Türkçe`</a>`{=html}
```{=html}
</p>
```
## Features

-   **Remove all likes** --- removes videos from your Liked videos list.
-   **Clear Watch later** --- removes every video saved in your Watch
    later playlist.
-   **Automatic scheduling** --- configure each cleanup task
    independently.
    -   Run at a fixed interval (minutes, hours, or days).
    -   Or schedule a daily run at a chosen time.
-   **Manual controls** --- start a task with **Run now**.
-   **Progress and results** --- view progress while a task is running,
    see the number of processed videos, and stop an active task.
-   **English and Turkish interface** --- switch languages from the
    popup. The choice is saved; on first launch, the browser language is
    used to select a default.
-   **Retry handling** --- temporary rate limiting (HTTP 429) is handled
    with automatic waiting and retries.

## Installation

1.  Download or clone this repository.
2.  Open `chrome://extensions` in Chromium.
3.  Enable **Developer mode**.
4.  Select **Load unpacked**.
5.  Choose the extension's project folder (the folder containing
    `manifest.json`).

To update an existing installation, replace the project files and click
the extension's **Reload** button on `chrome://extensions`. Refresh any
open YouTube tabs afterwards.

## Usage

1.  Open the extension popup while signed in to YouTube.
2.  Choose **Run now** under the task you want to perform.
3.  Review the confirmation prompt before starting a destructive
    cleanup.
4.  To automate a task, enable **Run automatically** and configure its
    schedule.
5.  Use the language selector in the top-right corner to switch between
    English and Turkish.

The two cleanup tasks have separate controls and schedules. Enabling
automation for one task does not enable it for the other.

## How it works

The extension uses YouTube's internal web API and the active YouTube
browser session rather than automating clicks through the page menus. It
reads the relevant playlist, processes videos in batches, and updates
the popup with progress and results.

For liked videos, the extension uses YouTube's response to the unlike
request to determine whether the operation was accepted. YouTube may
take some time to refresh the visible **Liked videos** list, so the list
can temporarily show stale entries after a successful cleanup.

For Watch later, the extension attempts batch removal and can fall back
to individual removal when needed.

## Scheduling and browser requirements

-   The browser must be running for scheduled tasks to execute.
-   If a scheduled run is missed while the browser is closed, the
    extension checks for overdue work shortly after the browser starts.
-   If no YouTube tab is open, the extension may open one in the
    background and close it when the task finishes.
-   Large playlists can take several minutes. Avoid closing the relevant
    YouTube tab while a cleanup is in progress.
-   YouTube may temporarily rate-limit requests. The extension waits and
    retries when it encounters HTTP 429 responses.

## Important notes

-   **Use at your own risk.** This project relies on unofficial,
    undocumented YouTube internal API endpoints. YouTube can change them
    at any time, which may cause a feature to stop working.
-   Cleanup actions are destructive. Removed likes and Watch later
    entries may not be recoverable as a group. Review the confirmation
    prompt and test with a small list first.
-   The extension operates on the YouTube account currently active in
    the browser session.
-   The visible Liked videos page may remain out of date for a while
    after likes have been removed. Refresh it later rather than
    immediately repeating the cleanup.
-   Automated tasks cannot run while the browser is completely closed.
-   This project has not been verified against every YouTube account,
    region, or interface version.

## Troubleshooting

### A task reports that videos could not be removed

1.  Update the extension and reload it from `chrome://extensions`.
2.  Refresh open YouTube tabs.
3.  Try again after a short wait.
4.  Open YouTube, press `F12`, and check the **Console** for messages
    prefixed with `[YT Cleaner]`.
5.  When reporting an issue, include the popup's last-run result and the
    relevant `[YT Cleaner]` console messages. Do not share cookies,
    authorization headers, or other account credentials.

### The Liked videos list still shows removed videos

YouTube may return a stale playlist view for a short time. Refresh the
page after a few minutes. Avoid immediately running the cleanup again
against the stale list.

### Scheduled cleanup did not run

Make sure the browser was open at the scheduled time, automatic
scheduling is enabled for the correct task, and the extension is
enabled.

## Privacy

The extension uses the currently signed-in YouTube browser session to
perform the requested actions. Review the extension source code and its
`manifest.json` permissions before installing or using it. Do not
install builds from sources you do not trust.

## Contributing

Bug reports and improvements are welcome. When opening an issue,
include:

-   Chromium version and operating system.
-   Which task failed (Remove all likes or Clear Watch later).
-   The popup's last-run message.
-   Relevant `[YT Cleaner]` console output with personal or
    account-specific information removed.

## License

No license has been specified yet. Until a license is added to this
repository, do not assume that the code is available for reuse,
modification, or redistribution.

------------------------------------------------------------------------

<p align="center">
  <img src="docs/screenshot.webp"
       alt="YouTube Cleaner Screenshot"
       width="360">
</p>

------------------------------------------------------------------------

# Türkçe

YouTube Cleaner, YouTube hesabındaki **Beğenilen videolar** listesini ve
**Daha sonra izle** listesini temizlemek için geliştirilmiş bir Chromium
eklentisidir. İşlemleri elle başlatabilir veya otomatik zamanlamaya
bağlayabilirsin.

## Özellikler

-   **Tüm beğenileri kaldır:** Beğenilen videolar listesindeki
    videoların beğenisini kaldırır.
-   **Daha sonra izle listesini temizle:** Bu listedeki tüm videoları
    kaldırır.
-   **Otomatik zamanlama:** Her işlem için ayrı zamanlama ayarlanabilir.
    -   Belirli aralıklarla (dakika, saat veya gün) çalıştırma.
    -   Her gün belirlenen bir saatte çalıştırma.
-   **Elle çalıştırma:** İlgili bölümdeki **Run now / Şimdi çalıştır**
    düğmesiyle işlemi başlatma.
-   **İlerleme ve sonuçlar:** İşlem sürerken ilerlemeyi, işlenen video
    sayısını ve sonucu görüntüleme; devam eden işlemi durdurma.
-   **Türkçe ve İngilizce arayüz:** Popup'ın sağ üstündeki menüden dil
    değiştirilebilir. Seçim kaydedilir. İlk açılışta varsayılan dil
    tarayıcı diline göre belirlenir.
-   **Yeniden deneme:** HTTP 429 gibi geçici istek sınırlandırmalarında
    bekleyip yeniden deneme.

## Kurulum

1.  Depoyu indir veya klonla.
2.  Chromium'da `chrome://extensions` adresini aç.
3.  **Geliştirici modu** seçeneğini etkinleştir.
4.  **Paketlenmemiş öğe yükle** seçeneğine tıkla.
5.  `manifest.json` dosyasını içeren proje klasörünü seç.

Güncelleme için proje dosyalarını yenileriyle değiştir,
`chrome://extensions` sayfasındaki eklentinin **Yenile** düğmesine bas
ve açık YouTube sekmelerini yenile.

## Kullanım

1.  YouTube'da hesabın açıkken eklenti popup'ını aç.
2.  İstediğin işlemin altındaki **Run now / Şimdi çalıştır** düğmesine
    bas.
3.  İşlem başlamadan önce gösterilen onay uyarısını dikkatlice incele.
4.  Otomatik çalıştırmak için **Run automatically / Otomatik çalıştır**
    seçeneğini etkinleştir ve zamanlamayı ayarla.
5.  Sağ üstteki dil menüsünden Türkçe veya İngilizce seç.

İki temizleme işleminin düğmeleri ve zamanlamaları birbirinden
bağımsızdır.

## Çalışma mantığı

Eklenti, sayfa menülerine tıklayarak işlem yapmak yerine YouTube'un
resmi olmayan ve belgelenmemiş dahili web API'sini, tarayıcıdaki aktif
YouTube oturumuyla kullanır. İlgili listeyi okur, videoları gruplar
hâlinde işler ve popup'ta ilerleme/sonuç bilgisi gösterir.

Beğeni kaldırma işleminde başarı, YouTube'un beğeniyi geri alma isteğine
verdiği yanıt üzerinden değerlendirilir. YouTube'un **Beğenilen
videolar** listesini güncellemesi gecikebilir; bu nedenle işlem başarılı
olsa bile liste bir süre eski hâliyle görünebilir.

**Daha sonra izle** temizliğinde önce toplu kaldırma denenir;
gerektiğinde tek tek kaldırma yöntemine geçilebilir.

## Zamanlama ve tarayıcı gereksinimleri

-   Zamanlanmış işlemlerin çalışması için tarayıcı açık olmalıdır.
-   Tarayıcı kapalıyken kaçırılan bir çalışma, tarayıcı yeniden
    açıldıktan kısa süre sonra kontrol edilir.
-   Açık YouTube sekmesi yoksa eklenti arka planda bir sekme açabilir ve
    işlem bitince kapatabilir.
-   Çok sayıda video içeren listelerin temizlenmesi birkaç dakika
    sürebilir. İşlem sırasında ilgili YouTube sekmesini kapatma.
-   YouTube geçici olarak istekleri sınırlandırırsa eklenti bekleyip
    yeniden dener.

## Önemli notlar

-   **Kullanım sorumluluğu kullanıcıya aittir.** Proje, YouTube'un resmi
    olmayan ve belgelenmemiş dahili API uç noktalarına dayanır. YouTube
    bu uç noktaları değiştirebilir ve özellikler çalışmaz hâle
    gelebilir.
-   Temizleme işlemleri geri alınması zor veya mümkün olmayan
    değişiklikler yapabilir. Onay uyarısını dikkatlice oku ve önce küçük
    bir listeyle deneme yap.
-   İşlemler, tarayıcıda o anda açık olan YouTube hesabında
    gerçekleştirilir.
-   Beğenilen videolar sayfası, beğeniler kaldırıldıktan sonra bir süre
    eski veriyi gösterebilir. Birkaç dakika bekleyip sayfayı yenile;
    eski liste görünürken işlemi hemen tekrar başlatma.
-   Tarayıcı tamamen kapalıyken otomatik işlemler çalışamaz.
-   Proje her YouTube hesabı, bölge veya arayüz sürümünde test edilmiş
    değildir.

## Sorun giderme

### Videolar kaldırılamadı hatası

1.  Eklentiyi güncelle ve `chrome://extensions` sayfasından yeniden
    yükle.
2.  Açık YouTube sekmelerini yenile.
3.  Bir süre bekledikten sonra tekrar dene.
4.  YouTube açıkken `F12` tuşuna bas ve **Console / Konsol** bölümünde
    `[YT Cleaner]` ile başlayan kayıtları kontrol et.
5.  Sorun bildirirken popup'taki son çalışma sonucunu ve ilgili konsol
    kayıtlarını ekle. Çerezleri, yetkilendirme başlıklarını veya hesap
    bilgilerini paylaşma.

### Beğenilen videolar listesi hâlâ eski videoları gösteriyor

YouTube listeyi bir süre eski hâliyle sunabilir. Birkaç dakika sonra
sayfayı yenile. Eski listeye bakarak temizleme işlemini hemen tekrar
çalıştırma.

### Zamanlanmış işlem çalışmadı

Tarayıcının zamanlanan saatte açık olduğundan, ilgili işlem için
otomatik zamanlamanın etkinleştirildiğinden ve eklentinin devre dışı
olmadığından emin ol.

## Gizlilik

Eklenti, istenen işlemleri gerçekleştirmek için tarayıcıda açık olan
YouTube oturumunu kullanır. Eklentiyi yüklemeden veya kullanmadan önce
kaynak kodunu ve `manifest.json` içindeki izinleri incele. Güvenmediğin
kaynaklardan gelen derlemeleri yükleme.

## Katkıda bulunma

Hata bildirimleri ve iyileştirmeler memnuniyetle karşılanır. Sorun
bildirirken Chromium sürümünü, işletim sistemini, hangi işlemin
başarısız olduğunu, popup'taki son çalışma mesajını ve kişisel
bilgilerden arındırılmış `[YT Cleaner]` konsol kayıtlarını ekle.

## Lisans

Henüz bir lisans belirtilmemiştir. Depoya lisans dosyası eklenene kadar
kodun yeniden kullanılabileceğini, değiştirilebileceğini veya
dağıtılabileceğini varsayma.
