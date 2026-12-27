
export function calculator(operation, a, b) {
  if (!["add", "subtract", "multiply", "divide"].includes(operation)) {
    throw new Error(`Invalid operation: ${operation}`);
  }

  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error("Both operands must be valid numbers.");
  }

  switch (operation) {
    case "add":
      return a + b;

    case "subtract":
      return a - b;

    case "multiply":
      return a * b;

    case "divide":
      if (b === 0) {
        throw new Error("Cannot divide by zero.");
      }
      return a / b;

    default:
      throw new Error("Unsupported operation.");
  }
}
