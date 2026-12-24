import { get, post } from "../api.js";

export function renderStoryList(app) {
  app.innerHTML = `
    <h2>Stories</h2>
    <p id="story-list-status" role="status"></p>
    <ul id="story-list"></ul>
    <p id="pager">
      <button type="button" id="prev-page">Previous</button>
      <span id="page-info"></span>
      <button type="button" id="next-page">Next</button>
    </p>

    <h2>New story</h2>
    <form id="story-form">
      <p>
        <label for="story-title">Title</label>
        <input id="story-title" name="title" required>
      </p>
      <p>
        <label for="story-summary">Summary</label>
        <textarea id="story-summary" name="summary" rows="3"></textarea>
      </p>
      <button type="submit">Create</button>
      <p id="story-form-message" role="status"></p>
    </form>

    <h2>Import a story</h2>
    <form id="import-form">
      <p>
        <label for="import-file">JSON file (from "Export as JSON")</label>
        <input type="file" id="import-file" name="file" accept="application/json,.json" required>
      </p>
      <button type="submit">Import</button>
      <p id="import-message" role="status"></p>
    </form>
  `;

  const list = app.querySelector("#story-list");
  const status = app.querySelector("#story-list-status");
  const form = app.querySelector("#story-form");
  const message = app.querySelector("#story-form-message");

  const prev = app.querySelector("#prev-page");
  const next = app.querySelector("#next-page");
  const pageInfo = app.querySelector("#page-info");
  const perPage = 10;
  let page = 1;

  prev.addEventListener("click", () => {
    page -= 1;
    loadStories();
  });
  next.addEventListener("click", () => {
    page += 1;
    loadStories();
  });

  async function loadStories() {
    status.textContent = "Loading stories...";
    prev.disabled = next.disabled = true;
    try {
      const { items: stories, total } = await get(`/stories?page=${page}&perPage=${perPage}`);
      const pages = Math.max(1, Math.ceil(total / perPage));
      pageInfo.textContent = `Page ${page} of ${pages}`;
      prev.disabled = page <= 1;
      next.disabled = page >= pages;

      list.innerHTML = "";
      for (const story of stories) {
        const li = document.createElement("li");
        li.className = "story-item";

        const info = document.createElement("div");
        info.className = "story-info";

        const link = document.createElement("a");
        link.href = `#/stories/${story.id}`;
        link.textContent = story.title;
        link.className = "story-title";

        const summary = document.createElement("p");
        summary.className = "story-summary";
        summary.textContent = story.summary || "No summary provided.";

        const badge = document.createElement("span");
        badge.className = story.published
          ? "story-status published"
          : "story-status draft";
        badge.textContent = story.published ? "Published" : "Draft";

        info.append(link, summary, badge);

        const play = document.createElement("a");
        play.href = `#/play/${story.id}`;
        play.textContent = "Play";
        play.className = "story-play";
        play.setAttribute("aria-label", `Play "${story.title}"`);

        li.append(info, play);
        list.append(li);
}
      status.textContent = stories.length === 0 ? "No stories yet." : "";
    } catch (error) {
      // Do not leave the previous page on screen as if it were the answer
      list.innerHTML = "";
      pageInfo.textContent = "";
      prev.disabled = page <= 1;
      status.textContent = `Could not load the stories: ${error.message}`;
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const data = Object.fromEntries(new FormData(form));

    message.textContent = "Creating...";
    try {
      await post("/stories", data);
      form.reset();
      message.textContent = "Story created.";
      // Newest stories come first: go back to page 1 so the new one is visible
      page = 1;
      loadStories();
    } catch (error) {
      message.textContent = `Could not create the story: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  const importForm = app.querySelector("#import-form");
  const importMessage = app.querySelector("#import-message");

  importForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = importForm.querySelector("button[type=submit]");
    button.disabled = true;
    importMessage.textContent = "Importing...";
    try {
      let data;
      try {
        data = JSON.parse(await importForm.elements.file.files[0].text());
      } catch {
        throw new Error("this file is not valid JSON");
      }
      const story = await post("/stories/import", data);
      location.hash = `#/stories/${story.id}`;
    } catch (error) {
      importMessage.textContent = `Could not import the story: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  loadStories();
}
