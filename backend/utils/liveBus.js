// In-process event bus for live updates. Any successful write to a business's
// data publishes an event for that business; live subscribers (SSE streams)
// listen and push fresh data to the browser. Works for a single server
// process. For multiple instances, swap this for Redis pub/sub.
const EventEmitter = require("events");

const bus = new EventEmitter();
bus.setMaxListeners(0);

const channel = (businessId) => `business:${String(businessId)}`;

function subscribe(businessId, listener) {
  const ch = channel(businessId);
  bus.on(ch, listener);
  return () => bus.off(ch, listener);
}

function publish(businessId) {
  bus.emit(channel(businessId));
}

module.exports = { subscribe, publish };
