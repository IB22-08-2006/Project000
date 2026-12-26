export function parseId(value) {
  // Convert the received value into a number.
  // This is useful because IDs can come from URL parameters or request bodies,
  // where they might arrive as strings.
  const id = Number(value);

  // IDs must be positive, safe integers.
  // We return null if the value is invalid instead of letting
  // an incorrect ID reach the database.
  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  // Return the validated ID so it can be used in database queries.
  return id;
}
