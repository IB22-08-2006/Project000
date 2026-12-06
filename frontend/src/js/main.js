import { renderStoryList } from "../../views/storyList.js";
import { renderStoryEditor } from "../../views/storyEditor.js";
import { renderSceneEditor } from "../../views/sceneEditor.js";
import { renderPlayer } from "../../views/player.js";

const app = document.querySelector("#app");

// #/ is the story list, #/stories/12 the editor of story 12, #/scenes/5 the editor of scene 5,
// #/play/12 plays story 12
function route() {
  const hash = location.hash || "#/";
  const storyMatch = hash.match(/^#\/stories\/(\d+)$/);
  const sceneMatch = hash.match(/^#\/scenes\/(\d+)$/);
  const playMatch = hash.match(/^#\/play\/(\d+)$/);

  // Each screen gets a fresh container, so a view still loading
  // after we navigated away writes into a detached element
  const view = document.createElement("div");
  app.replaceChildren(view);
  // Move focus to the new screen, otherwise it stays on the link that was clicked
  app.focus();

  if (storyMatch) {
    renderStoryEditor(view, Number(storyMatch[1]));
  } else if (sceneMatch) {
    renderSceneEditor(view, Number(sceneMatch[1]));
  } else if (playMatch) {
    renderPlayer(view, Number(playMatch[1]));
  } else if (hash === "#/") {
    renderStoryList(view);
  } else {
    view.innerHTML = `<p>Page not found. <a href="#/">Back to the stories</a></p>`;
  }
}

window.addEventListener("hashchange", route);
route();
