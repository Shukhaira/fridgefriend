# FridgeFriend – Stop wasting food at home

## What is this project?

FridgeFriend is a web app that helps a household eat its food before it goes off.
You add what is in your fridge, freezer and pantry with the date on the package. The app shows what to use first, suggests recipes for it, and reports how much you use and throw away.

It is built with plain HTML, CSS and JavaScript. The 3D fridge uses the three.js library.

### Features

- **3D fridge:** the top shelf holds food to use first, the middle shelf this week's food, and the bottom shelf everything else. The doors close and reopen when you switch between fridge, freezer and pantry.
- **Full-page motion:** one 3D scene sits behind every page. The camera moves in as you scroll and travels to a new angle on each page, while lists, numbers and charts animate. It all switches off when a device is set to reduce motion.
- **Food list:** add, edit, delete, undo, search and sort. Mark food as used or binned.
- **Date help:** suggests a date for 47 common foods, depending on where you keep them.
- **Two kinds of date:** *use by* is about safety, *best before* is about quality. The app treats them differently.
- **Recipes:** 14 recipes, ranked by how much urgent food they use up.
- **Shopping list:** warns when you still have something at home, suggests food to buy again, and puts bought items away.
- **Waste report:** six months of used and binned food, money lost, and what you bin most. Export as CSV.
- **Display:** light and dark themes, on phone and desktop.

> **Food safety:** the suggested dates are rough starting points, not official advice. Always follow the date and storage instructions on the package, and do not eat food past its use-by date.

## What does each file do?

```
fridgefriend/
├── index.html    page structure
├── style.css     design
├── data.js       foods, places, currencies and recipes
├── logic.js      dates, food matching, recipe ranking, waste totals
├── store.js      saving and loading, and the sample kitchen
├── scene.js      the 3D fridge
├── app.js        pages, forms and buttons
└── README.md     this guide
```

The scripts load in the order `data.js`, `logic.js`, `store.js`, `scene.js`, `app.js`. Keep that order in `index.html`.

## How to run it

You need a modern browser and an internet connection, because three.js and the font load from the web. There is nothing to install or build.

**Quick way:** double-click `index.html`.

**VS Code:**

1. Choose **File > Open Folder** and select `fridgefriend`.
2. Install the **Live Server** extension by Ritwick Dey.
3. Right-click `index.html` and choose **Open with Live Server**.

**Python:** run `python -m http.server 5500` in the folder (`python3` on a Mac), then open `http://localhost:5500`.

## How to use it

1. Click **Start with my own kitchen** to clear the sample food.
2. Click **Add food**, type a name, pick the place and check the date.
3. Look at **Use first** each day, or open **Recipes** for ideas.
4. Click **Used** or **Binned** when food is gone. This feeds the report.

Keyboard shortcuts: `N` adds food, `/` jumps to search, `Esc` closes a form.

## How to change it

| To change | Edit |
|---|---|
| Page colours | `:root` at the top of `style.css` |
| Background behind the fridge | `--st1`, `--st2` and `--st3` in the same place |
| Fridge finish | `steel` in `scene.js` |
| Foods and suggested days | `FOODS` in `data.js` |
| Other names for a food | `ALIAS` in `data.js` |
| Recipes | `RECIPES` in `data.js` |
| What counts as "use first" | `shelf()` in `logic.js` |
| Camera angle on each page | `POSES` in `scene.js` |
| Page and list animations | "Motion" in `app.js` and `style.css` |
| Sample kitchen | `sample()` in `store.js` |

## Where is the data saved?

In your browser's local storage, on your device only. Clearing the browser's site data deletes it.
To share a kitchen between devices, connect an online database in `store.js`.
