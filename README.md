# V-Selector

A web component for HTML query selection with async generator and signals integration.

## Features

- **Async Generator API**: `queryMatches()` method yields matching elements as they appear
- **Dual Search Modes**: `search-from="root"` (document) or `search-from="node"` (component itself)
- **Reactive Updates**: Uses `@preact/signals-core` for efficient mutation observation
- **Event Driven**: Fires `match` custom events when new elements are found
- **Headless Component**: No visual rendering, just functionality

## Installation

```bash
npm install v-selector
```

## Usage

### HTML

```html
<script type="module">
  import 'v-selector';
</script>

<v-selector selector=".my-class" search-from="root"></v-selector>
```

### JavaScript/TypeScript

```typescript
import { VSelector } from 'v-selector';

// Create instance
const selector = document.createElement('v-selector');
selector.selector = '.dynamic-items';
selector.searchFrom = 'root'; // or 'node'

// Listen for matches
selector.addEventListener('match', (e) => {
  console.log('New element matched:', e.detail);
});

// Use async generator
async function processMatches() {
  for await (const element of selector.queryMatches()) {
    console.log('Processing:', element);
    // Handle each matching element
  }
}

// Add to DOM
document.body.appendChild(selector);
```

## API

### Attributes

- `selector` (String): CSS selector to match elements
- `search-from` (String): Either `'root'` (default) or `'node'`
  - `root`: Searches from `document` root
  - `node`: Searches from the component element itself

### Properties

- `selector`: Get/set the CSS selector
- `searchFrom`: Get/set the search mode ('root' | 'node')

### Methods

- `async *queryMatches(): AsyncGenerator<Element, void, unknown>`
  - Yields elements matching the selector
  - Continues yielding new elements as they appear in the DOM
  - Respects the `search-from` mode

### Events

- `match`: Fired when a new element matches the selector
  - `event.detail`: The matching Element

## Examples

### Basic Usage

```html
<v-selector selector=".notification" search-from="root"></v-selector>

<script type="module">
  import 'v-selector';
  
  const selector = document.querySelector('v-selector');
  
  selector.addEventListener('match', (e) => {
    const notification = e.detail;
    notification.classList.add('highlight');
  });
  
  // Add notifications dynamically
  setTimeout(() => {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = 'New notification!';
    document.body.appendChild(notification);
  }, 1000);
</script>
```

### Async Generator Pattern

```javascript
const selector = document.createElement('v-selector');
selector.selector = 'form input[required]';
selector.searchFrom = 'node';

// Container with dynamic form fields
const formContainer = document.getElementById('form-container');
formContainer.appendChild(selector);

// Process all required inputs
(async () => {
  for await (const input of selector.queryMatches()) {
    input.addEventListener('input', validateField);
    console.log('Monitoring required field:', input.name);
  }
})();
```

### Node Search Mode

```html
<div id="widget-container">
  <v-selector selector=".widget" search-from="node"></v-selector>
</div>

<script type="module">
  import 'v-selector';
  
  // Only searches within #widget-container
  const container = document.getElementById('widget-container');
  const selector = container.querySelector('v-selector');
  
  // Add widgets to container
  function addWidget(text) {
    const widget = document.createElement('div');
    widget.className = 'widget';
    widget.textContent = text;
    container.appendChild(widget);
  }
  
  // These will trigger match events
  addWidget('Widget 1');
  addWidget('Widget 2');
</script>
```

## Architecture

### Signal Integration

Uses `@preact/signals-core` to efficiently track DOM mutations:

- **Root Mode**: Single shared `MutationObserver` per document with signal counter
- **Node Mode**: Per-component `MutationObserver` with local signal
- **Batch Updates**: Signal updates are batched for performance

### Performance Features

- Shared observers for root mode to minimize MutationObserver instances
- Signal-based reactivity for efficient update propagation
- Cached matches to avoid duplicate events
- Clean disposal of observers when component disconnects

## Browser Support

Requires support for:
- Web Components (Custom Elements v1)
- MutationObserver
- Async generators
- ES modules

## License

MIT