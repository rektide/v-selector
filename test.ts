import { VSelector } from './v-selector';

// Test the component registration
if (typeof customElements !== 'undefined') {
  const registered = customElements.get('v-selector');
  console.log('VSelector component registered:', registered !== undefined);
}

// Create a test instance
const selector = new VSelector();
selector.selector = 'div';
selector.searchFrom = 'root';

// Test the queryMatches generator
async function testQueryMatches() {
  console.log('Testing queryMatches generator...');
  
  // Add some test elements to the document
  const testContainer = document.createElement('div');
  testContainer.id = 'test-container';
  if (typeof document !== 'undefined') {
    document.body.appendChild(testContainer);
  }
  
  // Add initial div
  const div1 = document.createElement('div');
  div1.className = 'test-div';
  testContainer.appendChild(div1);
  
  const matches = selector.queryMatches();
  let count = 0;
  
  // Get initial match
  const firstMatch = await matches.next();
  if (!firstMatch.done) {
    console.log('First match:', firstMatch.value);
    count++;
  }
  
  // Add another div
  const div2 = document.createElement('div');
  div2.className = 'test-div';
  testContainer.appendChild(div2);
  
  // Wait a bit for mutation observer
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // Get next match
  const secondMatch = await matches.next();
  if (!secondMatch.done) {
    console.log('Second match:', secondMatch.value);
    count++;
  }
  
  console.log(`Total matches found: ${count}`);
  
  // Cleanup
  if (typeof document !== 'undefined') {
    document.body.removeChild(testContainer);
  }
  selector.disconnectedCallback();
}

// Test event firing
function testEvents() {
  console.log('Testing event firing...');
  
  const eventSelector = new VSelector();
  eventSelector.selector = 'span';
  
  let eventFired = false;
  eventSelector.addEventListener('match', (e: Event) => {
    const customEvent = e as CustomEvent;
    console.log('Match event fired with detail:', customEvent.detail);
    eventFired = true;
  });
  
  // Add a span to trigger event
  const span = document.createElement('span');
  if (typeof document !== 'undefined') {
    document.body.appendChild(span);
  }
  
  eventSelector.connectedCallback();
  
  // Wait for mutation observer
  setTimeout(() => {
    console.log('Event fired:', eventFired);
    if (typeof document !== 'undefined') {
      document.body.removeChild(span);
    }
    eventSelector.disconnectedCallback();
  }, 100);
}

// Run tests
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  testQueryMatches().then(() => {
    testEvents();
    console.log('All tests completed');
  });
} else {
  console.log('Running in Node.js environment - component definition only');
  console.log('VSelector class defined:', typeof VSelector !== 'undefined');
  console.log('Component has queryMatches method:', typeof selector.queryMatches === 'function');
}