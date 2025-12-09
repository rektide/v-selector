import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { VSelector } from './v-selector';

describe('VSelector - Simple Tests', () => {
  let container: HTMLElement;
  
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  
  afterEach(() => {
    document.body.removeChild(container);
  });
  
  it('should register as custom element', () => {
    expect(customElements.get('v-selector')).toBe(VSelector);
  });
  
  it('should create instance with default values', () => {
    const selector = new VSelector();
    expect(selector.selector).toBe('');
    expect(selector.searchFrom).toBe('root');
  });
  
  it('should reflect attributes when connected', () => {
    const selector = new VSelector();
    container.appendChild(selector);
    
    selector.selector = '.test-class';
    selector.searchFrom = 'node';
    
    expect(selector.getAttribute('selector')).toBe('.test-class');
    expect(selector.getAttribute('search-from')).toBe('node');
  });
  
  it('should find initial matches', async () => {
    const selector = new VSelector();
    selector.selector = '.item';
    container.appendChild(selector);
    
    // Add matching elements
    const item1 = document.createElement('div');
    item1.className = 'item';
    item1.textContent = 'Item 1';
    container.appendChild(item1);
    
    const item2 = document.createElement('div');
    item2.className = 'item';
    item2.textContent = 'Item 2';
    container.appendChild(item2);
    
    // Test queryMatches
    const matches: Element[] = [];
    const generator = selector.queryMatches();
    
    // Get first match
    const result1 = await generator.next();
    if (!result1.done) {
      matches.push(result1.value);
    }
    
    // Get second match
    const result2 = await generator.next();
    if (!result2.done) {
      matches.push(result2.value);
    }
    
    // Cleanup
    generator.return();
    selector.disconnectedCallback();
    
    expect(matches).toHaveLength(2);
    expect(matches[0].textContent).toBe('Item 1');
    expect(matches[1].textContent).toBe('Item 2');
  });
  
  it('should fire match events', async () => {
    const selector = new VSelector();
    selector.selector = '.event-item';
    container.appendChild(selector);
    
    let eventCount = 0;
    let lastEventDetail: Element | null = null;
    
    selector.addEventListener('match', (e: Event) => {
      eventCount++;
      lastEventDetail = (e as CustomEvent<Element>).detail;
    });
    
    // Add element that should trigger event
    const elem = document.createElement('div');
    elem.className = 'event-item';
    elem.textContent = 'Test Item';
    container.appendChild(elem);
    
    // Wait for mutation observer
    await new Promise(resolve => setTimeout(resolve, 50));
    
    expect(eventCount).toBeGreaterThan(0);
    expect((lastEventDetail as unknown as Element)?.textContent).toBe('Test Item');
    
    selector.disconnectedCallback();
  });
});