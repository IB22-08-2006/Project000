import { del, get, patch, post } from "../api.js";

export async function renderSceneEditor(app, sceneId) {
  app.innerHTML = `<p role="status">Loading scene...</p>`;

  let scene, story;
  try {
    scene = await get(`/scenes/${sceneId}`);
    // The story gives us the scenes a choice can lead to
    story = await get(`/stories/${scene.storyId}`);
  } catch (error) {
    app.innerHTML = `<p><a href="#/">Back to the stories</a></p><p class="error" role="alert"></p>`;
    app.querySelector(".error").textContent = `Could not load the scene: ${error.message}`;
    return;
  }

  app.innerHTML = `
    <p><a href="#/stories/${scene.storyId}">Back to the story</a></p>
    <h2>Edit scene</h2>
    <form id="scene-form">
      <p>
        <label for="scene-title">Title</label>
        <input id="scene-title" name="title" required>
      </p>
      <p>
        <label for="scene-body">Text</label>
        <textarea id="scene-body" name="body" rows="8"></textarea>
      </p>
      <p>
        <input type="checkbox" id="scene-ending" name="isEnding">
        <label for="scene-ending">This scene is an ending</label>
      </p>
      <button type="submit">Save</button>
      <p id="scene-form-message" role="status"></p>
    </form>

    <p>
      <button type="button" id="scene-delete">Delete this scene</button>
    </p>
    <div id="scene-delete-message" role="status"></div>

    <h3>Choices</h3>
    <p id="choice-list-status" role="status"></p>
    <ul id="choice-list"></ul>

    <form id="choice-form">
      <p>
        <label for="choice-label">New choice</label>
        <input id="choice-label" name="label" required>
      </p>
      <p>
        <label for="choice-target">Leads to</label>
        <select id="choice-target" name="toSceneId" required></select>
      </p>
      <button type="submit">Add choice</button>
      <p id="choice-form-message" role="status"></p>
    </form>
  `;

  const form = app.querySelector("#scene-form");
  const message = app.querySelector("#scene-form-message");
  form.elements.title.value = scene.title;
  form.elements.body.value = scene.body;
  form.elements.isEnding.checked = scene.isEnding;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const data = {
      title: form.elements.title.value,
      body: form.elements.body.value,
      isEnding: form.elements.isEnding.checked,
    };

    message.textContent = "Saving...";
    try {
      await patch(`/scenes/${sceneId}`, data);
      message.textContent = "Saved.";
    } catch (error) {
      message.textContent = `Could not save the scene: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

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
    } finally {
      deleteButton.disabled = false;
    }
  });

  // A 409 lists the choices that still lead here, with a link to the scene each one starts from
  function showDeleteError(error) {
    deleteMessage.innerHTML = "<p></p>";
    deleteMessage.querySelector("p").textContent = `Could not delete the scene: ${error.message}`;
    const incoming = error.details?.incomingChoices;
    if (!incoming) return;

    deleteMessage.querySelector("p").append(". Change or delete these choices first:");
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
    for (const choice of choices) {
      const li = document.createElement("li");
      const select = document.createElement("select");
      fillTargets(select, choice.toSceneId);
      select.setAttribute("aria-label", `Target of "${choice.label}"`);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.setAttribute("aria-label", `Delete the choice "${choice.label}"`);
      li.append(`${choice.label} → `, select, " ", remove);
      choiceList.append(li);

      select.addEventListener("change", async () => {
        select.disabled = true;
        choiceStatus.textContent = "Saving...";
        try {
          await patch(`/choices/${choice.id}`, { toSceneId: Number(select.value) });
          choice.toSceneId = Number(select.value);
          choiceStatus.textContent = "Choice updated.";
        } catch (error) {
          // Put the select back on the target that is really saved
          select.value = choice.toSceneId;
          choiceStatus.textContent = `Could not update the choice: ${error.message}`;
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
          choiceStatus.textContent = `Could not delete the choice: ${error.message}`;
          remove.disabled = false;
        }
      });
    }
    choiceStatus.textContent = choices.length === 0 ? "No choices yet." : "";
  }

  async function loadChoices() {
    choiceStatus.textContent = "Loading choices...";
    try {
      const fresh = await get(`/scenes/${sceneId}`);
      showChoices(fresh.choicesOut);
    } catch (error) {
      choiceStatus.textContent = `Could not load the choices: ${error.message}`;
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

    choiceMessage.textContent = "Adding...";
    try {
      await post(`/scenes/${sceneId}/choices`, data);
      choiceForm.elements.label.value = "";
      choiceMessage.textContent = "Choice added.";
      loadChoices();
    } catch (error) {
      choiceMessage.textContent = `Could not add the choice: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  showChoices(scene.choicesOut);
}

