
import { del, get, patch, post } from "../api.js";

export async function renderSceneEditor(app, sceneId) {
  app.innerHTML = `<p role="status">Loading scene...</p>`;

  let scene;
  let story;

  try {
    scene = await get(`/scenes/${sceneId}`);
    story = await get(`/stories/${scene.storyId}`);
  } catch (error) {
    app.innerHTML = `
      <p><a href="#/">Back to the stories</a></p>
      <p class="error" role="alert"></p>
    `;

    app.querySelector(".error").textContent =
      `Could not load the scene: ${error.message}`;
    return;
  }

  const isStart = story.startSceneId === scene.id;

  app.innerHTML = `
    <div class="scene-workspace">

      <div class="scene-topline">
        <a href="#/stories/${scene.storyId}" class="back-link">
          ← Back to story
        </a>
        <span class="eyebrow">Narrative studio</span>
      </div>

      <header class="scene-heading">
        <p class="eyebrow">Scene ${String(scene.id).padStart(2, "0")}</p>
        <h2 id="workspace-scene-title"></h2>
        <p>Write the moment. Decide what happens next.</p>
      </header>

      <div class="scene-editor-layout">

        <div class="scene-editor-main">

          <section class="manuscript-section">
            <div class="workspace-section-heading">
              <span class="section-number">01</span>
              <div>
                <h3>The manuscript</h3>
                <p>The words that bring this scene to life.</p>
              </div>
            </div>

            <form id="scene-form" class="manuscript-form">

              <p>
                <label for="scene-title">Scene title</label>
                <input id="scene-title" name="title" required>
              </p>

              <p>
                <label for="scene-body">Scene text</label>
                <textarea
                  id="scene-body"
                  name="body"
                  rows="12"
                  placeholder="Start writing this part of your story..."
                ></textarea>
              </p>

              <div class="manuscript-actions">
                <button type="submit">Save scene</button>
                <p id="scene-form-message" role="status"></p>
              </div>

            </form>
          </section>

          <section class="paths-section">

            <div class="workspace-section-heading">
              <span class="section-number">02</span>
              <div>
                <h3>The paths ahead</h3>
                <p>What can the reader choose to do next?</p>
              </div>
            </div>

            <p id="choice-list-status" role="status"></p>
            <ul id="choice-list"></ul>

            <div class="add-choice">
              <h4>Create a new path</h4>

              <form id="choice-form">
                <p>
                  <label for="choice-label">Choice text</label>
                  <input
                    id="choice-label"
                    name="label"
                    placeholder="What does the reader choose?"
                    required
                  >
                </p>

                <p>
                  <label for="choice-target">Continue to scene</label>
                  <select
                    id="choice-target"
                    name="toSceneId"
                    required
                  ></select>
                </p>

                <button type="submit">Add choice</button>
                <p id="choice-form-message" role="status"></p>
              </form>
            </div>

          </section>
        </div>

        <aside class="scene-editor-sidebar">

          <section class="scene-details-panel">
            <p class="eyebrow">Scene information</p>
            <h3>At a glance</h3>

            <div class="scene-detail">
              <span>Position</span>
              <strong id="scene-position"></strong>
            </div>

            <div class="scene-detail">
              <span>Starting scene</span>
              <strong id="scene-start-status"></strong>
            </div>

            <div class="scene-detail">
              <span>Scene type</span>
              <strong id="scene-type"></strong>
            </div>

            <div class="scene-detail">
              <span>Available paths</span>
              <strong id="scene-choice-count">0</strong>
            </div>
          </section>

          <section class="scene-ending-panel">
            <p class="eyebrow">Scene settings</p>
            <h3>Is this the end?</h3>
            <p>
              Ending scenes mark the conclusion of a possible path
              through your story.
            </p>

            <label class="ending-toggle" for="scene-ending">
              <input type="checkbox" id="scene-ending" name="isEnding">
              <span>This scene is an ending</span>
            </label>
          </section>

          <section class="scene-danger-zone">
            <p class="eyebrow">Careful with this one</p>
            <button type="button" id="scene-delete">
              Delete scene
            </button>
            <div id="scene-delete-message" role="status"></div>
          </section>

        </aside>
      </div>
    </div>
  `;

  const form = app.querySelector("#scene-form");
  const message = app.querySelector("#scene-form-message");

  const titleInput = form.elements.title;
  const bodyInput = form.elements.body;
  const endingInput = app.querySelector("#scene-ending");

  const heading = app.querySelector("#workspace-scene-title");

  function updateSceneInfo() {
    heading.textContent = titleInput.value || "Untitled scene";

    app.querySelector("#scene-position").textContent =
      String(story.scenes.findIndex((item) => item.id === scene.id) + 1)
        .padStart(2, "0");

    app.querySelector("#scene-start-status").textContent =
      story.startSceneId === scene.id ? "Yes" : "No";

    app.querySelector("#scene-type").textContent =
      endingInput.checked ? "Ending" : "Regular scene";
  }

  titleInput.value = scene.title;
  bodyInput.value = scene.body;
  endingInput.checked = scene.isEnding;

  titleInput.addEventListener("input", updateSceneInfo);
  endingInput.addEventListener("change", updateSceneInfo);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = form.querySelector("button[type=submit]");
    button.disabled = true;

    const data = {
      title: titleInput.value,
      body: bodyInput.value,
      isEnding: endingInput.checked,
    };

    message.textContent = "Saving...";

    try {
      scene = await patch(`/scenes/${sceneId}`, data);
      message.textContent = "Scene saved.";
      updateSceneInfo();
    } catch (error) {
      message.textContent =
        `Could not save the scene: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  // Delete scene

  const deleteButton = app.querySelector("#scene-delete");
  const deleteMessage = app.querySelector("#scene-delete-message");

  deleteButton.addEventListener("click", async () => {
    if (!confirm(`Delete the scene "${scene.title}"?`)) return;

    deleteButton.disabled = true;
    deleteMessage.textContent = "Deleting...";

    try {
      await del(`/scenes/${sceneId}`);
      location.hash = `#/stories/${scene.storyId}`;
    } catch (error) {
      showDeleteError(error);
      deleteButton.disabled = false;
    }
  });

  function showDeleteError(error) {
    deleteMessage.innerHTML = "<p></p>";

    deleteMessage.querySelector("p").textContent =
      `Could not delete the scene: ${error.message}`;

    const incoming = error.details?.incomingChoices;
    if (!incoming) return;

    deleteMessage.querySelector("p").append(
      " Change or delete these choices first:"
    );

    const ul = document.createElement("ul");

    for (const choice of incoming) {
      const li = document.createElement("li");
      const link = document.createElement("a");

      link.href = `#/scenes/${choice.fromScene.id}`;
      link.textContent = choice.fromScene.title;

      li.append(`"${choice.label}" in `, link);
      ul.append(li);
    }

    deleteMessage.append(ul);
  }

  // Choices

  const choiceList = app.querySelector("#choice-list");
  const choiceStatus = app.querySelector("#choice-list-status");
  const choiceForm = app.querySelector("#choice-form");
  const choiceMessage = app.querySelector("#choice-form-message");

  function fillTargets(select, selectedId) {
    for (const target of story.scenes) {
      const option = new Option(target.title, target.id);
      option.selected = target.id === selectedId;
      select.append(option);
    }
  }

  fillTargets(choiceForm.elements.toSceneId);

  function showChoices(choices) {
    choiceList.innerHTML = "";

    app.querySelector("#scene-choice-count").textContent =
      choices.length;

    for (const [index, choice] of choices.entries()) {
      const li = document.createElement("li");
      li.className = "narrative-choice";

      const number = document.createElement("span");
      number.className = "choice-number";
      number.textContent = String(index + 1).padStart(2, "0");

      const info = document.createElement("div");
      info.className = "choice-info";

      const label = document.createElement("strong");
      label.textContent = choice.label;

      const target = document.createElement("span");
      target.textContent = "Leads to";

      info.append(label, target);

      const select = document.createElement("select");
      fillTargets(select, choice.toSceneId);
      select.setAttribute(
        "aria-label",
        `Target of "${choice.label}"`
      );

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "choice-delete";
      remove.textContent = "Remove";
      remove.setAttribute(
        "aria-label",
        `Delete the choice "${choice.label}"`
      );

      li.append(number, info, select, remove);
      choiceList.append(li);

      select.addEventListener("change", async () => {
        select.disabled = true;
        choiceStatus.textContent = "Saving...";

        try {
          await patch(`/choices/${choice.id}`, {
            toSceneId: Number(select.value),
          });

          choice.toSceneId = Number(select.value);
          choiceStatus.textContent = "Choice updated.";
        } catch (error) {
          select.value = choice.toSceneId;
          choiceStatus.textContent =
            `Could not update the choice: ${error.message}`;
        } finally {
          select.disabled = false;
        }
      });

      remove.addEventListener("click", async () => {
        remove.disabled = true;
        choiceStatus.textContent = "Deleting...";

        try {
          await del(`/choices/${choice.id}`);
          loadChoices();
        } catch (error) {
          choiceStatus.textContent =
            `Could not delete the choice: ${error.message}`;
          remove.disabled = false;
        }
      });
    }

    choiceStatus.textContent = choices.length === 0
      ? "No paths yet. Create the first choice below."
      : "";
  }

  async function loadChoices() {
    choiceStatus.textContent = "Loading choices...";

    try {
      const fresh = await get(`/scenes/${sceneId}`);
      showChoices(fresh.choicesOut);
    } catch (error) {
      choiceStatus.textContent =
        `Could not load the choices: ${error.message}`;
    }
  }

  choiceForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = choiceForm.querySelector("button[type=submit]");
    button.disabled = true;

    const data = {
      label: choiceForm.elements.label.value,
      toSceneId: Number(choiceForm.elements.toSceneId.value),
    };

    choiceMessage.textContent = "Adding choice...";

    try {
      await post(`/scenes/${sceneId}/choices`, data);

      choiceForm.elements.label.value = "";
      choiceMessage.textContent = "Choice added.";

      loadChoices();
    } catch (error) {
      choiceMessage.textContent =
        `Could not add the choice: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  updateSceneInfo();
  showChoices(scene.choicesOut);
}
