import { Monomorph, MonomorphInstance, PoolClass, PurePropertyDefinitionMap } from "monomorph";

export function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

export function destroyAllInstancesInPool
  <
    T extends PoolClass<MonomorphInstance<P, I>>,
    P extends PurePropertyDefinitionMap = T extends PoolClass<MonomorphInstance<infer iP, infer iI>> ? iP : never,
    I extends any = T extends PoolClass<MonomorphInstance<infer iP, infer iI>> ? iI : never
  >(pool: T) {
  for (let i = 0; i < pool.array.length; i++) {
    const instance = pool.array[i];

    if (!instance) {
      continue;
    }

    if (instance.isDestroyed()) {
      continue;
    }

    instance.destroy();
  }
}

export class ArrayPool<T extends { poolIndex: number }> {
  pool: PoolClass<T>;
  array: T[];
  _count: number;
  _capacity: number;

  constructor(theClass: any, capacity: number) {
    this._count = 0;
    this._capacity = capacity;
    this.pool = new theClass.Pool(capacity);

    // preallocate the pool with instances
    for (let i = 0; i < capacity; i++) {
      theClass.create(undefined, this.pool);
    }
    this.array = this.pool.array;
  }

  get count() {
    return this._count;
  }

  get capacity() {
    return this._capacity;
  }

  create() {
    if (this._count >= this.capacity) {
      return null;
    }
    const instance = this.array[this._count];
    instance.poolIndex = this._count;
    this._count++;
    return instance;
  }

  remove(instance: T) {
    // get indices of instances to swap
    const index = instance.poolIndex;
    const lastIndex = this._count - 1;

    if (index === lastIndex) {
      // if the instance is the last one, just decrement the count
      this._count--;
      return;
    }

    // swap instances
    this.array[index] = this.array[lastIndex];
    this.array[lastIndex] = instance;

    // swap their indices
    this.array[index].poolIndex = index;
    this.array[lastIndex].poolIndex = lastIndex;

    // decrement the count
    this._count--;
  }

  clear() {
    this._count = 0;
  }
}
