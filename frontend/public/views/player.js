import { get, post } from "../api.js";

export async function renderPlayer(app, storyId) {
  app.innerHTML = `<p role="status">Starting the story...</p>`;

  let story, play;
  try {
    story = await get(`/stories/${storyId}`);
    play = await post("/plays", { storyId });
  } catch (error) {
    app.innerHTML = `<p><a href="#/">Back to the stories</a></p><p class="error" role="alert"></p>`;
    app.querySelector(".error").textContent = `Could not start the story: ${error.message}`;
    return;
  }

  app.innerHTML = `
    <p><a href="#/">Back to the stories</a></p>
    <h2 id="story-title"></h2>
    <section id="scene"></section>
    <p id="player-status" role="status"></p>
    <h3>Your path so far</h3>
    <ol id="trail"></ol>
  `;
  app.querySelector("#story-title").textContent = story.title;
  const section = app.querySelector("#scene");
  const status = app.querySelector("#player-status");
  const trailList = app.querySelector("#trail");
  // Kept in the page only: the server stores where the player is, not how they got there

  async function choose(choice) {
    // A second click while the first is in flight would be refused with a 409
    const buttons = section.querySelectorAll("button");
    for (const button of buttons) button.disabled = true;
    status.textContent = "Loading...";
    try {
      play = await post(`/plays/${play.id}/choices`, { choiceId: choice.id });
      show();
      // Keyboard and screen reader users continue from the new scene, not from a removed button
      section.querySelector("h3").focus();
      status.textContent = "";
    } catch (error) {
      status.textContent = `Could not follow this choice: ${error.message}`;
      for (const button of buttons) button.disabled = false;
    }
  }

  function show() {
    const scene = play.currentScene;
    const li = document.createElement("li");
    li.textContent = scene.title;
    trailList.append(li);
    section.innerHTML = `<h3 tabindex="-1"></h3><p class="scene-body"></p><ul></ul><p class="scene-note"></p>`;
    section.querySelector("h3").textContent = scene.title;
    section.querySelector(".scene-body").textContent = scene.body;
    const list = section.querySelector("ul");
    const note = section.querySelector(".scene-note");

    if (play.isEnding) {
      note.textContent = "The end.";
      return;
    }
    for (const choice of play.choices) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = choice.label;
      button.addEventListener("click", () => choose(choice));
      li.append(button);
      list.append(li);
    }
    if (play.choices.length === 0) {
      note.textContent = "This scene has no way out yet.";
    }
  }

  show();
}
