import { get, patch, post } from "../api.js";

export async function renderStoryEditor(app, storyId) {
  app.innerHTML = `<p role="status">Loading story...</p>`;

  let story;
  try {
    story = await get(`/stories/${storyId}`);
  } catch (error) {
    app.innerHTML = `<p><a href="#/">Back to the stories</a></p><p class="error" role="alert"></p>`;
    app.querySelector(".error").textContent = `Could not load the story: ${error.message}`;
    return;
  }

  app.innerHTML = `
    <p><a href="#/">Back to the stories</a></p>
    <h2>Edit story</h2>
    <form id="story-form">
      <p>
        <label for="story-title">Title</label>
        <input id="story-title" name="title" required>
      </p>
      <p>
        <label for="story-summary">Summary</label>
        <textarea id="story-summary" name="summary" rows="3"></textarea>
      </p>
      <p>
        <label for="story-start">Start scene</label>
        <select id="story-start" name="startSceneId"></select>
      </p>
      <button type="submit">Save</button>
      <p id="story-form-message" role="status"></p>
    </form>

    <p><a id="export" download>Export as JSON</a></p>

    <h3>Publication</h3>
    <p id="publish-state"></p>
    <button type="button" id="publish">Publish</button>
    <div id="publish-message" role="status"></div>

    <h3>Scenes</h3>
    <p id="scene-list-status" role="status"></p>
    <ul id="scene-list"></ul>

    <form id="scene-form">
      <p>
        <label for="scene-title">New scene title</label>
        <input id="scene-title" name="title" required>
      </p>
      <button type="submit">Add scene</button>
      <p id="scene-form-message" role="status"></p>
    </form>
  `;

  const form = app.querySelector("#story-form");
  const message = app.querySelector("#story-form-message");
  form.elements.title.value = story.title;
  form.elements.summary.value = story.summary;
  app.querySelector("#export").href = `/api/stories/${storyId}/export`;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    data.startSceneId = data.startSceneId ? Number(data.startSceneId) : null;

    message.textContent = "Saving...";
    try {
      story = await patch(`/stories/${storyId}`, data);
      message.textContent = "Saved.";
      showScenes(scenes);
    } catch (error) {
      message.textContent = `Could not save the story: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  const publishButton = app.querySelector("#publish");
  const publishState = app.querySelector("#publish-state");
  const publishMessage = app.querySelector("#publish-message");

  function showPublished() {
    publishState.textContent = story.published ? "This story is published." : "This story is a draft.";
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

  // The 409 says what is wrong: list each problem with links to the scenes to fix
  function showPublishError(error) {
    publishMessage.innerHTML = "<p></p>";
    publishMessage.querySelector("p").textContent = `Could not publish: ${error.message}.`;
    const details = error.details;
    if (!details) return;

    if (details.missingStart) {
      const p = document.createElement("p");
      p.textContent = "No start scene is set. Choose one above and save.";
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
      const tags = [scene.id === story.startSceneId && "start", scene.isEnding && "ending"].filter(Boolean);
      const link = document.createElement("a");
      link.href = `#/scenes/${scene.id}`;
      link.textContent = scene.title;
      li.append(link);
      if (tags.length) li.append(` (${tags.join(", ")})`);
      sceneList.append(li);
      startSelect.append(new Option(scene.title, scene.id, false, scene.id === story.startSceneId));
    }
    sceneStatus.textContent = scenes.length === 0 ? "No scenes yet." : "";
  }

  async function loadScenes() {
    sceneStatus.textContent = "Loading scenes...";
    try {
      showScenes(await get(`/stories/${storyId}/scenes`));
    } catch (error) {
      sceneStatus.textContent = `Could not load the scenes: ${error.message}`;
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
      sceneMessage.textContent = `Could not add the scene: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  // The story already came with its scenes, no need for a second request
  showScenes(story.scenes);
}

