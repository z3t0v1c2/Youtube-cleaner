# YouTube Temizleyici / YouTube Cleaner

**Türkçe** · [English](#english)

Chromium tabanlı tarayıcılar (Chromium, Chrome, Brave, Edge…) için Manifest V3 eklentisi.

- **Beğenileri kaldır**: beğendiğin her videonun beğenisini geri alır.
- **Daha sonra izle listesini temizle**: listedeki her şeyi siler.
- İki işlem için de **Şimdi çalıştır** düğmesi ve **otomatik zamanlama** (aralıklı ya da her gün belirli saatte).
- Arayüz dili popup'ın sağ üstünden **Türkçe / English** olarak değiştirilir.

## Kurulum
1. Zip'i bir klasöre çıkar.
2. `chrome://extensions` aç, **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** → `youtube-temizleyici` klasörünü seç.
4. YouTube'da oturum açık olsun, eklenti simgesine tıkla. İlk denemeyi küçük bir listeyle yap.

## Nasıl çalışır?
YouTube sekmesinde, sayfanın kendi oturumuyla YouTube'un iç API'sine (InnerTube) istek atar; menülere tıklamaz,
bu yüzden arayüz dilinden etkilenmez. Önce listenin tamamı okunur, sonra videolar 100'erli turlarla kaldırılır.
Başarı, YouTube'un her isteğe verdiği onaya (ör. `likeStatus: INDIFFERENT`) göre sayılır. 429 gelirse otomatik bekleyip yeniden dener.

**Not:** YouTube "Beğenilen videolar" listesini bazen birkaç dakika geç günceller. Beğeniler kalkmış olsa bile liste kısa
süre eski görünebilir. Liste güncellenmeden tekrar çalıştırırsan aynı videolar yeniden işlenir (zararsız ama gereksiz).

## Zamanlama
- Tarayıcı **açık** olmalı. Kapalıyken kaçan çalışma, tarayıcı açılınca ~20 sn sonra telafi edilir.
- Açık YouTube sekmesi yoksa arka planda bir sekme açılır, iş bitince kapanır.
- İşlem, YouTube'da oturum açık olan **varsayılan hesaba** uygulanır.

## Sorun giderme
YouTube sekmesinde F12 > Konsol, `YT Temizleyici` diye filtrele: ilk liste örneği ve YouTube'un ilk yanıtları orada
yazılır (`first-list`, `removelike`, `*-error`). Hata bildirirken bu satırları paylaş.

---

<a id="english"></a>
# English

A Manifest V3 extension for Chromium-based browsers (Chromium, Chrome, Brave, Edge…).

- **Remove all likes**: removes your like from every video you have liked.
- **Clear Watch later**: deletes everything in the list.
- Both have a **Run now** button and **automatic scheduling** (fixed interval, or daily at a set time).
- Switch the interface language with the **Türkçe / English** menu at the top of the popup.

## Install
1. Unzip to a folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. **Load unpacked** → pick the `youtube-temizleyici` folder.
4. Be signed in to YouTube and click the extension icon. Try it on a small list first.

## How it works
It calls YouTube's internal API (InnerTube) from a YouTube tab using the page's own session, so it doesn't click menus
and isn't affected by the UI language. It first reads the whole list, then removes videos in batches of 100. Success is
counted from YouTube's confirmation for each request (e.g. `likeStatus: INDIFFERENT`). On HTTP 429 it backs off and retries.

**Note:** YouTube can take a few minutes to refresh the "Liked videos" list, so it may look unchanged for a while even
though the likes are gone. Running again before it refreshes re-processes the same videos (harmless, just wasteful).

## Scheduling
- The browser must be **open**. A run missed while it was closed is made up ~20 s after it starts.
- If no YouTube tab is open, a background tab is opened and closed when done.
- It acts on the **default account** signed in to YouTube.

## Troubleshooting
Open F12 > Console on the YouTube tab and filter by `YT Temizleyici` to see the first list sample and YouTube's first
responses (`first-list`, `removelike`, `*-error`). Share those lines when reporting a problem.

## Known limits
It uses YouTube's unofficial internal API, which can change. Very large lists can take minutes; keep the YouTube tab open until it finishes.
