import { TicketModel } from "../models/ticket.model.js";
import { logger } from "../logger/index.js";

/** Drop legacy unique (tierId, userId) index so multi-ticket bookings work. */
export async function ensureTicketIndexes(): Promise<void> {
  const collectionName = TicketModel.collection.name;
  const collections = await TicketModel.db.listCollections();
  const exists = collections.some((c) => c.name === collectionName);

  if (exists) {
    const indexes = await TicketModel.collection.indexes();
    for (const idx of indexes) {
      const key = idx.key as { tierId?: number; userId?: number } | undefined;
      if (key?.tierId === 1 && key?.userId === 1 && idx.unique) {
        const name = idx.name ?? "tierId_1_userId_1";
        await TicketModel.collection.dropIndex(name);
        logger.info("Dropped legacy unique ticket index", { name });
      }
    }
  }

  await TicketModel.syncIndexes();
}
