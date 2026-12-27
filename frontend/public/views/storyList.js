
import { get, post } from "../api.js";

// Main library page. Handles displaying stories, navigating between pages,
// creating new stories and importing existing ones from JSON files.
export function renderStoryList(app) {

  // Build the library page, including the story collection,
  // creation form and JSON import section.
  app.innerHTML = `
    <div class="library-page archive-page">
      <section class="archive-hero">
        <div class="archive-hero-copy">
          <p class="eyebrow"><span class="live-dot"></span> The afterhours archive / open collection</p>
          <h2>Stories worth<br><em>getting lost in.</em></h2>
          <p class="library-intro">A cabinet of imagined places, unfinished thoughts and endings that refuse to behave. Choose a door. See where it leads.</p>
<a class="hero-discover" href="#" id="discover-stories">  Explore the collection <span>↘</span>
</a>
        </div>
        <div class="archive-art" aria-hidden="true">
          <div class="art-orbit orbit-one"></div>
          <div class="art-orbit orbit-two"></div>
          <div class="art-orbit orbit-three"></div>
          <div class="art-core"><span>✳</span></div>
          <span class="art-coordinate coordinate-one">48° 51' 24.0" N</span>
          <span class="art-coordinate coordinate-two">UNWRITTEN / 001</span>
          <span class="art-side-note">A universe<br>in fragments</span>
        </div>
        <div class="hero-footnote"><span>VOL. 01 — THE BEGINNINGS</span><span>EST. AFTER DARK</span></div>
      </section>

      <section class="archive-collection" id="archive-collection">
        <div class="collection-heading">
          <div><p class="eyebrow">01 / The collection</p><h3>Your little universe<span class="heading-period">.</span></h3></div>
          <span id="story-count" class="collection-count">INDEXING STORIES</span>
        </div>
        <p id="story-list-status" role="status"></p>
        <ul id="story-list"></ul>
        <p id="pager"><button type="button" id="prev-page">Previous</button><span id="page-info"></span><button type="button" id="next-page">Next</button></p>
      </section>

      <section class="archive-workbench">
        <div class="workbench-intro">
          <p class="eyebrow">02 / The workbench</p>
          <h3>Make a world<br><em>of your own.</em></h3>
          <p>Every universe begins with a sentence. Give yours somewhere to live.</p>
          <span class="workbench-stamp">CREATE<br>WITHOUT<br>PERMISSION</span>
        </div>
        <div class="library-tools">
          <div class="library-tool create-tool">
            <span class="tool-index">A — NEW ENTRY</span>
            <h3>Begin a story</h3>
            <p class="tool-description">A title, a tiny idea, and an unreasonable amount of possibility.</p>
            <form id="story-form">
              <p><label for="story-title">Give it a name</label><input id="story-title" name="title" placeholder="The house at the end of time..." required></p>
              <p><label for="story-summary">A note from the author</label><textarea id="story-summary" name="summary" rows="3" placeholder="A sentence is enough to begin."></textarea></p>
              <button type="submit">Create your world <span>↗</span></button>
              <p id="story-form-message" role="status"></p>
            </form>
          </div>
          <div class="library-tool import-tool">
            <span class="tool-index">B — FOUND OBJECT</span>
            <h3>Bring one back</h3>
            <p class="tool-description">Have a story tucked away in a JSON file? Give it another life here.</p>
            <form id="import-form">
              <p><label for="import-file">Choose your story file</label><input type="file" id="import-file" name="file" accept="application/json,.json" required></p>
              <button type="submit">Import story <span>↗</span></button>
              <p id="import-message" role="status"></p>
            </form>
            <span class="import-ornament" aria-hidden="true">⌁</span>
          </div>
        </div>
      </section>
      <div class="archive-colophon"><span>AFTERHOURS ARCHIVE</span><span>EVERY CHOICE LEAVES A TRACE.</span><span>END OF INDEX — FOR NOW</span></div>
    </div>
  `;
  const discoverButton = app.querySelector("#discover-stories");

discoverButton.addEventListener("click", (event) => {
  event.preventDefault();

  app.querySelector("#archive-collection")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});


  // Keep references to the elements we'll update while using the library.
  const list = app.querySelector("#story-list");
  const status = app.querySelector("#story-list-status");
  const form = app.querySelector("#story-form");
  const message = app.querySelector("#story-form-message");

  const prev = app.querySelector("#prev-page");
  const next = app.querySelector("#next-page");
  const pageInfo = app.querySelector("#page-info");
  const storyCount = app.querySelector("#story-count");

  // We display 10 stories at a time to keep the library manageable.
  const perPage = 10;
  let page = 1;


  // Move to the previous page and reload the stories.
  prev.addEventListener("click", () => {
    page -= 1;
    loadStories();
  });

  // Move to the next page.
  next.addEventListener("click", () => {
    page += 1;
    loadStories();
  });


  // Fetch and display the stories for the current page.
  async function loadStories() {
    status.textContent = "Loading stories...";

    // Disable pagination while the request is running
    // so the user can't trigger multiple requests at once.
    prev.disabled = true;
    next.disabled = true;

    try {
      // The backend handles pagination and returns both the stories
      // for this page and the total number of matching stories.
      const { items: stories, total } = await get(
        `/stories?page=${page}&perPage=${perPage}`
      );

      // Calculate how many pages are available based on the total count.
      const pages = Math.max(1, Math.ceil(total / perPage));

      pageInfo.textContent = `Page ${page} of ${pages}`;
      storyCount.textContent = `${total} ${total === 1 ? "story" : "stories"}`;

      // Only allow navigation when another page actually exists.
      prev.disabled = page <= 1;
      next.disabled = page >= pages;

      // Clear the previous results before displaying the new page.
      list.innerHTML = "";

      for (const story of stories) {
        const li = document.createElement("li");
        li.className = "story-item";

        // Each story gets a decorative cover element.
        // It's only visual and doesn't contain actual story data.
        const cover = document.createElement("div");
        cover.className = "story-cover";
        cover.setAttribute("aria-hidden", "true");

        const coverMark = document.createElement("span");
        coverMark.textContent = "✳";
        cover.append(coverMark);

        const info = document.createElement("div");
        info.className = "story-info";

        // Link to the editor of the selected story.
        const link = document.createElement("a");
        link.href = `#/stories/${story.id}`;
        link.textContent = story.title;
        link.className = "story-title";

        // Show the summary so stories with similar titles
        // are easier to distinguish.
        const summary = document.createElement("p");
        summary.className = "story-summary";
        summary.textContent = story.summary || "No summary provided.";

        // Display whether the story is published or still a draft.
        const badge = document.createElement("span");
        badge.className = story.published
          ? "story-status published"
          : "story-status draft";
        badge.textContent = story.published ? "Published" : "Draft";

        info.append(link, summary, badge);

        // The play link opens a new playthrough of this story.
        const play = document.createElement("a");
        play.href = `#/play/${story.id}`;
        play.textContent = "Play";
        play.className = "story-play";
        play.setAttribute("aria-label", `Play "${story.title}"`);

        li.append(cover, info, play);
        list.append(li);
      }

      // Show a message if the library doesn't contain any stories.
      status.textContent = stories.length === 0
        ? "No stories yet. This is your chance to create the first one."
        : "";

    } catch (error) {
      // Clear the list if loading fails and let the user know what happened.
      list.innerHTML = "";
      pageInfo.textContent = "";
      storyCount.textContent = "Library unavailable";

      // Keep the previous button available if we're not on the first page.
      prev.disabled = page <= 1;

      status.textContent = `Could not load the stories: ${error.message}`;
    }
  }


  // Create a new story from the form.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = form.querySelector("button[type=submit]");
    button.disabled = true;

    // Collect the title and summary into an object for the API request.
    const data = Object.fromEntries(new FormData(form));

    message.textContent = "Creating your story...";

    try {
      await post("/stories", data);

      // Clear the form after successful creation.
      form.reset();
      message.textContent = "Your story has been created.";

      // Return to the first page so the newly created story is visible.
      page = 1;
      loadStories();

    } catch (error) {
      message.textContent = `Could not create the story: ${error.message}`;

    } finally {
      button.disabled = false;
    }
  });


  // Import story
  const importForm = app.querySelector("#import-form");
  const importMessage = app.querySelector("#import-message");

  importForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = importForm.querySelector("button[type=submit]");
    button.disabled = true;

    importMessage.textContent = "Importing your story...";

    try {
      let data;

      // Read the selected file and convert its JSON content
      // into a JavaScript object before sending it to the backend.
      try {
        data = JSON.parse(
          await importForm.elements.file.files[0].text()
        );
      } catch {
        // If the file can't be parsed, stop the import and show a clear error.
        throw new Error("This file is not valid JSON.");
      }

      // The backend validates the imported story and creates
      // all its scenes and choices.
      const story = await post("/stories/import", data);

      // Open the editor of the newly imported story.
      location.hash = `#/stories/${story.id}`;

    } catch (error) {
      importMessage.textContent = `Could not import the story: ${error.message}`;

    } finally {
      button.disabled = false;
    }
  });


  // Load the first page as soon as the library is opened.
  loadStories();
}
