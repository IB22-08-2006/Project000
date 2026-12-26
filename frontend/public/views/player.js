
import { get, post } from "../api.js";

// Handles the player view: starting a story, displaying scenes,
// showing available choices and keeping track of the player's progress.
export async function renderPlayer(app, storyId) {

  // Show a loading message while we fetch the story and create a playthrough.
  app.innerHTML = `<p role="status">Starting the story...</p>`;

  let story, play;

  try {
    // Get the story information and create a new playthrough for the player.
    // The playthrough starts at the story's assigned starting scene.
    story = await get(`/stories/${storyId}`);
    play = await post("/plays", { storyId });

  } catch (error) {
    // If either request fails, show an error instead of leaving
    // the player on a loading screen.
    app.innerHTML = `<p><a href="#/">Back to the stories</a></p><p class="error" role="alert"></p>`;
    app.querySelector(".error").textContent = `Could not start the story: ${error.message}`;
    return;
  }

  // Set up the main player layout.
  // We keep separate elements for the current scene, status messages
  // and the list of scenes the player has already visited.
  app.innerHTML = `
    <p><a href="#/">Back to the stories</a></p>
    <h2 id="story-title"></h2>
    <section id="scene"></section>
    <p id="player-status" role="status"></p>
    <h3>Your path so far</h3>
    <ol id="trail"></ol>
  `;

  // Fill in the story title and keep references to the elements
  // we'll need to update as the player moves through the story.
  app.querySelector("#story-title").textContent = story.title;
  const section = app.querySelector("#scene");
  const status = app.querySelector("#player-status");
  const trailList = app.querySelector("#trail");

  // The visited scenes are kept in the frontend so we can show the player's path.
  // The backend only needs to store the current scene, not the full navigation history.


  // Handle a choice selected by the player.
  async function choose(choice) {

    // Disable the buttons while the request is running.
    // This prevents the player from clicking multiple choices before
    // the server has finished processing the first one.
    const buttons = section.querySelectorAll("button");
    for (const button of buttons) button.disabled = true;

    status.textContent = "Loading...";

    try {
      // Send the selected choice to the backend.
      // The server checks that it belongs to the current scene
      // before moving the playthrough forward.
      play = await post(`/plays/${play.id}/choices`, { choiceId: choice.id });

      // The backend returns the updated playthrough, so we can
      // display the new scene and its available choices.
      show();

      // Move keyboard focus to the new scene heading.
      // This is especially useful for keyboard and screen reader users,
      // since the previous buttons have been replaced.
      section.querySelector("h3").focus();

      status.textContent = "";

    } catch (error) {
      // If the request fails, keep the current scene visible
      // and allow the player to try selecting a choice again.
      status.textContent = `Could not follow this choice: ${error.message}`;

      for (const button of buttons) button.disabled = false;
    }
  }


  // Display the current scene and build its available choices.
  function show() {
    const scene = play.currentScene;

    // Add the current scene to the player's path.
    // We use textContent so the scene title is treated as text,
    // rather than being interpreted as HTML.
    const li = document.createElement("li");
    li.textContent = scene.title;
    trailList.append(li);

    // Rebuild the scene area each time the player moves forward.
    section.innerHTML = `<h3 tabindex="-1"></h3><p class="scene-body"></p><ul></ul><p class="scene-note"></p>`;

    // Fill in the scene information.
    section.querySelector("h3").textContent = scene.title;
    section.querySelector(".scene-body").textContent = scene.body;

    const list = section.querySelector("ul");
    const note = section.querySelector(".scene-note");

    // If this scene is marked as an ending, there are no more choices.
    // We show a final message and stop here.
    if (play.isEnding) {
      note.textContent = "The end.";
      return;
    }

    // Create one button for each available choice.
    // Each button calls choose() with the selected choice when clicked.
    for (const choice of play.choices) {
      const li = document.createElement("li");
      const button = document.createElement("button");

      button.type = "button";
      button.textContent = choice.label;

      button.addEventListener("click", () => choose(choice));

      li.append(button);
      list.append(li);
    }

    // A scene might not be marked as an ending but still have no choices.
    // In that case, let the player know that they can't continue.
    if (play.choices.length === 0) {
      note.textContent = "This scene has no way out yet.";
    }
  }

  // Display the starting scene as soon as the playthrough is ready.
  show();
}
