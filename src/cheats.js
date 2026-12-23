export const CHEAT_DEFINITIONS = Object.freeze([
  {
    id: "infiniteHealth",
    hotkey: "F1",
    name: "无限生命",
    description: "启用后生命值保持为 100，敌方弹丸与训练伤害不会扣减生命。",
  },
  {
    id: "fastSprint",
    hotkey: "F2",
    name: "快速疾跑",
    description: "启用后普通移动与冲刺速度统一提升 45%，室内外移动均生效。",
  },
  {
    id: "infiniteAmmo",
    hotkey: "F3",
    name: "无限子弹",
    description: "启用后两把武器射击均不消耗弹药，关闭后恢复原有消耗与换弹规则。",
  },
]);

/**
 * Small registry for independent developer cheats. New cheats only need a
 * definition object with a unique id, display metadata and an optional default.
 * Game systems read isEnabled(id), while UI and persistence can iterate list().
 */
export class CheatManager {
  constructor(definitions = []) {
    this.definitions = new Map();
    this.states = new Map();
    this.listeners = new Set();
    definitions.forEach((definition) => this.register(definition));
  }

  register(definition) {
    if (!definition || typeof definition.id !== "string" || !/^[a-z][a-zA-Z0-9]*$/.test(definition.id)) {
      throw new TypeError("Cheat definition requires a camelCase string id");
    }
    if (this.definitions.has(definition.id)) throw new Error(`Duplicate cheat id: ${definition.id}`);
    const normalized = Object.freeze({
      id: definition.id,
      hotkey: String(definition.hotkey || ""),
      name: String(definition.name || definition.id),
      description: String(definition.description || ""),
    });
    this.definitions.set(normalized.id, normalized);
    this.states.set(normalized.id, Boolean(definition.defaultEnabled));
    return this;
  }

  has(id) {
    return this.definitions.has(id);
  }

  isEnabled(id) {
    return this.states.get(id) === true;
  }

  set(id, enabled) {
    if (!this.definitions.has(id)) return false;
    const next = Boolean(enabled);
    if (this.states.get(id) === next) return true;
    this.states.set(id, next);
    const definition = this.definitions.get(id);
    this.listeners.forEach((listener) => listener(id, next, definition));
    return true;
  }

  toggle(id) {
    if (!this.definitions.has(id)) return false;
    return this.set(id, !this.isEnabled(id));
  }

  setAll(enabled) {
    for (const id of this.definitions.keys()) this.set(id, enabled);
  }

  list() {
    return [...this.definitions.values()].map((definition) => ({
      ...definition,
      enabled: this.isEnabled(definition.id),
    }));
  }

  snapshot() {
    return Object.fromEntries(this.list().map((entry) => [entry.id, entry.enabled]));
  }

  onChange(listener) {
    if (typeof listener !== "function") throw new TypeError("Cheat listener must be a function");
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
