
// All frontend API requests go through this function.
// This keeps fetch(), response handling and error handling
// in one place instead of repeating them across every page.
async function request(path, options = {}) {
  // Start with any headers provided by the caller.
  const headers = { ...options.headers };

  // If we're sending data, tell the backend that it's JSON.
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  // Every API endpoint starts with /api.
  // The rest of the URL is passed in through path.
  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  // DELETE requests can return 204 No Content.
  // There's nothing to parse in that case, so return null.
  if (response.status === 204) {
    return null;
  }

  // Try to read the response as JSON.
  // If the response has no valid JSON body, use an empty object instead.
  const data = await response.json().catch(() => ({}));

  // fetch() doesn't throw automatically for HTTP errors like 404 or 500,
  // so we check the response ourselves.
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);

    // Keep the HTTP status and any extra backend details
    // attached to the error. Other parts of the frontend can use these.
    error.status = response.status;
    error.details = data.details;

    throw error;
  }

  // Return the parsed response so the page can use the data.
  return data;
}

// GET requests are used to retrieve data.
// No request body or extra options are needed here.
export function get(path) {
  return request(path);
}

// POST requests are used to create something or trigger an action.
// The data is converted to JSON before being sent.
export function post(path, data) {
  return request(path, {
    method: "POST",
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
}

// PATCH requests update an existing resource.
// We send the updated fields as JSON.
export function patch(path, data) {
  return request(path, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

// DELETE requests remove a resource.
// They don't need a request body.
export function del(path) {
  return request(path, { method: "DELETE" });
}
