# Instagram Video Saver

A Chrome extension that saves Instagram **videos**: reels, video posts, and the video slides inside carousels. You choose which ones and what size, and each is saved as an MP4 with a clear name. Photos are skipped.

![The window of Instagram Video Saver](pictures/window.webp)

<sub>The real window. The video in it is made up.</sub>

## Install

![Four steps: download, open the page, load it, pin it](pictures/install.webp)

1. Click the green **Code** button on this page, then **Download ZIP**. Unpack it in a place where it can stay: Chrome keeps reading the files from there.
2. Type `chrome://extensions` in the address bar and press Enter. Switch on **Developer mode**, at the top right.
3. Click **Load unpacked** and pick the unpacked folder: the one with `manifest.json` in it.
4. Click the puzzle piece beside the address bar, then the pin at the orange phone icon.
5. **Reload any Instagram tabs you already have open.**

It also loads in Microsoft Edge: there the page is `edge://extensions`.

**Update:** download the ZIP again, put the new files in the same place, and press the round arrow of the extension on `chrome://extensions`. **Remove:** press **Remove** there.

## Use

1. Browse Instagram as normal: open a reel or post, or scroll your feed or a profile.
2. Click the icon:
   - **This post** comes first, with each video slide on its own line, a size choice, and **Save**. Carousels also get **Save all N videos**.
   - **Other videos seen on this page** lists every other video Instagram loaded while you scrolled.
3. If a video you're looking at isn't listed, let it play, or reload the page, then click the icon again.

## Settings

<img src="pictures/settings.webp" width="460" alt="The settings of Instagram Video Saver">

- Default quality: best available or smallest file.
- File name pattern, using `{username}` `{caption}` `{date}` `{code}` `{quality}` `{n}`. The default is `{username} - {caption}`. Carousel videos get `(2 of 5)` added automatically.
- Folder (default `Instagram`).
- Remove #hashtags and @mentions. Only the caption's first line is used.
- Longest caption allowed in the file name.
- Ask where to save.

## How it works

The extension makes **no requests to Instagram of its own**. A small script in your Instagram tabs notes the videos that Instagram's page itself loads for you: from the page's built-in data and from the page's own requests as you scroll. The popup shows that list, and Chrome downloads the video files you pick.

**Tested on a stand-in Instagram page, not the real site.** I couldn't check it against live Instagram.

## If something does not work

| What you see | What to do |
|---|---|
| Chrome says the manifest is missing | Open the folder once more: pick the one with `manifest.json` in it |
| No videos are listed | Reload the Instagram page, let the video play, then click the icon again |
| It worked before and now it does not | Instagram changed something. Look here for a newer version |

## Please use it fairly

Save only what is yours or what you have permission to save. Instagram has its own rules about downloading, so check them. This extension is not made or approved by Instagram.

## Licence

My own code is MIT, see [LICENSE](LICENSE): use it, change it and share it, and keep the copyright line. The photos seen in the pictures are free ones from Unsplash and Wikimedia Commons and are not part of it.

Made by Jonathan George: [YouTube](https://www.youtube.com/@onlyjon_more), [Instagram](https://www.instagram.com/onlyjon.more/), [LinkedIn](https://www.linkedin.com/in/jonathgeo/). More of my projects: [github.com/onlyjon-more](https://github.com/onlyjon-more)
