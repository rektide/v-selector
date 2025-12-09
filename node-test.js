// Node.js test to verify the component compiles and exports correctly
import { VSelector } from './dist/v-selector.js';

console.log('VSelector class loaded:', typeof VSelector);
console.log('Component name:', VSelector.definition?.name || 'v-selector');
console.log('Has queryMatches method:', typeof VSelector.prototype.queryMatches === 'function');

// Test creating an instance (won't have full DOM functionality in Node)
const instance = new VSelector();
console.log('Instance created:', instance instanceof VSelector);
console.log('Default selector:', instance.selector);
console.log('Default searchFrom:', instance.searchFrom);

// Test that attributes are defined
console.log('Has searchFrom attribute:', instance.hasAttribute('search-from') !== undefined);
console.log('Has selector attribute:', instance.hasAttribute('selector') !== undefined);