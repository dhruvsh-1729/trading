import type { EventRecord } from "@trading/core";

import { createId } from "@trading/core";

export interface EventBusPersistence {
  persist(event: EventRecord): Promise<void>;
}

export type EventSubscriber = (event: EventRecord) => void | Promise<void>;

export class EventBus {
  private readonly subscribers = new Set<EventSubscriber>();

  private readonly persistence: EventBusPersistence;

  public constructor(persistence: EventBusPersistence) {
    this.persistence = persistence;
  }

  public subscribe(subscriber: EventSubscriber): () => void {
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  public async publish(
    event: Omit<EventRecord, "id"> & { id?: string },
  ): Promise<EventRecord> {
    const normalized: EventRecord = {
      ...event,
      id: event.id ?? createId("evt"),
    };

    await this.persistence.persist(normalized);
    await Promise.all(
      [...this.subscribers].map((subscriber) => Promise.resolve(subscriber(normalized))),
    );

    return normalized;
  }
}
