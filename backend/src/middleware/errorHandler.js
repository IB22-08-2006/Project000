
export function notFoundHandler(req, res, next) {
  // If the URL starts with /api/, we know it's an API request.
  // We return a JSON error because that's what the frontend expects.
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({
      error: "API route not found",
    });
  }

  // If it's not an API route, it's probably a regular page.
  // We just send a simple message instead.
  return res.status(404).send("Page not found");
}


export function errorHandler(error, req, res, next) {
  // Log the actual error so we can see what went wrong when debugging.
  // We keep the detailed error in the server console instead of showing it to users.
  console.error(error);

  // If the response was already sent, we can't send another one.
  // We pass the error to Express so it can handle it.
  if (res.headersSent) {
    return next(error);
  }

  // P2002 is a Prisma error that happens when we try to save a value
  // that already exists but should be unique (for example, a duplicate ID).
  // We return 409 because the request conflicts with existing data.
  if (error?.code === "P2002") {
    return res.status(409).json({
      error: "A record with this value already exists",
    });
  }

  // P2025 means Prisma couldn't find the record we wanted to update or delete.
  // There's nothing to modify, so we return 404.
  if (error?.code === "P2025") {
    return res.status(404).json({
      error: "Record not found",
    });
  }

  // This happens when the request body contains invalid JSON.
  // For example, if the frontend sends a broken or incomplete JSON object.
  // The server can't process it, so we return 400 (Bad Request).
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Request body contains invalid JSON",
    });
  }

  // If the error doesn't match any of the cases above,
  // we treat it as an unexpected server error.
  // We return a generic message instead of exposing internal details.
  return res.status(500).json({
    error: "Internal server error",
  });
}
