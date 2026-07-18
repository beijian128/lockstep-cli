interface Copyable<T> {
  copy(value: T): void;
}

export class StaticArray<T extends Copyable<any>> {
  values: T[];
  _size: number;

  constructor(capacity: number) {
    this.values = new Array(capacity).fill(null);
    this._size = 0;
  }

  // initialize(values: T[]) {
  //   if (values.length > this.values.length) {
  //     throw new Error("values array exceeds static array capacity");
  //   }

  //   this._size = Math.min(values.length, this.values.length);
  //   for (let i = 0; i < this._size; i++) {
  //     this.values[i] = values[i];
  //   }
  //   return this;
  // }

  clear() {
    this._size = 0;
  }

  /**
   * returns the size of the static array.
   */
  size() {
    return this._size;
  }

  /**
   * returns whether the static array is empty.
   */
  empty() {
    return this._size === 0;
  }

  /**
   * returns the first element of the static array.
   */
  front() {
    if (this._size === 0) {
      return null;
    }
    return this.values[0];
  }

  /**
   * returns the last element of the static array.
   */
  back() {
    if (this._size === 0) {
      return null;
    }
    return this.values[this._size - 1];
  }

  /**
   * returns the beginning index of the static array.
   */
  begin() {
    return 0;
  }

  /**
   * returns the end index of the static array.
   */
  end() {
    return this._size;
  }

  /**
   * returns the actual array of the static array.
   */
  data() {
    return this.values;
  }

  /**
   * Pushes a value to the end of the static array.
   */
  pushBack(value: T) {
    if (this._size >= this.values.length) {
      debugger;
      throw new Error("cannot push to a full array");
    }
    this.values[this._size++] = value;
  }

  pushBackCopy(value: T) {
    if (this._size >= this.values.length) {
      throw new Error("cannot push to a full array");
    }
    // Assuming T is a type that can be copied
    this.values[this._size++].copy(value);
  }

  /**
   * Removes the last value from the static array and returns it.
   */
  popBack() {
    if (this._size === 0) {
      throw new Error("cannot pop from an empty array");
    }
    const value = this.values[--this._size];
    // this.values[this._size] = null; // clear the slot
    return value;
  }

  popBackCopy() {
    if (this._size === 0) {
      throw new Error("cannot pop from an empty array");
    }
    const value = this.values[--this._size];
    // this.values[this._size] = null; // clear the slot
    return value;
  }

  at(index: number) {
    if (index >= this._size) {
      throw new Error("index out of range");
    }
    return this.values[index] as T;
  }

  set(index: number, value: T) {
    if (index >= this._size) {
      throw new Error("index out of range");
    }
    this.values[index] = value;
  }

  [Symbol.iterator](): Iterator<T> {
    let index = 0;
    const size = this._size;
    const values = this.values;

    return {
      next(): IteratorResult<T> {
        if (index < size) {
          return { value: values[index++] as T, done: false };
        } else {
          return { value: undefined, done: true };
        }
      },
    };
  }
}
