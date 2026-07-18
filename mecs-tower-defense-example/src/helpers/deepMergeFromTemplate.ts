export default function deepMergeFromTemplate<T extends Object>(targetData: T, template: T): T {
  for (const key in targetData) {
    const currentValue = targetData[key];
    // the last condition makes sure that we only merge plain objects, not class instances
    if (Array.isArray(currentValue) || currentValue === null || typeof currentValue !== 'object' || (currentValue as unknown as { __proto__: any }).__proto__ !== Object.prototype) {
      // Replaced entirely by target data
      continue;
    }
    const templateValue = template[key];

    if (Array.isArray(templateValue) || templateValue === null || typeof templateValue !== 'object' || (templateValue as unknown as { __proto__: any }).__proto__ !== Object.prototype) {
      // Replaced entirely by target data
      continue;
    }

    // Both are objects, merge recursively
    targetData[key] = deepMergeFromTemplate(currentValue, templateValue);
  }

  for (const key in template) {
    // already processed in previous loop
    if (key in targetData) {
      continue;
    }

    // add from template
    targetData[key] = template[key];
  }

  return targetData;
}
