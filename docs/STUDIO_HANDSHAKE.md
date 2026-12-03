# Sending images to Folio from another program (protocol 1)

(Section 5 adds pictures that Folio asks for. It is optional and backwards compatible: senders that only send, as in section 2, need no change.)

Folio's launcher (`src/launcher/launch.py`, the program that opens Folio in its own window) accepts images from other programs on the same computer. The first user is Studio's Gallery ("Send to Folio"). Nothing here leaves the computer: the launcher listens on 127.0.0.1 only.

The sender is a **server-side** client (Studio's Python backend), not a web page. The launcher refuses any request that carries an `Origin` header, so a page in a browser can't push images in, and every request needs a token that only programs that can read the user's own files can learn.

## 1. Finding the launcher

When it starts, the launcher writes `launcher.json` into its data folder and removes it on a clean exit:

| System | Data folder |
|---|---|
| any, if set | the `FOLIO_DATA` environment variable |
| Windows | `%APPDATA%\Folio` |
| macOS | `~/Library/Application Support/Folio` |
| Linux | `$XDG_DATA_HOME/Folio`, or `~/.local/share/Folio` |

```json
{"app": "folio", "protocol": 1, "port": 52731, "token": "<32 hex characters>", "pid": 1234}
```

The default port is 52731; if something else holds it the launcher takes the next free one (up to 19 higher), which is why the file says which. The token changes every time the launcher starts. After a crash the file can be stale, so treat it as a hint: `GET http://127.0.0.1:<port>/__folio` must answer `{"app": "folio", "protocol": 1}` before anything is sent. No file, or no answer: Folio isn't running.

## 2. Sending an image

One request per image, in the user's selection order, one after another (wait for each reply).

```
POST http://127.0.0.1:<port>/__folio/inbox?name=<url-encoded filename>[&from=<program name>][&note=<url-encoded text>]
X-Folio-Token: <token>
Content-Type: image/png | image/jpeg | image/webp | image/gif
Content-Length: <bytes>

<the original file, unmodified>
```

- The body is the file exactly as it is on disk, so PNG text chunks (generation parameters) survive.
- `name` is the file name (any folder part is dropped, 120 characters at most). `from` is optional: the sending program's name (40 characters at most), shown to the user as "3 pictures from Studio"; without it Folio says "from another program". `note` is optional text for the image (500 characters at most, longer is cut); Studio can leave it out.
- The bytes must really be the declared type (checked from the file's first bytes).
- Send **no** `Origin` header. An ordinary server-side HTTP client sends none.
- Check the size before sending: the limit is 100 MB per image. A request that is too big is refused without reading the body, which some HTTP clients report as a dropped connection instead of a 413.

| Reply | Meaning |
|---|---|
| `201 {"id": "7", "queued": 3}` | accepted; `queued` is how many are waiting for Folio to collect them |
| `400` | empty body, unsupported type, or the bytes aren't that type |
| `401` | missing or wrong token (stale `launcher.json`: read it again once and retry) |
| `403` | the request had an `Origin` header, or the wrong `Host` |
| `411` | no `Content-Length` |
| `413` | larger than 100 MB |
| `507` | the inbox is full (200 images or 500 MB waiting) |
| connection refused | Folio isn't running |

## 3. What Folio does with them

The launcher holds each image in memory until Folio's window collects it (it checks every couple of seconds). Folio then stores the image in the open project, opens its **Images** tab and shows a note ("3 pictures from Studio"). From there the user clicks an image to place it on the page, or into the selected picture frame, or drags it onto a frame. If Folio is open but the user hasn't looked, the images simply wait in the tab. If the launcher stops, whatever it was still holding is lost.

## 4. Collecting (Folio's own window; for reference)

The launcher puts its token into the page it serves (`<meta name="folio-launcher" content="<token>">`), so only that page knows it. The page uses `GET /__folio/inbox` (list), `GET /__folio/inbox/<id>` (the bytes) and `DELETE /__folio/inbox/<id>`, all with `X-Folio-Token`. Other programs shouldn't use these.

## 5. Pictures Folio asks for (optional)

Folio can ask for a picture for a particular frame: the user right-clicks a frame, chooses “Ask Studio for a picture…”, and says what to draw. The request waits at the launcher until a program answers it. A launcher that supports this lists it in `GET /__folio`: `{"app": "folio", "protocol": 1, "features": ["requests"]}`. Older launchers have no `features`; don't poll them.

**Listing what's wanted** (poll every few seconds while Studio is open, or when the user asks):

```
GET http://127.0.0.1:<port>/__folio/requests
X-Folio-Token: <token>
```

`200` with a list, oldest first:

```json
[{"id": "r3", "prompt": "A lighthouse at night, in ink", "width": 1200, "height": 800, "label": "Low Tide · Cover · Hero frame", "created": 1764000000}]
```

- `prompt` is what the user typed (at most 1000 characters). Two optional fields come only when the user filled them in: `negative_prompt` (what to leave out, at most 1000 characters) and `seed` (an integer; -1 means random). `width` × `height` is the frame's size in pixels at the project's print resolution; it's the shape that matters most, so generate at that aspect ratio and whatever size suits the model. `label` says where the frame is (project · page · frame), for showing to the user. `created` is seconds since 1970.
- The same refusals as the inbox apply: `401` without the right token, `403` with an `Origin` header.

**Keep listening while you're willing to take requests.** Folio only offers "Ask Studio for a picture…" while a program has listed requests in the last 30 seconds, so poll every 3–20 seconds for as long as Studio is open and ready, and stop when it isn't (the option leaves Folio's menus about 30 seconds later). Folio's own window never lists requests, so a listing always means a program is there.

**Answering**: send the picture to the inbox exactly as in section 2, adding `&for=<request id>` to the query:

```
POST /__folio/inbox?name=lighthouse.png&from=Studio&for=r3
```

The request leaves the queue as soon as the picture arrives, and Folio puts the picture straight into the frame that asked for it (it also lands in the Images tab). A picture `for` a request Folio no longer knows about just goes into the Images tab.

**Declining or taking a request without answering**: `DELETE /__folio/requests/<id>` with the token (`204`, or `404` if it's gone). Folio's window uses the same call when the user takes a request back. Requests live in the launcher's memory only (at most 100); they're gone when it stops, and Folio's frames stop waiting for them.

## Changing the contract

`protocol` is `1`. Anything added later stays backwards compatible, or the number goes up and a sender should say it can't talk to that version rather than guess.
