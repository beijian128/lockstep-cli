/// Push a new element into a binary max-heap.
/// [inBegin, inEnd - 1) must be a a valid heap. Element inEnd - 1 will be inserted into the heap. The heap will be [inBegin, inEnd) after this call.
/// inPred is a function that returns true if the first element is less or equal than the second element.
/// See: https://en.wikipedia.org/wiki/Binary_heap
export function binaryHeapPush<T>(inArray: Array<T>, inBegin: number, inEnd: number, inPred: (a: T, b: T) => boolean) {
  // new heap size
  const count = inEnd - inBegin;

  // start from the last element
  let current = count - 1;
  while (current > 0) {
    // get current element
    const currentElement = inArray[inBegin + current];

    // get parent element
    const parent = (current - 1) >> 1;
    const parentElement = inArray[inBegin + parent];

    // sort them so taht the parent is larger than the child
    if (inPred(parentElement, currentElement)) {
      const tempElement = parentElement;
      inArray[inBegin + parent] = currentElement;
      inArray[inBegin + current] = tempElement;
      current = parent;
    } else {
      // When there's no change, we're done
      break;
    }
  }
}

/// Pop an element from a binary max-heap.
/// [inBegin, inEnd) must be a valid heap. The largest element will be removed from the heap. The heap will be [inBegin, inEnd - 1) after this call.
/// inPred is a function that returns true if the first element is less or equal than the second element.
/// See: https://en.wikipedia.org/wiki/Binary_heap
export function binaryHeapPop<T>(inArray: Array<T>, inBegin: number, inEnd: number, inPred: (a: T, b: T) => boolean) {
  // Begin by moving the highest element to the end, this is the popped element
  const temp = inArray[inEnd - 1];
  inArray[inEnd - 1] = inArray[inBegin];
  inArray[inBegin] = temp;

  // New heap size
  const count = inEnd - inBegin - 1;

  // Start from the root
  let largest = 0;
  while (true) {
    // Get first child
    let child = (largest << 1) + 1;

    // Check if we're beyond the end of the heap, if so the 2nd child is also beyond the end
    if (child >= count) {
      break;
    }

    // Remember the largest element from the previous iteration
    const prevLargest = largest;

    // Check if first child is bigger, if so select it
    if (inPred(inArray[inBegin + largest], inArray[inBegin + child])) {
      largest = child;
    }

    // Switch to the second child
    ++child;

    // Check if second child is bigger, if so select it
    if (child < count && inPred(inArray[inBegin + largest], inArray[inBegin + child])) {
      largest = child;
    }

    // If there was no change, we're done
    if (prevLargest === largest) {
      break;
    }

    // Swap element
    const tempElement = inArray[inBegin + prevLargest];
    inArray[inBegin + prevLargest] = inArray[inBegin + largest];
    inArray[inBegin + largest] = tempElement;
  }
}
