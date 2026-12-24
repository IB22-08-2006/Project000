export function notFoundHandler(req, res, next) {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({
      error: "API route not found",
    });
  }
 
  return res.status(404).send("Page not found");
}
 
export function errorHandler(error, req, res, next) {
  console.error(error);
 
  if (res.headersSent) {
    return next(error);
  }
 
  // Prisma unique constraint violation
  if (error?.code === "P2002") {
    return res.status(409).json({
      error: "A record with this value already exists",
    });
  }
 
  // Prisma record not found
  if (error?.code === "P2025") {
    return res.status(404).json({
      error: "Record not found",
    });
  }
 
  // Invalid JSON body
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Request body contains invalid JSON",
    });
  }
 
  return res.status(500).json({
    error: "Internal server error",
  });
}
