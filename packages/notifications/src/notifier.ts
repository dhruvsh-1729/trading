import type { Logger } from "pino";

export interface Notifier {
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export class PinoNotifier implements Notifier {
  private readonly logger: Logger;

  public constructor(logger: Logger) {
    this.logger = logger;
  }

  public info(message: string, context: Record<string, unknown> = {}): void {
    this.logger.info(context, message);
  }

  public warn(message: string, context: Record<string, unknown> = {}): void {
    this.logger.warn(context, message);
  }

  public error(message: string, context: Record<string, unknown> = {}): void {
    this.logger.error(context, message);
  }
}
