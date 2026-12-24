import { get, patch, post } from "../api.js";

export async function renderStoryEditor(app, storyId) {
  app.innerHTML = `<p role="status">Loading story...</p>`;

  let story;

  try {
    story = await get(`/stories/${storyId}`);
  } catch (error) {
    app.innerHTML = `
      <p><a href="#/">Back to the stories</a></p>
      <p class="error" role="alert"></p>
    `;
    app.querySelector(".error").textContent =
      `Could not load the story: ${error.message}`;
    return;
  }

  app.innerHTML = `
    <div class="editor-page">

      <div class="editor-topline">
        <a href="#/" class="back-link">← All stories</a>
        <span class="eyebrow">Story workspace</span>
      </div>

      <section class="editor-heading">
        <p class="eyebrow">Your manuscript</p>
        <h2>Edit story</h2>
        <p>Shape the story, organise its scenes and decide when it is ready to be published.</p>
      </section>

      <div class="editor-layout">

        <div class="editor-main">

          <section class="editor-section">
            <div class="editor-section-heading">
              <span class="section-number">01</span>
              <div>
                <h3>Story details</h3>
                <p>The title, introduction and starting point.</p>
              </div>
            </div>

            <form id="story-form" class="editor-form">
              <p>
                <label for="edit-story-title">Title</label>
                <input id="edit-story-title" name="title" required>
              </p>

              <p>
                <label for="story-summary">Summary</label>
                <textarea id="story-summary" name="summary" rows="4"></textarea>
              </p>

              <p>
                <label for="story-start">Starting scene</label>
                <select id="story-start" name="startSceneId"></select>
              </p>

              <div class="editor-form-actions">
                <button type="submit">Save changes</button>
                <p id="story-form-message" role="status"></p>
              </div>
            </form>

            <a id="export" download>Export as JSON ↗</a>
          </section>

          <section class="editor-section scenes-section">
            <div class="editor-section-heading">
              <span class="section-number">02</span>
              <div>
                <h3>Scenes</h3>
                <p>Build the different moments of your story.</p>
              </div>
            </div>

            <p id="scene-list-status" role="status"></p>
            <ul id="scene-list"></ul>

            <div class="add-scene">
              <h4>Add a scene</h4>
              <form id="scene-form">
                <p>
                  <label for="scene-title">Scene title</label>
                  <input id="scene-title" name="title" placeholder="Give this scene a name" required>
                </p>
                <button type="submit">Add scene</button>
                <p id="scene-form-message" role="status"></p>
              </form>
            </div>
          </section>

        </div>

        <aside class="editor-sidebar">

          <section class="publication-panel">
            <p class="eyebrow">03 / Ready for readers?</p>
            <h3>Publication</h3>
            <p id="publish-state"></p>
            <button type="button" id="publish">Publish story</button>
            <div id="publish-message" role="status"></div>
          </section>

          <section class="editor-overview">
            <p class="eyebrow">Story overview</p>

            <div class="overview-item">
              <span>Scenes</span>
              <strong id="overview-scenes">0</strong>
            </div>

            <div class="overview-item">
              <span>Starting point</span>
              <strong id="overview-start">Not set</strong>
            </div>

            <div class="overview-item">
              <span>Publication</span>
              <strong id="overview-status">Draft</strong>
              </div>
            </section>

          <section class="editor-note">
            <span class="note-mark">✳</span>
            <p>Every choice leaves a trace.</p>
            <span>Keep building your story.</span>
          </section>

        </aside>

      </div>
    </div>
  `;

  const form = app.querySelector("#story-form");
  const message = app.querySelector("#story-form-message");

  form.elements.title.value = story.title;
  form.elements.summary.value = story.summary;

  app.querySelector("#export").href =
    `/api/stories/${storyId}/export`;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = form.querySelector("button[type=submit]");
    button.disabled = true;

    const data = Object.fromEntries(new FormData(form));
    data.startSceneId = data.startSceneId
      ? Number(data.startSceneId)
      : null;

    message.textContent = "Saving...";

    try {
      story = await patch(`/stories/${storyId}`, data);
      message.textContent = "Saved.";
      showScenes(scenes);
    } catch (error) {
      message.textContent =
        `Could not save the story: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  const publishButton = app.querySelector("#publish");
  const publishState = app.querySelector("#publish-state");
  const publishMessage = app.querySelector("#publish-message");

  function showPublished() {
    publishState.textContent = story.published
      ? "This story is published."
      : "This story is currently a draft.";

    publishButton.textContent = story.published
      ? "Published"
      : "Publish story";

    app.querySelector("#overview-status").textContent = story.published
      ? "Published"
      : "Draft";
  }

  publishButton.addEventListener("click", async () => {
    publishButton.disabled = true;
    publishMessage.textContent = "Checking the story...";

    try {
      story = await post(`/stories/${storyId}/publish`);
      publishMessage.textContent = "Published.";
      showPublished();
    } catch (error) {
      showPublishError(error);
    } finally {
      publishButton.disabled = false;
    }
  });

  function showPublishError(error) {
    publishMessage.innerHTML = "<p></p>";
    publishMessage.querySelector("p").textContent =
      `Could not publish: ${error.message}.`;

    const details = error.details;
    if (!details) return;

    if (details.missingStart) {
      const p = document.createElement("p");
      p.textContent =
        "No start scene is set. Choose one above and save.";
      publishMessage.append(p);
    }

    const groups = [
      [details.unreachable, "No choice leads to these scenes from the start:"],
      [details.deadEnds, "These scenes have no choices and are not marked as endings:"],
    ];

    for (const [list, text] of groups) {
      if (!list?.length) continue;

      const p = document.createElement("p");
      p.textContent = text;

      const ul = document.createElement("ul");

      for (const scene of list) {
        const li = document.createElement("li");
        const link = document.createElement("a");

        link.href = `#/scenes/${scene.id}`;
        link.textContent = scene.title;

        li.append(link);
        ul.append(li);
      }

      publishMessage.append(p, ul);
    }
  }

  showPublished();

  const sceneList = app.querySelector("#scene-list");
  const sceneStatus = app.querySelector("#scene-list-status");
  const sceneForm = app.querySelector("#scene-form");
  const sceneMessage = app.querySelector("#scene-form-message");
  const startSelect = form.elements.startSceneId;

  let scenes = story.scenes;

  function showScenes(list) {
    scenes = list;
    sceneList.innerHTML = "";

    startSelect.replaceChildren(new Option("(none)", ""));

    for (const scene of scenes) {
      const li = document.createElement("li");
      li.className = "editor-scene";

      const info = document.createElement("div");
      info.className = "editor-scene-info";

      const link = document.createElement("a");
      link.href = `#/scenes/${scene.id}`;
      link.textContent = scene.title;

      const tags = [];

      if (scene.id === story.startSceneId) {
        tags.push("Start");
      }

      if (scene.isEnding) {
        tags.push("Ending");
      }

      info.append(link);

      if (tags.length) {
        const tagLine = document.createElement("span");
        tagLine.className = "scene-tags";
        tagLine.textContent = tags.join(" · ");
        info.append(tagLine);
      }

      const editLink = document.createElement("a");
      editLink.href = `#/scenes/${scene.id}`;
      editLink.className = "scene-edit-link";
      editLink.textContent = "Edit →";

      li.append(info, editLink);
      sceneList.append(li);

      startSelect.append(
        new Option(
          scene.title,
          scene.id,
          false,
          scene.id === story.startSceneId
        )
      );
      app.querySelector("#overview-scenes").textContent = scenes.length;

      const startScene = scenes.find(
        (scene) => scene.id === story.startSceneId

);

app.querySelector("#overview-start").textContent =
  startScene ? startScene.title : "Not set";
    }

    sceneStatus.textContent = scenes.length === 0
      ? "No scenes yet. Add the first one below."
      : "";
  }

  async function loadScenes() {
    sceneStatus.textContent = "Loading scenes...";

    try {
      showScenes(await get(`/stories/${storyId}/scenes`));
    } catch (error) {
      sceneStatus.textContent =
        `Could not load the scenes: ${error.message}`;
    }
  }

  sceneForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = sceneForm.querySelector("button[type=submit]");
    button.disabled = true;

    const data = Object.fromEntries(new FormData(sceneForm));
    sceneMessage.textContent = "Adding...";

    try {
      await post(`/stories/${storyId}/scenes`, data);
      sceneForm.reset();
      sceneMessage.textContent = "Scene added.";
      loadScenes();
    } catch (error) {
      sceneMessage.textContent =
        `Could not add the scene: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  showScenes(story.scenes);
}
