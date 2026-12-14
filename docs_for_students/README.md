# Lessons: build the garbage app

Thirteen short lessons on the HTML, CSS and JavaScript behind this app, with live code to edit in every one.

## To start

1. On GitHub, go to the main page of this project, press **Code**, then **Download ZIP**.
2. Unzip it.
3. Open `docs_for_students/index.html` in a browser.

There is nothing to install, and it works offline. Keep the folder inside the project, because the lessons
link to the real app.

## For whoever looks after the lessons

- `lessons.js` is the list of lessons. The contents page and the menus come from it.
- Each lesson is one HTML file. Its playgrounds are `<section class="play">` blocks; the top of `play.js` explains what goes in them.
- To add a lesson, copy an existing file, change `data-lesson` to the new file name, and add a line to `lessons.js`.
- Keep lines of example code to 60 characters, one step per line, so they fit without wrapping on a computer.
- The "In the real app" notes ask students to search the app for a piece of code (`<code class="find">`).
  If that code changes in the app, update the note.
- Addresses in the lessons are made up. Student code runs in a sandboxed frame and is saved only in their own browser.
