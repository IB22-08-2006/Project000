import { get, post } from "../api.js";

export function renderStoryList(app) {
  app.innerHTML = `
    <div class="library-page">

      <section class="library-heading">
        <p class="eyebrow">A little world of stories</p>

        <h2>
          Stories worth
          <span>getting lost in.</span>
        </h2>

        <p class="library-intro">
          Your collection of stories, ideas and unexpected endings.
          Pick up where you left off, or create something new.
        </p>

        <span class="library-ornament" aria-hidden="true">✧</span>
      </section>

      <section class="library-section">
        <div class="library-section-title">
          <h3>Your library</h3>
          <span id="story-count">Your collection</span>
        </div>

        <p id="story-list-status" role="status"></p>
        <ul id="story-list"></ul>

        <p id="pager">
          <button type="button" id="prev-page">Previous</button>
          <span id="page-info"></span>
          <button type="button" id="next-page">Next</button>
        </p>
      </section>

      <section class="library-tools">

        <div class="library-tool">
          <p class="eyebrow">Start something</p>
          <h3>Create a new story</h3>
          <p class="tool-description">
            Every good story starts somewhere. Give yours a name.
          </p>

          <form id="story-form">
            <p>
              <label for="story-title">Story title</label>
              <input
                id="story-title"
                name="title"
                placeholder="The beginning of something..."
                required
              >
            </p>

            <p>
              <label for="story-summary">A little introduction</label>
              <textarea
                id="story-summary"
                name="summary"
                rows="3"
                placeholder="What is your story about?"
              ></textarea>
            </p>

            <button type="submit">Create story</button>
            <p id="story-form-message" role="status"></p>
          </form>
        </div>

        <div class="library-tool">
          <p class="eyebrow">Continue elsewhere</p>
          <h3>Bring a story with you</h3>
          <p class="tool-description">
            Have a story saved as a JSON file? You can bring it back here.
          </p>

          <form id="import-form">
            <p>
              <label for="import-file">Choose a story file</label>
              <input
                type="file"
                id="import-file"
                name="file"
                accept="application/json,.json"
                required
              >
            </p>

            <button type="submit">Import story</button>
            <p id="import-message" role="status"></p>
          </form>
        </div>

      </section>
    </div>
  `;

  const list = app.querySelector("#story-list");
  const status = app.querySelector("#story-list-status");
  const form = app.querySelector("#story-form");
  const message = app.querySelector("#story-form-message");

  const prev = app.querySelector("#prev-page");
  const next = app.querySelector("#next-page");
  const pageInfo = app.querySelector("#page-info");
  const storyCount = app.querySelector("#story-count");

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
    prev.disabled = true;
    next.disabled = true;

    try {
      const { items: stories, total } = await get(
        `/stories?page=${page}&perPage=${perPage}`
      );

      const pages = Math.max(1, Math.ceil(total / perPage));

      pageInfo.textContent = `Page ${page} of ${pages}`;
      storyCount.textContent = `${total} ${total === 1 ? "story" : "stories"}`;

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

      status.textContent = stories.length === 0
        ? "No stories yet. This is your chance to create the first one."
        : "";

    } catch (error) {
      list.innerHTML = "";
      pageInfo.textContent = "";
      storyCount.textContent = "Library unavailable";
      prev.disabled = page <= 1;

      status.textContent = `Could not load the stories: ${error.message}`;
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = form.querySelector("button[type=submit]");
    button.disabled = true;

    const data = Object.fromEntries(new FormData(form));

    message.textContent = "Creating your story...";

    try {
      await post("/stories", data);

      form.reset();
      message.textContent = "Your story has been created.";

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

    importMessage.textContent = "Importing your story...";

    try {
      let data;

      try {
        data = JSON.parse(
          await importForm.elements.file.files[0].text()
        );
      } catch {
        throw new Error("This file is not valid JSON.");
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