export class NotConfiguredError extends Error {
  constructor(public service: string, public envVars: string[]) {
    super(`${service} is not configured. Set ${envVars.join(", ")} in your environment.`);
    this.name = "NotConfiguredError";
  }
}

export class AIRequestError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
    this.name = "AIRequestError";
  }
}
