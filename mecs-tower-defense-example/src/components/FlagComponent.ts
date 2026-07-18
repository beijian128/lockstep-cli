import { ComponentConfig } from '@perplexdotgg/mecs';

const FlagComponent: ComponentConfig<true> = {
  processDataOnAddCode: 'true',
  nullComponentCode: ({ entityVariableName, componentKey }) => `${entityVariableName}.${componentKey} = false;`,
};

export default FlagComponent;
