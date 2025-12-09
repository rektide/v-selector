import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { VSelector } from './v-selector';

describe('VSelector', () => {
  let container: HTMLElement;
  
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  
  afterEach(() => {
    document.body.removeChild(container);
  });
  
  it('should be registered as a custom element', () => {
    expect(customElements.get('v-selector')).toBe(VSelector);
  });
  
  it('should have default attribute values', () => {
    const selector = new VSelector();
    expect(selector.selector).toBe('');
    expect(selector.searchFrom).toBe('root');
  });
  
  it('should update attributes when properties are set', () => {
    const selector = new VSelector();
    container.appendChild(selector); // Need to be connected for attribute reflection
    
    selector.selector = '.test';
    selector.searchFrom = 'node';
    
    expect(selector.getAttribute('selector')).toBe('.test');
    expect(selector.getAttribute('search-from')).toBe('node');
  });
  
  it('should update properties when attributes are set', () => {
    const selector = new VSelector();
    selector.setAttribute('selector', '.test-class');
    selector.setAttribute('search-from', 'node');
    
    expect(selector.selector).toBe('.test-class');
    expect(selector.searchFrom).toBe('node');
  });
  
  describe('queryMatches()', () => {
    it('should yield initial matching elements', async () => {
      const selector = new VSelector();
      selector.selector = '.item';
      container.appendChild(selector);
      
      // Add some matching elements
      const item1 = document.createElement('div');
      item1.className = 'item';
      item1.textContent = 'Item 1';
      container.appendChild(item1);
      
      const item2 = document.createElement('div');
      item2.className = 'item';
      item2.textContent = 'Item 2';
      container.appendChild(item2);
      
      const matches: Element[] = [];
      for await (const match of selector.queryMatches()) {
        matches.push(match);
        if (matches.length === 2) break;
      }
      
      expect(matches).toHaveLength(2);
      expect(matches[0].textContent).toBe('Item 1');
      expect(matches[1].textContent).toBe('Item 2');
    });
    
    it('should yield new elements as they are added', async () => {
      const selector = new VSelector();
      selector.selector = '.dynamic';
      container.appendChild(selector);
      
      const matches: Element[] = [];
      const matchPromise = (async () => {
        for await (const match of selector.queryMatches()) {
          matches.push(match);
          if (matches.length === 3) break;
        }
      })();
      
      // Add elements with delay
      setTimeout(() => {
        const elem1 = document.createElement('div');
        elem1.className = 'dynamic';
        elem1.textContent = 'First';
        container.appendChild(elem1);
      }, 10);
      
      setTimeout(() => {
        const elem2 = document.createElement('div');
        elem2.className = 'dynamic';
        elem2.textContent = 'Second';
        container.appendChild(elem2);
      }, 20);
      
      setTimeout(() => {
        const elem3 = document.createElement('div');
        elem3.className = 'dynamic';
        elem3.textContent = 'Third';
        container.appendChild(elem3);
      }, 30);
      
      // Wait for all matches
      await new Promise(resolve => setTimeout(resolve, 100));
      selector.disconnectedCallback();
      
      expect(matches).toHaveLength(3);
      expect(matches.map(m => m.textContent)).toEqual(['First', 'Second', 'Third']);
    });
  });
  
  describe('match events', () => {
    it('should fire match event when new element matches', async () => {
      const selector = new VSelector();
      selector.selector = '.event-test';
      container.appendChild(selector);
      
      const matchHandler = vi.fn();
      selector.addEventListener('match', matchHandler);
      
      // Add matching element
      const elem = document.createElement('div');
      elem.className = 'event-test';
      container.appendChild(elem);
      
      // Wait for mutation observer
      await new Promise(resolve => setTimeout(resolve, 50));
      
      expect(matchHandler).toHaveBeenCalledTimes(1);
      expect(matchHandler.mock.calls[0][0].detail).toBe(elem);
    });
    
    it('should not fire match event for existing elements', async () => {
      // Add element first
      const elem = document.createElement('div');
      elem.className = 'existing';
      container.appendChild(elem);
      
      const selector = new VSelector();
      selector.selector = '.existing';
      container.appendChild(selector);
      
      const matchHandler = vi.fn();
      selector.addEventListener('match', matchHandler);
      
      // Wait a bit
      await new Promise(resolve => setTimeout(resolve, 50));
      
      expect(matchHandler).not.toHaveBeenCalled();
    });
  });
  
  describe('search modes', () => {
    it('should search from root by default', async () => {
      const selector = new VSelector();
      selector.selector = '.root-search';
      container.appendChild(selector);
      
      // Add element outside container
      const elem = document.createElement('div');
      elem.className = 'root-search';
      document.body.appendChild(elem);
      
      const matches: Element[] = [];
      for await (const match of selector.queryMatches()) {
        matches.push(match);
        break;
      }
      
      expect(matches).toHaveLength(1);
      expect(matches[0]).toBe(elem);
      
      document.body.removeChild(elem);
    });
    
    it('should search from node when search-from="node"', async () => {
      const selector = new VSelector();
      selector.selector = '.node-search';
      selector.searchFrom = 'node';
      
      // Create nested structure
      const innerContainer = document.createElement('div');
      innerContainer.appendChild(selector);
      container.appendChild(innerContainer);
      
      // Add element inside the component
      const innerElem = document.createElement('div');
      innerElem.className = 'node-search';
      innerContainer.appendChild(innerElem);
      
      // Add element outside (should not match)
      const outerElem = document.createElement('div');
      outerElem.className = 'node-search';
      container.appendChild(outerElem);
      
      const matches: Element[] = [];
      for await (const match of selector.queryMatches()) {
        matches.push(match);
        if (matches.length === 1) break;
      }
      
      expect(matches).toHaveLength(1);
      expect(matches[0]).toBe(innerElem);
    });
  });
  
  describe('cleanup', () => {
    it('should stop yielding when disconnected', async () => {
      const selector = new VSelector();
      selector.selector = '.cleanup-test';
      container.appendChild(selector);
      
      let yielded = 0;
      const matchPromise = (async () => {
        for await (const _ of selector.queryMatches()) {
          yielded++;
        }
      })();
      
      // Add one element
      const elem = document.createElement('div');
      elem.className = 'cleanup-test';
      container.appendChild(elem);
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Disconnect
      selector.disconnectedCallback();
      
      // Add another element (should not be yielded)
      const elem2 = document.createElement('div');
      elem2.className = 'cleanup-test';
      container.appendChild(elem2);
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      expect(yielded).toBe(1);
    });
  });
});